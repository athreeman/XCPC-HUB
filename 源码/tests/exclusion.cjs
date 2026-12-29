const { test } = require("node:test");
const assert = require("node:assert/strict");
const { store } = require("../src/store.cjs"),
  { pickerService } = require("../src/picker.cjs");
const fs = require("fs"),
  path = require("path");
test("5001 条最早 AC、并集删除后复用与主账号隔离", async () => {
  const dir = fs.mkdtempSync(
    path.join(require("node:os").tmpdir(), "排除 验证 "),
  );
  const ps = store(dir);
  try {
    const problems = [..."ABCD"].map((index) => ({
      index,
      contestId: 31,
      rating: 1300,
      type: "PROGRAMMING",
      name: index,
      tags: [],
    }));
    const calls = [];
    const query = async (url) => {
      const obj = new URL(url),
        args = obj.searchParams,
        handle = args.get("handles") || args.get("handle");
      if (obj.pathname.includes("user.info")) return [{ handle }];
      if (obj.pathname.includes("problemset.problems"))
        return { problems: [...problems, problems[0]] };
      if (obj.pathname.includes("contest.list"))
        return [
          { id: 31, startTimeSeconds: Math.floor(Date.now() / 1000) - 3600 },
        ];
      const from = Number(args.get("from")),
        size = handle === "alpha" ? 5001 : 2;
      calls.push([handle, from]);
      return Array.from(
        { length: Math.min(+args.get("count"), Math.max(0, size - from + 1)) },
        (_, i) => {
          const id = size - from - i + 1;
          return {
            id,
            author: { members: [{ handle }] },
            creationTimeSeconds: id,
            problem: problems[id === 1 ? 0 : 1],
            verdict: id <= 2 ? "OK" : "WRONG_ANSWER",
          };
        },
      );
    };
    const api = pickerService({
      ps,
      plugin: dir,
      base: path.resolve("runtime"),
      emit() {},
      log: { add() {} },
      query,
    }).methods;
    await api.draw("probe");
    await api.member("", "alpha");
    assert.equal(ps.read("users").alpha.index.length, 5001);
    assert.deepEqual(ps.read("users").alpha.solved.sort(), ["31/A", "31/B"]);
    await api.member("", "beta");
    await api.draw("tags");
    api.parameters({
      min: "1300",
      max: "1300",
      count: "10",
      tags: [],
      years: "1",
    });
    const draw = async () => {
      await api.draw("draw");
      return api
        .picker()
        .batch.items.map((x) => x.index)
        .sort();
    };
    assert.deepEqual(await draw(), ["C", "D"]);
    api.member("alpha", null);
    assert.deepEqual(await draw(), ["C", "D"]);
    calls.length = 0;
    await api.member("", "Alpha");
    assert.ok(calls.every(([, page]) => page === 1));
    assert.deepEqual(await draw(), ["C", "D"]);
  } finally {
    ps.close();
    fs.rmSync(dir, { recursive: true });
  }
});
