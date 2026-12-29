const { test } = require("node:test"),
  a = require("node:assert/strict"),
  fs = require("fs"),
  path = require("path"),
  { store } = require("../src/store.cjs"),
  {
    parameters,
    results,
    cleanup,
    pickerService,
  } = require("../src/picker.cjs");
const data = require("../fixtures/picker.json");
const input = {
  min: "1800",
  max: "1800",
  years: "custom",
  start: "2024-02-29",
  end: "2024-02-29",
  count: "1",
  tags: [],
};
test("数量、评分、标签及日期边界", () => {
  for (const count of ["0", "11", "1.1", "1e0", " 1", "-1", ""])
    a.throws(() => parameters({ ...input, count }, []));
  for (const change of [
    { min: "1801" },
    { end: "2030-01-01" },
    { tags: ["x"] },
    { start: "2023-02-29" },
    { tags: ["dp"] },
  ])
    a.throws(() =>
      parameters({ ...input, ...change }, ["dp"], new Date(2026, 11, 27)),
    );
  const one = parameters(input, []),
    ten = parameters({ ...input, count: "10" }, []);
  a.equal(ten.count, 10);
  a.equal(one.count, 1);
  a.equal(one.upper - one.lower, 86400);
  a.equal(one.min, one.max);
  a.equal(
    new Date(
      parameters({ ...input, years: "1" }, [], new Date(2024, 1, 29)).lower *
        1000,
    ).getDate(),
    28,
  );
});
function temp(fn) {
  const dir = fs.mkdtempSync(path.join(require("os").tmpdir(), "抽题 ")),
    ps = store(dir);
  return Promise.resolve()
    .then(() => fn(ps, dir))
    .finally(() => {
      ps.close();
      fs.rmSync(dir, { recursive: true });
    });
}
test("批次、消息回放、事务故障、清空和撤销", () =>
  temp((ps, dir) => {
    const res = results(ps),
      signal = new AbortController().signal;
    const list = data.problems
      .filter((x) => x.contestId === 90001 && x.rating && x.index <= "E")
      .slice(0, 5);
    const job = {
      handles: [],
      solved: {},
      starts: { 90001: 1 },
      lower: 1,
      upper: 2,
      min: 0,
      max: 3000,
      tags: [],
      problems: list,
      count: 5,
      task_id: "first",
    };
    const msg = {
      type: "result",
      v: 1,
      task_id: "first",
      status: "ok",
      available: 5,
      actual_count: 5,
      requested_count: 5,
      problems: list,
    };
    res.commit(job, msg, signal);
    const read = () => ps.read("batch");
    a.equal(read().items.length, 5);
    const key = "90001/C";
    res.remove("first", key);
    a.equal(read().items.length, 4);
    res.undo("first", key);
    a.deepEqual(read().items, list);
    const original = read();
    ps.db.exec(
      "CREATE TEMP TRIGGER fail AFTER INSERT ON snapshots BEGIN SELECT RAISE(ABORT,'fault'); END",
    );
    a.throws(
      () =>
        res.commit(
          { ...job, final: false },
          { ...msg, problems: list.slice().reverse() },
          signal,
        ),
      /fault/,
    );
    ps.db.exec("DROP TRIGGER fail");
    a.deepEqual(read(), original);
    const messages = fs
      .readFileSync("fixtures/dialog.jsonl", "utf8")
      .trim()
      .split(/\r?\n/)
      .map((l) => JSON.parse(l).message);
    const controller = new AbortController();
    let prior;
    for (const m of messages) {
      if (m.type === "cancel") controller.abort();
      if (m.type !== "result") continue;
      const current = {
        ...job,
        final: false,
        ...messages.find((j) => j.type === "draw" && j.task_id === m.task_id),
        solved: data.solved,
      };
      if (controller.signal.aborted) {
        a.throws(() =>
          res.commit(current, { ...m, available: 1 }, controller.signal),
        );
        a.deepEqual(read(), prior);
      } else {
        res.commit(current, { ...m, available: 2 }, controller.signal);
        prior = read();
        a.deepEqual(
          prior.items.map((x) => x.index),
          ["D", "C"],
        );
      }
    }
    a.throws(() => res.commit(job, msg, signal));
    a.throws(
      () =>
        res.commit(
          { ...job, final: false },
          { ...msg, actual_count: 0, status: "empty", available: 0, problems: [] },
          signal,
        ),
      /批次结构错误/,
    );
    a.deepEqual(read(), prior);
    // An empty reply is legal only when the independently frozen pool is empty.
    res.commit(
      { ...job, final: false, task_id: "genuinely-empty", min: 9000, max: 9999 },
      { ...msg, task_id: "genuinely-empty", actual_count: 0, status: "empty", available: 0, problems: [] },
      signal,
    );
    a.deepEqual(read(), prior);
    a.throws(() => res.undo("first", key));
    ps.set({ params: input });
    res.clear(prior.id);
    a.equal(read(), null);
    a.deepEqual(ps.config.params, input);
  }));
test("名单删除、满月清理、一个用户失败保留原结果", () =>
  temp(async (ps, plugin) => {
    const day = 86400000;
    a.ok(cleanup({ a: { deleted: 1 } }, 29 * day + 1).a);
    a.deepEqual(cleanup({ a: { deleted: 1 } }, 30 * day + 1), {});
    let calls = 0;
    const query = async (url) => {
      const u = new URL(url),
        name = u.searchParams.get("handles") || u.searchParams.get("handle");
      if (name === "broken" && calls) throw Error("断线");
      if (url.includes("user.info")) return [{ handle: name }];
      return [];
    };
    const m = pickerService({
      ps,
      plugin,
      base: path.resolve("runtime"),
      emit() {},
      log: { add() {} },
      query,
    }).methods;
    await m.draw("probe");
    await m.member("", "alice");
    await m.member("", "broken");
    await a.rejects(async () => m.member("", "ALICE"));
    m.member("alice", null);
    a.equal(m.picker().users.length, 1);
    await m.member("", "Alice");
    a.deepEqual(
      m.picker().users.map((u) => u.name),
      ["broken", "Alice"],
    );
    ps.save("batch", { id: "old" });
    m.parameters(input);
    calls = 1;
    await a.rejects(m.draw("draw"), /broken/);
    a.equal(m.picker().batch.id, "old");
  }));
