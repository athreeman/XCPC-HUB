const { test } = require("node:test"),
  a = require("node:assert/strict"),
  { coreService, compact, expand, range } = require("../src/core.cjs"),
  { summarize, day } = require("../src/api.cjs");
test("5001 与时区、范围", () => {
  const rows = Array.from({ length: 5001 }, (_, i) => ({
    id: 5001 - i,
    at: Date.UTC(2026, 0, 1, 0, 0, 5000 - i),
    problem: i === 5000 ? "A" : "B",
    verdict: i === 5000 ? "AC" : "WA",
  }));
  const snap = { ...compact(rows, 5000), ...summarize(rows) };
  a.equal(snap.total, 5001);
  a.equal(snap.solved, 1);
  a.equal(snap.recent.length, 5000);
  a.equal(snap.recent.at(-1).id, 2);
  a.deepEqual(summarize(expand(snap)), summarize(rows));
  a.doesNotThrow(() => range("2020-01-01", "2026-01-31"));
  a.throws(() => range("2026-02-01", "2026-01-31"));
  const [lo, hi] = range("2026-01-01", "2026-01-30");
  a.equal(day(lo - 1), "2025-12-31");
  a.equal(day(hi - 1), "2026-01-30");
});
test("换号、断网、取消、历史隔离", async () => {
  let fail = false,
    late;
  const db = new Map(),
    s = { config: {}, read: (k) => db.get(k), save: (k, v) => db.set(k, v) };
  const q = async (url) => {
    if (fail) throw Error("offline");
    const id = new URL(url).searchParams.get("handles");
    if (id === "slow") await new Promise((r) => (late = r));
    return id ? [{ handle: id }] : [];
  };
  const hub = coreService({
    s,
    emit: () => {},
    query: q,
    log: { add() {} },
  }).methods;
  await hub.sync("CF", "old");
  a.equal(hub.snapshot().CF.status, "已更新");
  const slow = hub.sync("CF", "slow");
  hub.cancel("CF");
  await hub.sync("CF", "next");
  late();
  await slow;
  fail = true;
  await hub.sync("CF", "failed");
  a.equal(hub.snapshot().CF.bound, "next");
  a.match(hub.snapshot().CF.status, /offline/);
  fail = false;
  await hub.history("CF", "2026-01-01", "2026-01-01");
  a.equal(hub.snapshot().CF.history, true);
  hub.unbind("CF");
  a.equal(hub.snapshot().CF.user, "next");
  a.equal(hub.snapshot().CF.bound, null);
});
test("同秒缺口人工保留、重启、复原及后续覆盖", async () => {
  const db = new Map(),
    s = { config: {}, read: (k) => db.get(k), save: (k, v) => db.set(k, v) };
  let count = 2;
  const query = async (url) => {
    if (url.includes("/history/")) return [];
    if (url.startsWith("https://atcoder.jp")) return "public";
    return Array.from({ length: count }, (_, i) => ({
      id: i + 1,
      user_id: "alpha",
      epoch_second: 0,
      contest_id: "abc",
      problem_id: "abc_a",
      result: "WA",
    }));
  };
  const open = () =>
    coreService({ s, emit() {}, query, log: { add() {} } }).methods;
  let m = open();
  await m.sync("AT", "alpha");
  const before = m.snapshot().AT.success;
  a.equal(m.snapshot().AT.total, 2);
  count = 500;
  await m.sync("AT", "alpha");
  a.ok(m.snapshot().AT.pending.canKeep);
  a.equal(m.snapshot().AT.total, 2);
  m.resolve("AT", "keep");
  m = open();
  a.equal(m.snapshot().AT.total, 500);
  a.equal(m.snapshot().AT.success, before);
  m.resolve("AT", "restore");
  a.equal(m.snapshot().AT.total, 2);
  count = 3;
  await m.sync("AT", "alpha");
  a.equal(m.snapshot().AT.total, 3);
  a.equal(m.snapshot().AT.status, "已更新");
  a.ok(!m.snapshot().AT.reason);
});
test("分页与聚合、待判、时区跨日", () => {
  const rows = Array.from({ length: 5000 }, (_, i) => ({
    id: 5000 - i,
    at: Date.now() - i,
    problem: i < 3 ? "A" : String(i),
    verdict: i === 0 ? "AC" : i === 3 ? "等待" : "WA",
  }));
  const s = {
    save() {},
    config: {},
    read: (k) =>
      k === "CF"
        ? { full: { ...compact(rows, 5000), ...summarize(rows), user: "test" } }
        : null,
  };
  const m = coreService({
    s,
    emit() {},
    query() {},
    log: { add() {} },
  }).methods;
  a.equal(m.records("ALL", false, "WA", 20, 1).total, 4998);
  a.equal(m.records("CF", true, "已通过", 20, 1).rows[0].count, 3);
  a.equal(m.records("CF", true, "未通过", 20, 1).total, 4996);
  a.throws(() => m.records("CF", false, "", 40, 1));
  const now = performance.now();
  for (let n = 0; n < 50; n++) m.records("ALL", false, "", 50, n + 1);
  console.log("5000 rows, 50 pages ms", performance.now() - now);
});
test("单边离线、重试成功、独立任务与旧版历史跨度设置兼容", async () => {
  const db = new Map(),
    s = {
      config: { span: 30 },
      read: (k) => db.get(k),
      save: (k, v) => db.set(k, v),
    };
  let cfDown = false,
    calls = 0;
  const query = async (url) => {
    calls++;
    const u = new URL(url);
    if (u.hostname === "codeforces.com" && cfDown) throw Error("offline");
    if (u.searchParams.has("handles")) return [{ handle: "beta" }];
    if (url.includes("user.status"))
      return [
        {
          id: 3,
          author: { members: [{ handle: "beta" }] },
          creationTimeSeconds: 30,
          problem: { contestId: 5, index: "B" },
          verdict: "OK",
        },
      ];
    return [];
  };
  const m = coreService({ s, emit() {}, query, log: { add() {} } }).methods;
  await m.sync("CF", "beta");
  const old = m.snapshot().CF.success;
  cfDown = true;
  await Promise.all([m.sync("AT", "alpha"), m.sync("CF", "beta")]);
  a.equal(m.snapshot().CF.success, old);
  a.equal(m.snapshot().AT.status, "已更新");
  const before = calls;
  a.throws(() => m.history("AT", "2026-01-31", "2026-01-01"));
  a.equal(calls, before);
  await m.history("AT", "2025-12-01", "2026-01-31");
  a.ok(calls > before);
  a.equal(m.snapshot().AT.history, true);
  a.match(m.snapshot().CF.status, /offline/);
  a.equal(m.snapshot().CF.solved, 1);
});
