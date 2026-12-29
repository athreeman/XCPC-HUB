const { coreService, expand } = require("./core.cjs");
const { valid } = require("./api.cjs");
const { uid } = require("./nc-id.cjs");
const sites = ["CF", "AT", "NC"];
const key = (p, h) => p + ":" + (p === "AT" ? h : h.toLowerCase());
function requireValue(ok, msg = "参数无效") {
  if (!ok) throw Error(msg);
}
function label(v) {
  requireValue(
    typeof v === "string" && v.trim() && v.trim().length <= 80,
    "请填写名称，最多可输入 80 个字符。",
  );
  return v.trim();
}
function normalize(row) {
  const handles = {};
  for (const p of sites) {
    const text = String(row[p] ?? "").trim();
    if (!text) continue;
    const h = p === "NC" ? uid(text) : text;
    requireValue(valid(p, h), p + " 账号格式无效");
    handles[p] = h;
  }

  requireValue(Object.keys(handles).length, "至少填写一个有效平台账号");
  return handles;
}
function add(model, row, editing = false) {
  const handles = normalize(row);
  const hits = model.members.filter((m) =>
    sites.some(
      (p) =>
        handles[p] &&
        m.handles[p] &&
        key(p, m.handles[p]) === key(p, handles[p]),
    ),
  );
  requireValue(hits.length <= 1, "账号属于多个成员，请分开处理");
  let m = editing ? model.members.find((x) => x.id === row.id) : hits[0];
  if (editing)
    requireValue(m && (!hits.length || hits[0] === m), "账号已被其他成员使用");
  const input = String(row.name ?? "").trim();
  requireValue(
    editing || !m || !input || input === m.name,
    "账号已存在，请在成员管理中编辑，原姓名为 " + m?.name,
  );
  const name = label(input || m?.name || Object.values(handles)[0]);
  let action = "重复";
  if (!m) {
    m = { id: crypto.randomUUID(), name, handles };
    model.members.push(m);
    action = "新增";
  } else {
    if (!editing)
      for (const p of sites)
        requireValue(
          !handles[p] ||
            !m.handles[p] ||
            key(p, handles[p]) === key(p, m.handles[p]),
          p + " 已有其他账号，请编辑成员",
        );
    const next = editing ? handles : { ...m.handles, ...handles };
    if (name !== m.name || sites.some((p) => next[p] !== m.handles[p]))
      action = "更新";

    m.name = name;
    m.handles = next;
  }
  return action;
}
function create({ s, emit, query, log, confirmAction }) {
  let model = s.read("team:v1") || { teams: [], members: [] },
    running,
    active,
    progress,
    closing = false;
  const read = (k) => s.read("team:summary:" + k);
  const team = (id) => {
    const t = model.teams.find((t) => t.id === id);
    requireValue(t, "团队不存在");
    return t;
  };
  const notify = () => emit("teamProgress", progress);
  function list() {
    const states = {};
    for (const m of model.members)
      for (const [p, h] of Object.entries(m.handles)) {
        const k = key(p, h);
        const a = s.read("team:state:" + k);
        states[k] =
          a?.state === "同步中" && progress?.key !== k
            ? { ...a, state: "上次中断" }
            : a;
      }
    const last = s.read("team:last");
    return {
      ...model,
      states,
      progress,
      last: model.teams.some((t) => t.id === last && !t.archived) ? last : "",
    };
  }
  function change(action, id, row) {
    requireValue(!running, "请先等待同步结束或取消同步");
    const next = structuredClone(model),
      t = next.teams.find((t) => t.id === id);
    if (["rename", "archive", "delete", "join", "leave"].includes(action))
      requireValue(t, "请先选择团队");
    if (["create", "rename"].includes(action)) {
      const name = label(row);
      requireValue(
        !next.teams.some((x) => x !== t && x.name === name),
        "团队名重复",
      );
      if (action === "create") {
        requireValue(!next.teams.some((x) => x.name === name), "团队名重复");
        next.teams.push({ id: crypto.randomUUID(), name, links: [] });
      } else t.name = name;
    } else if (action === "archive") t.archived = !t.archived;
    else if (action === "delete") {
      if (
        !confirmAction(
          "删除团队「" +
            t.name +
            "」及其关联历史？成员档案与其他团队仍会保留。",
        )
      )
        return false;
      next.teams = next.teams.filter((x) => x !== t);
    } else if (action === "deleteProfile") {
      const m = next.members.find((m) => m.id === row);
      requireValue(m, "成员不存在");
      const count = next.teams.filter((t) =>
        t.links.some((l) => l.id === row && !l.left),
      ).length;
      if (
        !confirmAction(
          "删除成员「" +
            m.name +
            "」及其在 " +
            count +
            " 支团队中的关联？平台缓存保留，其他成员不受影响。",
        )
      )
        return false;
      next.members = next.members.filter((x) => x !== m);
      for (const group of next.teams)
        group.links = group.links.filter((l) => l.id !== row);
    } else if (action === "leave") {
      const l = t.links.find((l) => l.id === row && !l.left);
      requireValue(l);
      if (!confirmAction("将成员移出当前团队？历史数据将保留。")) return false;
      l.left = Date.now();
    } else if (action === "join") {
      requireValue(
        next.members.some((m) => m.id === row) &&
          !t.links.some((l) => l.id === row && !l.left),
      );
      t.links.push({ id: row, joined: Date.now() });
    } else if (action === "edit") {
      add(next, row, true);
      if (
        !confirmAction(
          "更新全局成员档案？所有关联团队将同步变更。换绑后旧账号数据会单独保留。",
        )
      )
        return false;
    } else if (action === "add") {
      const result = add(next, row);
      requireValue(result !== "重复", "该成员档案已存在");
      if (
        result === "更新" &&
        !confirmAction("该账号已有成员档案，是否补充平台账号并同步到关联团队？")
      )
        return false;
    } else if (action === "preview" || action === "import") {
      requireValue(Array.isArray(row) && row.length > 0, "请填写成员");
      const report = row.map((r) => {
        try {
          return add(next, r);
        } catch (e) {
          return "无效 · " + e.message;
        }
      });
      if (action === "preview") return report;
      requireValue(!report.some((x) => x.startsWith("无效")), "请修正无效行");
      if (
        report.includes("更新") &&
        !confirmAction("现有成员的平台账号将同步更新到所有关联团队，是否继续？")
      )
        return false;
    } else throw Error("操作无效");
    if (["archive", "delete"].includes(action) && s.read("team:last") === id)
      s.save("team:last", "");
    s.save("team:v1", next);
    model = next;
    return true;
  }
  function view(id, member) {
    const t = team(id),
      ids = new Set(t.links.filter((l) => !l.left).map((l) => l.id));
    const result = {};
    for (const m of model.members)
      if (ids.has(m.id) && (!member || member === m.id)) {
        for (const [p, h] of Object.entries(m.handles)) {
          const k = key(p, h);
          result[k] = read(k);
        }
      }
    return result;
  }
  function details(id, p) {
    const h = model.members.find((m) => m.id === id)?.handles[p];
    requireValue(sites.includes(p) && h);
    const snap = s.read("team:data:" + key(p, h))?.full;
    return snap ? expand(snap) : [];
  }
  // Read the compact submission index, returning only the requested page.
  async function ledger(...args) {
    for (let attempt = 0; ; attempt++) {
      try {
        return await readLedger(...args);
      } catch (err) {
        if (!closing && err.code === "TEAM_CHANGED" && attempt === 0) continue;
        log.add("teamLedger: " + String(err.message || err));
        throw err;
      }
    }
  }
  async function readLedger(id, member, platform, from, to, result, page) {
    const group = team(id);
    function ensureCurrent() {
      if (closing || !model.teams.includes(group))
        throw Object.assign(Error("团队数据已变化，请重试。"), { code: "TEAM_CHANGED" });
    }
    requireValue(
      !group.archived &&
        typeof member === "string" &&
        (!platform || sites.includes(platform)) &&
        Number.isFinite(from) &&
        Number.isFinite(to) &&
        from <= to &&
        ["all", "ac", "other"].includes(result) &&
        Number.isSafeInteger(page) &&
        page >= 0,
    );
    const members = new Set(
      group.links.filter((l) => !l.left).map((l) => l.id),
    );
    const limit = (page + 1) * 50;
    let rows = [],
      total = 0;
    for (const m of model.members) {
      if (!members.has(m.id) || (member && m.id !== member)) continue;
      for (const [p, h] of Object.entries(m.handles)) {
        if (platform && p !== platform) continue;
        ensureCurrent();
        const snap = s.read("team:data:" + key(p, h))?.full;
        if (!snap) continue;
        const topics = new Map(snap.topics.map((t) => [t.problem, t]));
        let count = 0;
        for (const [sid, at, problem, verdict, , link] of snap.index) {
          if (
            at < from ||
            at > to ||
            (result === "ac" && verdict !== "AC") ||
            (result === "other" && verdict === "AC")
          )
            continue;
          total++;
          if (count++ >= limit) continue;
          const topic = topics.get(problem);
          rows.push({
            sid,
            at,
            p,
            name: m.name,
            h,
            problem,
            link: link || topic?.link || problem,
            title: topic?.name || problem,
            verdict,
            rating: topic?.rating,
            first: verdict === "AC" && topic?.first === at,
          });
        }
        rows.sort((a, b) => b.at - a.at || b.sid - a.sid);
        if (rows.length > limit) rows.length = limit;
        await new Promise((resolve) => setImmediate(resolve));
      }
    }
    ensureCurrent();
    return { total, rows: rows.slice(page * 50) };
  }
  async function syncOne({ p, h, k }, cache) {
    const prefix = "team:data:" + k,
      state = "team:state:" + k;
    let status = "同步中";
    const write = () => {
      const success = read(k)?.at;
      s.save(state, {
        state: status === "已取消" ? (success ? "已更新" : "待同步") : status,
        task: status,
        success,
      });
    };
    write();
    const isolated = {
      config: {
        syncAllHistory: s.config?.syncAllHistory,
        syncDays: s.config?.syncDays,
        syncCount: s.config?.syncCount,
      },
      read: (x) => (x === p ? s.read(prefix) : null),
      save(x, value) {
        if (closing || progress.cancel) return;
        if (x === "attempt" + p) {
          status = value.state;
          return;
        }
        if (x !== p || !value.full || value.full.reason) return;
        const a = value.full;
        s.db.exec("BEGIN IMMEDIATE");
        try {
          s.save(prefix, value);
          s.save("team:summary:" + k, {
            at: a.at,
            currentRating: a.currentRating,
            daily: a.daily,
            latest: a.recent[0]?.at,
            contests: a.contests,
          });
          s.db.exec("COMMIT");
        } catch (e) {
          s.db.exec("ROLLBACK");
          throw e;
        }
      },
    };
    async function shared(url, signal) {
      if (
        !/\/(contest\.list\?gym=false|problemset\.problems|contests\.json|contest-problem\.json)$/.test(
          url,
        )
      )
        return query(url, signal);
      if (!cache.has(url)) cache.set(url, await query(url, signal));
      return cache.get(url);
    }
    active = coreService({ s: isolated, emit: () => {}, query: shared, log });
    try {
      await active.syncAccount(p, h, false);
    } finally {
      active = null;
      if (!closing) {
        if (progress.cancel) status = "已取消";
        if (status === "存在缺口") status = "数据不完整";
        write();
      }
    }
    return status === "已更新";
  }
  function sync(id, member, platform) {
    requireValue(!running && !closing, "已有团队同步任务");
    requireValue(
      typeof id === "string" &&
        (typeof member === "string" || Array.isArray(member)) &&
        (platform === "" || sites.includes(platform)),
      "同步范围无效",
    );
    const t = id ? team(id) : null;
    requireValue(!t?.archived, "请先恢复团队");
    const chosen = Array.isArray(member) ? new Set(member) : null;
    if (chosen) {
      requireValue(chosen.size, "请至少选择一名成员");
      const current = new Set((t ? t.links.filter(l => !l.left) : model.members).map(m => m.id));
      for (const mid of chosen)
        requireValue(current.has(mid), "成员已变化，请重新选择");
    }
    const jobs = new Map();
    for (const m of model.members) {
      if (
        (chosen ? !chosen.has(m.id) : member && m.id !== member) ||
        (t && !t.links.some((l) => l.id === m.id && !l.left))
      )
        continue;
      for (const [p, h] of Object.entries(m.handles)) {
        if (platform && p !== platform) continue;
        const k = key(p, h);
        jobs.set(k, { p, h, k, name: m.name });
      }
    }
    requireValue(jobs.size, "没有符合条件的平台账号");
    progress = { id, total: jobs.size, done: 0, failed: 0 };
    running = Promise.resolve()
      .then(async () => {
        const cache = new Map();
        for (const job of jobs.values()) {
          if (progress.cancel || closing) break;
          Object.assign(progress, { key: job.k, name: job.name, p: job.p });
          notify();
          try {
            if (!(await syncOne(job, cache)) && !progress.cancel)
              progress.failed++;
          } catch (e) {
            progress.failed++;
            if (!closing)
              s.save("team:state:" + job.k, {
                state: "同步失败",
                success: read(job.k)?.at,
              });
          }
          if (!progress.cancel) progress.done++;
        }
      })
      .catch(() => log.add("team sync interrupted"))
      .finally(() => {
        const end = progress;
        progress = null;
        running = null;
        if (!closing) {
          notify();
          emit("teamDone", end);
        }
      });
  }
  function cancel() {
    if (progress) {
      progress.cancel = true;
      active?.methods.cancel(progress.p);
      if (!closing) notify();
    }
  }
  return {
    methods: {
      teamList: list,
      teamRemember(id) {
        requireValue(!team(id).archived);
        s.save("team:last", id);
      },
      teamLedger: ledger,
      teamView: view,
      teamDetails: details,
      teamChange: change,
      teamSync: sync,
      teamCancel: cancel,
    },
    async stop() {
      closing = true;
      cancel();
      await active?.stop();
      if (running)
        await Promise.race([running, new Promise((r) => setTimeout(r, 3000))]);
    },
  };
}
module.exports = { create };
