const {
  pages,
  summarize,
  verify,
  matches,
  valid: validHandle,
} = require("./api.cjs");
const nc = require("./nowcoder.cjs");
const platforms = ["CF", "AT", "NC"],
  SNAPSHOT_VERSION = 2;
function range(start, end) {
  const a = Date.parse(start),
    b = Date.parse(end);
  if (
    !/^\d{4}-\d\d-\d\d$/.test(start) ||
    !/^\d{4}-\d\d-\d\d$/.test(end) ||
    !Number.isFinite(a + b) ||
    a > b ||
    [start, end].some((d) => new Date(d).toISOString().slice(0, 10) !== d)
  )
    throw Error("请选择有效日期，开始日期不能晚于结束日期");
  const hi = new Date(end + "T00:00:00");
  hi.setDate(hi.getDate() + 1);
  return [+new Date(start + "T00:00:00"), +hi];
}
function compact(rows, limit) {
  return {
    schema: SNAPSHOT_VERSION,
    recent: rows.slice(0, limit),
    index: rows.map((r) => [
      r.id,
      r.at,
      r.problem,
      r.verdict,
      r.contest,
      r.link,
    ]),
  };
}
function expand(snap) {
  const names = new Map((snap.topics || []).map((t) => [t.problem, t]));
  return snap.index.map((entry, i) => {
    const [id, at, problem, verdict, contest, link] = entry;
    if (snap.recent?.[i]) return snap.recent[i];
    const t = names.get(problem);
    return {
      id,
      at,
      problem,
      verdict,
      contest,
      ...(link ? { link } : {}),
      name: t?.name,
      rating: t?.rating,
      tags: t?.tags,
    };
  });
}
// Pure snapshot migration; the caller writes it inside one transaction.
function migrateSnapshot(p, snap) {
  if (!snap || typeof snap !== "object" || snap.schema === SNAPSHOT_VERSION)
    return { snap, changed: false };
  if (p !== "AT")
    return { snap: { ...snap, schema: SNAPSHOT_VERSION }, changed: true };
  let rows;
  try {
    rows = expand(snap);
  } catch {
    rows = null;
  }
  let bad =
    !Array.isArray(rows) ||
    rows.some(
      (r) =>
        !r ||
        typeof r !== "object" ||
        typeof r.problem !== "string" ||
        !Number.isFinite(r.at) ||
        !r.verdict,
    );
  const converted = bad
    ? []
    : rows.map((r) => {
        const legacy = r.problem,
          cut = legacy.indexOf("/");
        if (
          cut <= 0 ||
          cut === legacy.length - 1 ||
          legacy.indexOf("/", cut + 1) !== -1
        ) {
          bad = true;
          return r;
        }
        const contestId = legacy.slice(0, cut),
          problemId = legacy.slice(cut + 1);
        return {
          ...r,
          problem: problemId,
          contestId,
          problemId,
          link: r.link || legacy,
        };
      });
  if (bad)
    return {
      snap: {
        ...snap,
        schema: SNAPSHOT_VERSION,
        migrationWarning: "旧统计的题目标识无法还原，请全量重建",
      },
      changed: true,
    };
  const limit =
    Number.isSafeInteger(snap.limit) && snap.limit > 0 ? snap.limit : 5000;
  return {
    snap: {
      ...snap,
      ...compact(converted, limit),
      ...summarize(converted),
      schema: SNAPSHOT_VERSION,
      migrationWarning: "",
    },
    changed: true,
  };
}
function coreService({ s, emit, query, log }) {
  const config = s.config,
    active = {},
    state = {},
    jobs = {},
    pending = {},
    hist = {},
    histSeq = {},
    status = {},
    attempt = {},
    initErrors = {};
  for (const p of platforms) {
    const original = s.read(p) || {};
    let next = original,
      changed = false;
    for (const key of ["full", "partial"]) {
      const snap = original[key];
      if (!snap) continue;
      let result;
      try {
        result = migrateSnapshot(p, snap);
      } catch {
        result = {
          snap: {
            ...snap,
            schema: SNAPSHOT_VERSION,
            migrationWarning: "旧数据损坏，题目标识无法迁移，请全量重建",
          },
          changed: true,
        };
      }
      if (result.changed) {
        next = { ...next, [key]: result.snap };
        changed = true;
      }
    }
    if (changed) {
      try {
        if (s.db) {
          s.db.exec("BEGIN IMMEDIATE");
          try {
            s.save(p, next);
            s.db.exec("COMMIT");
          } catch (e) {
            try {
              s.db.exec("ROLLBACK");
            } catch {}
            throw e;
          }
        } else s.save(p, next);
        active[p] = next;
      } catch (e) {
        active[p] = original;
        initErrors[p] = "数据迁移失败，已保留原数据，请全量重建 · " + e.message;
      }
    } else active[p] = original;
    // Calendar summaries follow the current timezone, including after travel.
    for (const snap of [active[p].full, active[p].partial]) {
      if (!snap || snap.migrationWarning) continue;
      const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (snap.zone && snap.zone !== zone) {
        try {
          Object.assign(snap, summarize(expand(snap)), { zone });
          s.save(p, active[p]);
        } catch {}
      }
    }
    state[p] = active[p].partial || active[p].full;
    attempt[p] = s.read("attempt" + p);
    status[p] =
      attempt[p]?.state === "同步中"
        ? "上次中断"
        : attempt[p]?.state || "未绑定";
    if (active[p].full && !active[p].bound) status[p] = "已解绑";
    if (state[p]?.reason) status[p] = "存在缺口";
    if (state[p]?.migrationWarning) status[p] = state[p].migrationWarning;
    if (initErrors[p]) status[p] = initErrors[p];
  }
  function platform(p) {
    if (!platforms.includes(p)) throw Error("平台无效");
  }
  function publish(p, next) {
    s.save(p, next);
    active[p] = next;
    state[p] = next.partial || next.full;
    delete hist[p];
    histSeq[p] = (histSeq[p] || 0) + 1;
    delete pending[p];
    emit("data", p);
  }
  function invalidateHistory(p) {
    histSeq[p] = (histSeq[p] || 0) + 1;
    if (jobs[p]?.kind === "history") {
      jobs[p].controller.abort();
      delete jobs[p];
    }
    delete hist[p];
  }
  function cancel(p) {
    platform(p);
    const job = jobs[p];
    if (!job) return;
    job.controller.abort();
    if (job.kind === "history") {
      histSeq[p] = (histSeq[p] || 0) + 1;
      const h = hist[p];
      if (h?.busy) {
        h.busy = false;
        h.status = "已取消";
        h.result = null;
        h.error = "";
      }
      emit("data", p);
    } else {
      status[p] = "已取消";
      emit("data", p);
    }
  }
  async function sync(p, user, full = false) {
    if (p === "NC" && user != null) user = require("./nc-id.cjs").uid(user);
    platform(p);
    const old = active[p],
      id = user ?? old.bound;
    if (id == null) return;
    if (user != null && !validHandle(p, user)) throw Error("账号格式无效");
    if (pending[p]) {
      if (
        user != null &&
        user.toLowerCase() !== pending[p].user.toLowerCase()
      )
        throw Error(
          "待处理数据属于 " +
            pending[p].user +
            "：请继续原任务，或先放弃待处理数据，再重试绑定 " +
            user,
        );
      // An ordinary refresh must never silently retry or replace it. An
      // explicit retry of the same Handle is the UI's "继续原任务" action.
      if (user == null) return;
    }
    const resumingPending = !!pending[p];
    if (jobs[p]) {
      if (!user) return;
      cancel(p);
    }
    const job = { kind: "sync", controller: new AbortController() };
    job.finished = new Promise((resolve) => (job.resolve = resolve));
    jobs[p] = job;
    const req = (url) => query(url, job.controller.signal);
    const mark = (label) => {
      // A completed publish replaces active[p] before the final notification.
      if (jobs[p] !== job || job.controller.signal.aborted) return;
      status[p] = label;
      emit("data", p);
    };
    const valid = () =>
      jobs[p] === job && old === active[p] && !job.controller.signal.aborted;
    const run = { id: crypto.randomUUID(), at: Date.now(), state: "同步中" };
    try {
      s.save("attempt" + p, run);
      attempt[p] = run;
      mark("正在核实账号");
      const name = await verify(p, id, req);
      if (!valid()) return;
      const same = name === old.full?.user;
      const limit = config[p + "limit"] || 5000;
      const reuse = same && !full && !config.syncAllHistory && !resumingPending &&
        !old.full.reason && old.full.limit === limit;
      const prior = reuse ? expand(old.full) : [];
      const windowRule = {
        since: Date.now() - (config.syncDays ?? 30) * 86400000,
        count: config.syncCount ?? 1000,
      };
      const extra = {};
      let rows, reason, contests;
      if (p === "NC") {
        const result = await nc.scan(name, req, reuse ? old.full : null, prior, mark, windowRule);
        ({ rows, contests } = result);
        extra.scanned = result.scanned;
        extra.currentRating = result.currentRating;
      } else {
        ({ rows, reason } = await pages(p, name, req, prior, n => mark("已读取 " + n + " 条"), windowRule));
        if (!valid()) return;
        mark("同步比赛记录");
        contests = await matches(p, name, req, rows);
        if (!valid()) return;
        mark("统计赛时过题数");
        await require("./contests.cjs").enrich(p, contests, rows, req, same ? old.full.contests : []);
      }
      if (!valid()) return;
      const snap = {
        user: name,
        at: Date.now(),
        limit,
        zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        ...extra,
        ...compact(rows, limit),
        ...summarize(rows),
        contests: contests.sort((a, b) => b.at - a.at),
        reason,
      };
      if (reason) {
        pending[p] = snap;
        mark("存在缺口");
        return;
      }
      publish(p, { bound: name, full: snap });
      mark("已更新");
    } catch (e) {
      if (valid()) mark("同步失败 · " + e.message);
    } finally {
      if (jobs[p] === job) {
        delete jobs[p];
        run.state = status[p];
        log.add(p + (status[p] === "已更新" ? " success" : " ended"));
        try {
          s.save("attempt" + p, run);
        } catch {
          mark("同步日志写入失败");
        }
        emit("data", p);
      }
      job.resolve();
    }
  }
  function refresh(which, full = false) {
    for (const p of platforms)
      if ((which === "ALL" || which === p) && active[p].bound &&
          !pending[p] && !jobs[p])
        sync(p, null, full);
  }
  function snapshot() {
    return Object.fromEntries(
      platforms.map((p) => {
        const cur = state[p],
          a = active[p],
          h = hist[p],
          job = jobs[p];
        return [
          p,
          {
            user: cur?.user,
            currentRating: cur?.currentRating,
            bound: a.bound,
            success: a.full?.at,
            at: cur?.at,
            total: cur?.total,
            attempted: cur?.attempted,
            solved: cur?.solved,
            daily: cur?.daily,
            contests: cur?.contests,
            reason: cur?.reason,
            migrationWarning: cur?.migrationWarning || undefined,
            last: attempt[p]?.at,
            difficulty: cur?.topics.reduce((acc, t) => {
              const k =
                t.rating != null ? Math.floor(t.rating / 200) * 200 : "未知";
              const row = (acc[k] ??= [0, 0]);
              row[0]++;
              if (t.ac) row[1]++;
              return acc;
            }, {}),
            status: status[p],
            busy: job?.kind === "sync",
            historyBusy: job?.kind === "history",
            pending: pending[p] && {
              user: pending[p].user,
              reason: pending[p].reason,
              canKeep: pending[p].user === a.bound,
            },
            recent: cur?.recent.length,
            history: !!h?.result,
            historyInfo: h && {
              user: h.user,
              start: h.start,
              end: h.end,
              zone: h.zone,
              status: h.status,
              error: h.error,
              busy: !!h.busy,
              requestedAt: h.requestedAt,
              completedAt: h.completedAt,
              seq: h.seq,
            },
          },
        ];
      }),
    );
  }
  function records(p, group, filter, size, page, temp = false) {
    if (p !== "ALL") platform(p);
    if (
      ![20, 50, 100, 200].includes(size) ||
      !Number.isSafeInteger(page) ||
      page < 1
    )
      throw Error("分页错误");
    const result = [];
    for (const key of platforms) {
      if (p !== "ALL" && key !== p) continue;
      const view = temp ? hist[key]?.result : state[key];
      if (!view) continue;
      for (const r of group ? view.topics : view.recent)
        if (!filter || filter === r.verdict) result.push({ ...r, p: key });
    }
    result.sort(
      (a, b) =>
        (group ? b.last - a.last : b.at - a.at) ||
        a.p.localeCompare(b.p) ||
        (group ? a.problem.localeCompare(b.problem) : b.id - a.id),
    );
    return {
      total: result.length,
      rows: result.slice((page - 1) * size, page * size),
    };
  }
  function history(p, start, end) {
    platform(p);
    if (!start && !end) {
      invalidateHistory(p);
      emit("data", p);
      return;
    }
    if (!active[p].bound || jobs[p] || pending[p])
      throw Error("请先绑定账号并处理同步任务");
    const [lo, hi] = range(start, end);
    invalidateHistory(p);
    return runHistory(p, start, end, lo, hi);
  }
  async function runHistory(p, start, end, lo, hi) {
    const job = { kind: "history", controller: new AbortController() },
      seq = (histSeq[p] = (histSeq[p] || 0) + 1),
      user = active[p].bound,
      zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    job.finished = new Promise((resolve) => (job.resolve = resolve));
    jobs[p] = job;
    const h = (hist[p] = {
      seq,
      user,
      start,
      end,
      lo,
      hi,
      zone,
      status: "查询中",
      busy: true,
      error: "",
      result: null,
      requestedAt: Date.now(),
      completedAt: null,
    });
    emit("data", p);
    const req = (url) => query(url, job.controller.signal);
    const valid = () =>
      jobs[p] === job && hist[p] === h && h.seq === seq &&
      !job.controller.signal.aborted;
    try {
      const name = await verify(p, user, req);
      if (!valid()) return;
      h.user = name;
      const progress = (label) => {
        if (!valid()) return;
        h.stage = label;
        emit("data", p);
      };
      const { rows, reason } = p === "NC"
        ? await nc.scan(name, req, null, [], progress)
        : await pages(p, name, req, [], n => progress("已读取 " + n + " 条"));
      if (!valid()) return;
      if (reason) throw Error(reason);
      const subset = rows.filter((x) => x.at >= lo && x.at < hi);
      h.result = {
        recent: subset,
        ...summarize(subset),
        scope: { user: name, start, end, zone, seq },
      };
      h.completedAt = Date.now();
      h.status = "历史查询完成";
      h.error = "";
    } catch (e) {
      if (valid()) {
        h.result = null;
        h.status = "失败 · " + e.message;
        h.error = e.message;
        h.completedAt = Date.now();
      }
    } finally {
      if (jobs[p] === job) {
        delete jobs[p];
        h.busy = false;
        if (h.status === "查询中") {
          h.status = "已取消";
          h.result = null;
        }
        emit("data", p);
      }
      job.resolve();
    }
  }
  const methods = {
    snapshot,
    records,
    cancel,
    sync(p, id, full) {
      if (id == null) refresh(p, !!full);
      else return sync(p, id, true);
    },
    unbind(p) {
      platform(p);
      invalidateHistory(p);
      cancel(p);
      publish(p, { ...active[p], bound: null });
      status[p] = "已解绑";
      emit("data", p);
    },
    resolve(p, action) {
      platform(p);
      if (action === "restore" && active[p].full)
        publish(p, { ...active[p], partial: null });
      else if (
        action === "keep" &&
        pending[p] &&
        pending[p].user === active[p].bound
      )
        publish(p, { ...active[p], partial: pending[p] });
      else delete pending[p];
      status[p] = state[p]?.reason ? "不完整" : "缓存";
      if (state[p]?.migrationWarning) status[p] = state[p].migrationWarning;
      emit("data", p);
    },
    history,
  };
  let interval;
  let stopping;
  return {
    methods,
    syncAccount: sync,
    refresh,
    start() {
      for (const p of platforms) if (config[p + "start"] ?? true) refresh(p);
      interval = setInterval(() => {
        for (const p of platforms)
          if (
            (config[p + "hours"] ?? (config[p + "auto"] === false ? 0 : 3)) > 0 &&
            Date.now() - (attempt[p]?.at || 0) >= (config[p + "hours"] ?? 3) * 3600000
          )
            refresh(p);
      }, 60000);
    },
    stop() {
      if (stopping) return stopping;
      stopping = (async () => {
        clearInterval(interval);
        const running = platforms.flatMap((p) =>
          jobs[p]?.finished ? [jobs[p].finished] : [],
        );
        platforms.forEach(cancel);
        if (!running.length) return;
        await Promise.race([
          Promise.allSettled(running),
          new Promise((resolve) => setTimeout(resolve, 3000)),
        ]);
        // Abort-aware transports settle immediately. If a misbehaving one
        // ignores abort, detach it so the final store close cannot be raced.
        for (const p of platforms)
          if (jobs[p]?.controller.signal.aborted) delete jobs[p];
      })();
      return stopping;
    },
  };
}
module.exports = {
  range,
  compact,
  expand,
  coreService,
  migrateSnapshot,
  SNAPSHOT_VERSION,
};
