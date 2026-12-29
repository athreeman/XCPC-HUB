const { cf, pages, verify, valid, day } = require("./api.cjs");
const path = require("path"),
  fs = require("fs"),
  { spawn } = require("child_process");
const { range } = require("./core.cjs");
const DAY = 86400000;
const problemId = (x) => x.contestId + "/" + x.index;
const shape = (p) =>
  !!p &&
  Number.isSafeInteger(p.contestId) &&
  p.contestId > 0 &&
  /^[A-Za-z0-9]+$/.test(p.index) &&
  typeof p.name === "string" &&
  Array.isArray(p.tags) &&
  p.tags.every((t) => typeof t === "string") &&
  p.type === "PROGRAMMING";
const good = (p) =>
  shape(p) &&
  Number.isSafeInteger(p.rating) &&
  p.rating >= 0;
function parameters(input, tags, now = new Date()) {
  const num = (x) =>
    typeof x === "string" && /^\d+$/.test(x) && Number.isSafeInteger(+x);
  if (!num(input.min) || !num(input.max) || +input.min > +input.max)
    throw Error("请输入非负整数评分下限和上限，下限不能高于上限");
  if (!num(input.count) || +input.count < 1 || +input.count > 10)
    throw Error("数量应为 1 至 10 的整数");
  if (!Array.isArray(input.tags) || input.tags.some((t) => !tags.includes(t)))
    throw Error("标签不在当前题库中");
  if (input.tags.length && !["any", "all"].includes(input.mode))
    throw Error("请选择标签逻辑 AND 或 OR");
  let lower, upper;
  if (input.years === "custom") {
    if (input.end > day(now)) throw Error("结束日期不能晚于今天");
    [lower, upper] = range(input.start, input.end, 100000);
  } else {
    if (!["1", "2", "3", "5"].includes(input.years))
      throw Error("请选择比赛日期");
    const start = new Date(now);
    start.setFullYear(
      start.getFullYear() - Number(input.years),
      start.getMonth(),
      1,
    );
    start.setDate(
      Math.min(
        now.getDate(),
        new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate(),
      ),
    );
    lower = +start;
    upper = +now + 1;
  }
  return {
    min: +input.min,
    max: +input.max,
    count: +input.count,
    tags: input.tags,
    mode: input.tags.length ? input.mode : undefined,
    lower: lower / 1000,
    upper: upper / 1000,
  };
}
function killTree(pid) {
  return new Promise((resolve) => {
    if (!Number.isInteger(pid) || pid <= 0) return resolve();
    if (process.platform === "win32") {
      const k = spawn("taskkill.exe", ["/PID", String(pid), "/T", "/F"], {
        windowsHide: true,
        stdio: "ignore",
      });
      k.once("error", () => {
        try {
          process.kill(pid);
        } catch {}
        resolve();
      });
      k.once("close", resolve);
    } else {
      try {
        process.kill(pid, "SIGKILL");
      } catch {}
      resolve();
    }
  });
}
function runWorker(exe, file, job, signal, stage) {
  signal.throwIfAborted();
  if (
    !path.isAbsolute(exe) ||
    !exe.toLowerCase().endsWith(".exe") ||
    !fs.statSync(exe).isFile()
  )
    throw Error("Python 路径无效");
  return new Promise((resolve, reject) => {
    const child = spawn(exe, ["-I", "-B", "-u", file], {
      windowsHide: true,
      stdio: ["pipe", "pipe", "ignore"],
    });
    let buffer = "",
      result,
      started = false,
      timer,
      killPromise,
      failure;
    function send(data) {
      child.stdin.write(
        JSON.stringify({ v: 1, task_id: job.task_id, ...data }) + "\n",
      );
    }
    function terminate() {
      if (killPromise) return;
      killPromise = killTree(child.pid).catch(() => {});
    }
    function abort() {
      clearTimeout(timer);
      send({ type: "cancel" });
      timer = setTimeout(terminate, 5000);
    }
    function fail() {
      failure = Error("Python 进程异常，请检查解释器版本和 requests");
      terminate();
    }

    timer = setTimeout(fail, 15000);
    signal.addEventListener("abort", abort, { once: true });
    child.stdin.on("error", () => {});
    child.on("error", () => {
      failure = Error("无法启动 Python，请检查解释器");
    });
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      buffer += chunk;
      if (buffer.length > 1048576) return fail();
      let end;
      while ((end = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 1);
        if (result || signal.aborted) continue;
        try {
          const m = JSON.parse(line);
          if (m.v !== 1 || m.task_id !== job.task_id) throw Error();
          if (
            job.type === "probe" &&
            m.type === "ready" &&
            m.version &&
            m.requests
          ) {
            result = m;
            continue;
          }
          if (job.type === "draw" && m.type === "started" && !started) {
            started = true;
            clearTimeout(timer);
            stage("筛选与抽样");
            send({ type: "continue" });
            continue;
          }
          if (started && m.type === "result") {
            result = m;
            continue;
          }
          throw Error();
        } catch {
          fail();
        }
      }
    });
    child.on("close", async (code) => {
      clearTimeout(timer);
      signal.removeEventListener("abort", abort);
      if (killPromise) await killPromise;
      if (signal.aborted || failure || code !== 0 || !result || buffer.trim())
        reject(failure || Error(signal.aborted ? "已取消" : "Python 异常退出"));
      else resolve(result);
    });
    send(job);
  });
}
function eligible(job) {
  // Never trust the worker's count. Recompute the complete legal candidate
  // pool from the frozen input, including the union of every user's AC set.
  if (
    !Array.isArray(job.handles) ||
    !Array.isArray(job.problems) ||
    !job.problems.every(shape) ||
    !job.handles.every((h) => typeof h === "string" && valid("CF", h))
  )
    throw Error("冻结题池结构错误");
  const solved = new Set();
  for (const h of job.handles) {
    if (!Array.isArray(job.solved?.[h])) throw Error("冻结 AC 数据错误");
    for (const id of job.solved[h]) {
      if (!/^\d+\/[A-Za-z0-9]+$/.test(id)) throw Error("冻结 AC 数据错误");
      solved.add(id);
    }
  }
  const result = new Map();
  for (const p of job.problems) {
    const key = problemId(p);
    if (result.has(key) || solved.has(key)) continue;
    if (!matchesPlan(p, job)) continue;
    result.set(key, p);
  }
  return result;
}
function matchesPlan(p, job) {
  const start = job.starts?.[p.contestId];
  if (
    !Number.isFinite(start) ||
    !(start >= job.lower && start < job.upper) ||
    !Number.isSafeInteger(job.min) ||
    !Number.isSafeInteger(job.max) ||
    !Number.isSafeInteger(job.count) ||
    job.count < 1 ||
    job.count > 10 ||
    !Array.isArray(job.tags) ||
    !good(p) ||
    p.rating < job.min ||
    p.rating > job.max
  )
    return false;
  if (!job.tags.length) return true;
  if (!["all", "any"].includes(job.mode)) throw Error("冻结标签规则错误");
  return job.mode === "all"
    ? job.tags.every((t) => p.tags.includes(t))
    : job.tags.some((t) => p.tags.includes(t));
}
function validate(job, msg) {
  const n = job.count,
    k = msg.actual_count,
    list = msg.problems;
  const pool = eligible(job),
    expected = Math.min(n, pool.size);
  if (
    msg.v !== 1 ||
    msg.type !== "result" ||
    job.task_id !== msg.task_id ||
    msg.requested_count !== n ||
    !Number.isSafeInteger(msg.available) ||
    msg.available !== pool.size ||
    k !== expected ||
    !Array.isArray(list) ||
    k !== list.length ||
    msg.status !== (k === 0 ? "empty" : k === n ? "ok" : "partial")
  )
    throw Error("批次结构错误");
  const seen = new Set(),
    solved = new Set(job.handles.flatMap((h) => job.solved[h]));
  for (const item of list) {
    const key = item && problemId(item);
    if (
      seen.has(key) ||
      solved.has(key) ||
      !pool.has(key) ||
      pool.get(key).name !== item.name ||
      pool.get(key).rating !== item.rating ||
      JSON.stringify(pool.get(key).tags) !== JSON.stringify(item.tags)
    )
      throw Error("题目重复或条件不匹配");
    seen.add(key);
  }
  if (k === expected && pool.size <= n && seen.size !== pool.size)
    throw Error("未覆盖全部真实可选题目");
  return list;
}
function results(ps) {
  let undoable = null;
  return {
    commit(job, msg, signal) {
      signal.throwIfAborted();
      const list = validate(job, msg);
      if (job.final) throw Error("重复终态");
      job.final = true;
      if (!list.length) return "没有符合条件的题目，已保留上批";
      const batch = {
        id: job.task_id,
        at: Date.now(),
        params: job.params,
        handles: job.handles,
        requested: job.count,
        items: list,
      };
      ps.db.exec("BEGIN IMMEDIATE");
      try {
        ps.save("batch", batch);
        if (JSON.stringify(ps.read("batch")) !== JSON.stringify(batch))
          throw Error("写入未通过校验");
        signal.throwIfAborted();
        ps.db.exec("COMMIT");
      } catch (e) {
        ps.db.exec("ROLLBACK");
        throw e;
      }
      undoable = null;
      return "请求 " + job.count + " 道，实际抽到 " + list.length + " 道";
    },
    remove(id, key) {
      const b = ps.read("batch");
      if (!b || b.id !== id) throw Error("批次已变更");
      const idx = b.items.findIndex((i) => problemId(i) === key);
      if (idx < 0) throw Error("题目已删除");
      const [item] = b.items.splice(idx, 1);
      ps.save("batch", b);
      undoable = { id, key, idx, item, until: Date.now() + 5000 };
    },
    undo(id, key) {
      const b = ps.read("batch"),
        u = undoable;
      if (
        !b ||
        b.id !== id ||
        u?.id !== id ||
        u.key !== key ||
        u.until < Date.now()
      )
        throw Error("已超过撤销时间");
      b.items.splice(u.idx, 0, u.item);
      ps.save("batch", b);
      undoable = null;
    },
    clear(id) {
      if (ps.read("batch")?.id === id) {
        ps.save("batch", null);
        undoable = null;
      }
    },
    pending: () => (undoable && undoable.until > Date.now() ? undoable : null),
  };
}
function cleanup(cache, now = Date.now()) {
  for (const [name, user] of Object.entries(cache))
    if (user.deleted && now - user.deleted >= 30 * DAY) delete cache[name];
  return cache;
}
function pickerService({ ps, plugin, base, emit, log, query, dialog, win }) {
  const builtin = path.join(base, "python", "python.exe"),
    script = path.join(base, "picker", "worker.py"),
    res = results(ps);
  const cacheDir = path.join(plugin, "problem-cache"),
    contestDir = path.join(plugin, "contest-cache");
  for (const dir of [cacheDir, contestDir, path.join(plugin, "handles")])
    fs.mkdirSync(dir, { recursive: true });
  let pool,
    starts,
    users = cleanup(ps.read("users") || {}),
    params = ps.config.params || { tags: [] },
    env = "",
    status = "",
    task,
    stopped = false,
    stopping;
  ps.save("users", users);
  const notify = () => emit("picker");
  function stage(msg) {
    if (task?.signal.aborted && msg !== "已取消") return;
    status = msg;
    notify();
  }
  const exe = () => ps.config.exe || builtin;
  const current = () =>
    Object.values(users)
      .filter((u) => !u.deleted)
      .sort((a, b) => a.order - b.order);
  let tagList = [];
  const labels = () => tagList;
  function picker() {
    return {
      params,
      env,
      busy: !!task,
      status,
      exe: ps.config.exe,
      tags: labels(),
      batch: ps.read("batch"),
      undo: res.pending(),
      users: current().map(({ name, at, error }) => ({ name, at, error })),
      needsResync: Object.values(users)
        .filter((u) => u.needsResync || u.legacy)
        .map((u) => u.name),
    };
  }
  function idle() {
    if (task) throw Error("任务进行中");
  }
  function launch(fn) {
    idle();
    if (stopped) return Promise.reject(Error("应用正在退出"));
    const controller = new AbortController(),
      signal = controller.signal;
    task = controller;
    controller.promise = (async () => {
      try {
        stage("准备中");
        const message = await fn(signal);
        signal.throwIfAborted();
        stage(message || "已完成");
        log.add("picker success");
      } catch (e) {
        stage(signal.aborted ? "已取消" : e.message);
        log.add("picker failed");
        if (!signal.aborted) throw e;
      } finally {
        if (task === controller) task = null;
        notify();
      }
    })();
    return controller.promise;
  }
  async function probe(signal, python = exe()) {
    env = "";
    const r = await runWorker(
      python,
      script,
      { type: "probe", task_id: crypto.randomUUID() },
      signal,
      stage,
    );
    env = "Python " + r.version + " · requests " + r.requests;
  }
  const request = (method, params, signal) => query(cf(method, params), signal);
  function load(file, valid) {
    try {
      const data = JSON.parse(fs.readFileSync(file, "utf8"));
      if (
        data.version === 1 &&
        Date.now() >= data.at &&
        Date.now() - data.at < DAY &&
        valid(data)
      )
        return data;
    } catch {}
  }
  function replace(file, data) {
    const tmp = file + ".tmp";
    fs.writeFileSync(tmp, JSON.stringify(data));
    JSON.parse(fs.readFileSync(tmp, "utf8"));
    fs.renameSync(tmp, file);
  }
  const problemFile = path.join(cacheDir, "set.json"),
    contestFile = path.join(contestDir, "starts.json");
  const validStarts = (obj) =>
    obj &&
    Object.keys(obj).length &&
    Object.entries(obj).every(
      ([k, v]) => /^\d+$/.test(k) && Number.isSafeInteger(v) && v > 0,
    );
  async function library(signal, contests) {
    let next = load(problemFile, (d) => d.list.length && d.list.every(good));
    let times = load(contestFile, (d) => validStarts(d.starts));
    if (!next) {
      stage("获取 Codeforces 题库");
      const result = await request("problemset.problems", {}, signal);
      const map = new Map();
      for (const item of result.problems) {
        if (
          item.type !== "PROGRAMMING" ||
          item.rating == null ||
          item.contestId == null ||
          item.index == null
        )
          continue;
        const { contestId, index, rating, name, tags, type } = item,
          p = { contestId, index, rating, name, tags, type },
          k = problemId(p);
        if (
          !good(p) ||
          (map.has(k) && JSON.stringify(p) !== JSON.stringify(map.get(k)))
        )
          throw Error("题库字段缺失或题号冲突");
        map.set(k, p);
      }
      if (!map.size) throw Error("题库为空");
      next = { version: 1, at: Date.now(), list: [...map.values()] };
    }
    if (contests && !times) {
      stage("读取比赛开始时间");
      times = {
        version: 1,
        at: Date.now(),
        starts: Object.fromEntries(
          (await request("contest.list", {}, signal))
            .filter((c) => c.startTimeSeconds)
            .map((c) => [c.id, c.startTimeSeconds]),
        ),
      };
      if (!validStarts(times.starts)) throw Error("比赛信息缺失");
    }
    signal.throwIfAborted();
    if (next.at !== pool?.at) replace(problemFile, next);
    if (times && times.at !== starts?.at) replace(contestFile, times);
    pool = next;
    starts = times;
    tagList = [...new Set(pool.list.flatMap((p) => p.tags))].sort();
  }
  async function syncHandle(user, signal, prior) {
    try {
      const req = (url) => query(url, signal);
      const prev =
        prior?.index?.map(([id, at, problem, verdict]) => ({
          id,
          at,
          problem,
          verdict,
        })) || [];
      const { rows, reason } = await pages("CF", user, req, prev, (n) =>
        stage(user + " · " + n + " 条提交"),
      );
      if (reason) throw Error(reason);
      return {
        name: user,
        at: Date.now(),
        order: prior?.order,
        solved: [
          ...new Set(
            rows.filter((r) => r.verdict === "AC").map((r) => r.problem),
          ),
        ],
        index: rows.map((r) => [r.id, r.at, r.problem, r.verdict]),
      };
    } catch (e) {
      throw Error(user + " 同步失败 · " + e.message);
    }
  }
  function persist(next, signal) {
    signal.throwIfAborted();
    ps.save("users", next);
    users = next;
    notify();
  }
  async function syncAll(names, signal) {
    for (const [i, name] of names.entries()) {
      stage("同步 " + name + " · " + (i + 1) + " / " + names.length);
      const key = name.toLowerCase();
      try {
        persist(
          { ...users, [key]: await syncHandle(name, signal, users[key]) },
          signal,
        );
      } catch (e) {
        persist(
          { ...users, [key]: { ...users[key], error: e.message } },
          signal,
        );
        throw e;
      }
    }
  }
  function draw(action, one) {
    if (action === "tags" && task) return;
    if (action === "cancel") {
      task?.abort();
      return;
    }
    return launch(async (signal) => {
      if (action === "tags") {
        await library(signal, false);
        return "标签库已加载";
      }
      if (action === "probe") {
        await probe(signal);
        return env;
      }
      const handles = current().map((u) => u.name);
      if (!handles.length) throw Error("请先添加 Handle");
      if (action === "refresh") {
        if (one && !handles.includes(one)) throw Error("名单已改变");
        await syncAll(one ? [one] : handles, signal);
        return "同步完成";
      }
      if (action !== "draw" || !env) throw Error("请先检查解释器");
      const frozen = structuredClone(params);
      const start = new Date();
      if (frozen.tags?.length && !labels().length) await library(signal, false);
      parameters(frozen, labels(), start);
      await syncAll(handles, signal);
      await library(signal, true);
      const plan = parameters(frozen, labels(), start);
      if (
        handles.some(
          (u) => !users[u.toLowerCase()]?.at || users[u.toLowerCase()].error,
        )
      )
        throw Error("用户数据不完整");
      const job = {
        ...plan,
        params: frozen,
        task_id: crypto.randomUUID(),
        type: "draw",
        handles,
        solved: Object.fromEntries(
          handles.map((u) => [u, users[u.toLowerCase()].solved]),
        ),
        problems: pool.list,
        starts: starts.starts,
      };
      stage("启动独立 Python");
      const message = await runWorker(exe(), script, job, signal, stage);
      return res.commit(job, message, signal);
    });
  }
  function member(old, value) {
    idle();
    const all = current();
    if (old && !all.some((x) => x.name === old)) throw Error("用户已变化");
    if (value === null && old) {
      const next = {
        ...users,
        [old.toLowerCase()]: {
          ...users[old.toLowerCase()],
          deleted: Date.now(),
        },
      };
      ps.save("users", next);
      users = next;
      notify();
      return;
    }
    if (
      typeof value !== "string" ||
      Object.hasOwn(Object.prototype, value.toLowerCase()) ||
      !valid("CF", value)
    )
      throw Error("Handle 格式错误");
    if (
      all.some(
        (x) => x.name !== old && x.name.toLowerCase() === value.toLowerCase(),
      )
    )
      throw Error("Handle 重复");
    return launch(async (signal) => {
      const name = await verify("CF", value, (url) => query(url, signal));
      const key = name.toLowerCase(),
        prior = cleanup({ ...users })[key];
      const info = await syncHandle(name, signal, prior);
      info.order = old
        ? users[old.toLowerCase()].order
        : (all.at(-1)?.order || 0) + 1;
      const next = { ...users };
      if (old)
        next[old.toLowerCase()] = {
          ...users[old.toLowerCase()],
          deleted: Date.now(),
        };
      next[key] = info;
      persist(next, signal);
      return name + " 已同步";
    });
  }
  const methods = {
    picker,
    draw,
    member,
    parameters(value) {
      idle();
      if (
        (value.hidden != null && typeof value.hidden !== "boolean") ||
        !Array.isArray(value.tags) ||
        value.tags.some(
          (t) => !labels().includes(t) && !params.tags.includes(t),
        ) ||
        JSON.stringify(value).length > 65536 ||
        Object.keys(value).some(
          (k) =>
            ![
              "min",
              "max",
              "count",
              "years",
              "start",
              "end",
              "tags",
              "mode",
              "hidden",
            ].includes(k) ||
            (k !== "tags" && k !== "hidden" && typeof value[k] !== "string"),
        )
      )
        throw Error("标签无效");
      ps.set({ params: value });
      params = value;
    },
    remove: res.remove,
    undo: res.undo,
    clear: res.clear,
    python(custom) {
      idle();
      const chosen = custom
        ? dialog.showOpenDialogSync(win, {
            properties: ["openFile"],
            filters: [{ name: "Python", extensions: ["exe"] }],
          })?.[0]
        : null;
      if (custom && !chosen) return;
      return launch(async (signal) => {
        const previous = env;
        try {
          await probe(signal, chosen || builtin);
        } catch (e) {
          env = previous;
          throw e;
        }
        ps.set({ exe: chosen });
        return env;
      });
    },
    migrate() {
      idle();
      const dir = dialog.showOpenDialogSync(win, {
        properties: ["openDirectory"],
      })?.[0];
      if (!dir) return;
      const read = (name) => {
        const f = path.join(dir, name);
        if (!fs.existsSync(f)) return null;
        if (fs.lstatSync(f).isSymbolicLink()) throw Error("缓存不能是链接");
        const d = JSON.parse(fs.readFileSync(f, "utf8"));
        if (d.version !== 1) throw Error("需要 v1 缓存");
        return d;
      };
      const ac = read("ac-cache.json"),
        contests = read("contest-cache.json");
      const next = { ...users };
      let imported = 0;
      if (ac) {
        if (
          ac.version !== 1 ||
          !ac.handles ||
          typeof ac.handles !== "object" ||
          Array.isArray(ac.handles)
        )
          throw Error("旧 AC 缓存缺少可追溯的 v1 来源信息");
        for (const [key, item] of Object.entries(ac.handles)) {
          const checked = Date.parse(item?.last_checked_utc),
            last = item?.last_submission_id;
          if (
            !valid("CF", key) ||
            key !== key.toLowerCase() ||
            !Array.isArray(item.solved) ||
            !item.solved.every((x) => /^\d+\/[A-Za-z0-9]+$/.test(x)) ||
            new Set(item.solved).size !== item.solved.length ||
            JSON.stringify(item.solved) !==
              JSON.stringify([...item.solved].sort()) ||
            !(
              last === null ||
              (Number.isSafeInteger(last) && last >= 0)
            ) ||
            !Number.isFinite(checked) ||
            checked <= 0 ||
            checked > Date.now() ||
            typeof item.last_checked_utc !== "string" ||
            !/^\d{4}-\d\d-\d\dT/.test(item.last_checked_utc)
          )
            throw Error("旧 AC 缓存格式错误");
          // Legacy data only contains an opaque solved set, not the normalized
          // submissions needed by the current cache. Keep it quarantined as a
          // hint which explicitly requires a fresh online sync. Never turn it
          // into an active user with solved=[] (unknown is not zero AC).
          if (!Object.hasOwn(next, key)) {
            next[key] = {
              name: key,
              deleted: Date.now(),
              needsResync: true,
              legacy: {
                solved: item.solved,
                last_submission_id: last,
                last_checked_utc: item.last_checked_utc,
                source: "ac-cache.json",
                version: 1,
              },
            };
            imported++;
          }
        }
      }
      if (contests) {
        const at = contests.saved_at_epoch * 1000;
        if (
          !validStarts(contests.starts) ||
          !(Date.now() - at >= 0 && Date.now() - at < DAY)
        )
          throw Error("旧比赛缓存无效或已过期");
        replace(contestFile, { version: 1, at, starts: contests.starts });
      }
      ps.save("users", next);
      users = next;
      return imported;
    },
  };
  return {
    methods,
    start: () => {
      if (!stopped) draw("probe")?.catch(() => {});
    },
    async stop() {
      if (stopping) return stopping;
      stopped = true;
      const pending = task?.promise;
      task?.abort();
      stopping = (async () => {
        if (!pending) return;
        let timer;
        await Promise.race([
          Promise.resolve(pending).catch(() => {}),
          new Promise((resolve) => {
            timer = setTimeout(resolve, 8000);
          }),
        ]);
        clearTimeout(timer);
      })();
      return stopping;
    },
  };
}
module.exports = {
  parameters,
  eligible,
  validate,
  cleanup,
  results,
  runWorker,
  killTree,
  pickerService,
};
