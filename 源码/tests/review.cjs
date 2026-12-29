const { test } = require("node:test"),
  a = require("node:assert/strict"),
  { normalize, summarize, pages, matches } = require("../src/api.cjs"),
  { migrateSnapshot, SNAPSHOT_VERSION } = require("../src/core.cjs");

const atRow = (id, at, result = "AC", contest = "c") => ({
  id,
  epoch_second: at,
  user_id: "alpha",
  contest_id: contest,
  problem_id: "same",
  result,
});
function atlas(n) {
  const rows = Array.from({ length: n }, (_, i) => atRow(i + 1, i + 1));
  const ask = async (url) => {
    const from = +new URL(url).searchParams.get("from_second");
    return rows.filter((x) => x.epoch_second >= from).slice(0, 500);
  };
  return { rows, ask };
}

test("复验 P1-10/P2-06：AT 重判增量与全量逐项等价，窗口和请求数有界", async () => {
  for (const n of [1, 2, 499, 500, 501, 1000, 2000]) {
    const { rows, ask } = atlas(n);
    const first = await pages("AT", "alpha", ask);
    a.equal(first.rows.length, n, "initial " + n);
    a.equal(first.reason, "");
    // Change both the oldest record the incremental window can reach and the
    // newest record. Every changed verdict must be compared, not only counts.
    for (const i of new Set(n > 500 ? [n - 500, n - 499, n - 1] : [0, 1, n - 1]))
      if (i < 0 || i >= rows.length) continue;
      else
      rows[i].result = i % 2 ? "WA" : "WJ";
    const seen = [];
    const counted = async (url) => {
      seen.push(+new URL(url).searchParams.get("from_second"));
      return ask(url);
    };
    const inc = await pages("AT", "alpha", counted, first.rows);
    a.equal(inc.reason, "", "incremental " + n);
    const fresh = await pages("AT", "alpha", ask);
    a.deepEqual(inc.rows, fresh.rows, "rows " + n);
    a.deepEqual(summarize(inc.rows), summarize(fresh.rows), "stats " + n);
    a.ok(seen[0] >= Math.max(1, n - 499), "window starts too early: " + n + " " + seen[0]);
    a.ok(seen.length <= 3, "request budget " + n + " " + seen.length);
  }
  // Both submissions in the two-row counterexample are now WA, so the old
  // cache's AC must no longer count as solved.
  const two = atlas(2);
  const before = await pages("AT", "alpha", two.ask);
  two.rows.forEach((r) => (r.result = "WA"));
  const after = await pages("AT", "alpha", two.ask, before.rows);
  a.equal(summarize(before.rows).solved, 1);
  a.equal(summarize(after.rows).solved, 0);
  a.deepEqual(after.rows.map((r) => r.verdict), ["WA", "WA"]);
});

test("复验 P1-12：AT 页边界故障不得伪装成完整同步", async () => {
  a.equal((await pages("AT", "alpha", async () => [])).rows.length, 0);
  const base = (limit = 500) =>
    Array.from({ length: limit }, (_, i) => atRow(i + 1, i + 1));
  // Full page followed by an empty boundary page: retried, then reported.
  let calls = 0;
  const emptyAfter = await pages("AT", "alpha", async (url) => {
    calls++;
    return +new URL(url).searchParams.get("from_second") <= 1 ? base() : [];
  });
  a.equal(calls, 4);
  a.match(emptyAfter.reason, /后续页为空/);
  // A short non-overlapping page also cannot prove continuity.
  const noOverlap = await pages("AT", "alpha", async (url) =>
    +new URL(url).searchParams.get("from_second") <= 1
      ? base()
      : [atRow(601, 600)],
  );
  a.match(noOverlap.reason, /边界无交集/);
  // One shared boundary ID is enough; the new record is absorbed and stops.
  const overlap = await pages("AT", "alpha", async (url) =>
    +new URL(url).searchParams.get("from_second") <= 1
      ? base()
      : [atRow(500, 500), atRow(501, 501)],
  );
  a.equal(overlap.reason, "");
  a.equal(overlap.rows.length, 501);
  // Transient empty page recovers within the bounded retry budget.
  let afterFirst = 0;
  const recovered = await pages("AT", "alpha", async (url) => {
    if (+new URL(url).searchParams.get("from_second") <= 1) return base();
    return ++afterFirst === 1 ? [] : [atRow(500, 500)];
  });
  a.equal(recovered.reason, "");
  a.equal(afterFirst, 2);
  // Same-second full page, repeated page, and caller cancellation.
  const stuck = await pages("AT", "alpha", async () =>
    Array.from({ length: 500 }, (_, i) => atRow(i + 1, 0)),
  );
  a.match(stuck.reason, /同秒满页/);
  const same = await pages("AT", "alpha", async () =>
    Array.from({ length: 500 }, (_, i) => atRow(i + 1, 500)),
  );
  a.match(same.reason, /重复页/);
  const abort = new Error("cancelled");
  abort.name = "AbortError";
  await a.rejects(pages("AT", "alpha", async () => { throw abort; }), /cancelled/);
});

test("复验 P1-01：AT 稳定题目身份、旧快照重算与损坏保护", () => {
  const same = [
    normalize("AT", atRow(1, 10, "AC", "c")),
    normalize("AT", atRow(2, 20, "AC", "d")),
  ];
  a.deepEqual(same.map((r) => [r.problem, r.link, r.contestId]), [
    ["same", "c/same", "c"],
    ["same", "d/same", "d"],
  ]);
  const stats = summarize(same);
  a.deepEqual([stats.total, stats.attempted, stats.solved], [2, 1, 1]);
  a.equal(stats.topics[0].count, 2);
  const legacy = {
    schema: 1,
    recent: [],
    limit: 5000,
    index: [[1, 10000, "c/same", "AC", null, null]],
    topics: [{ problem: "c/same", name: "Same", rating: 900 }],
  };
  const migrated = migrateSnapshot("AT", legacy);
  a.equal(migrated.changed, true);
  a.equal(migrated.snap.schema, SNAPSHOT_VERSION);
  a.equal(migrated.snap.index[0][2], "same");
  a.equal(migrated.snap.index[0][5], "c/same");
  a.deepEqual([migrated.snap.total, migrated.snap.attempted, migrated.snap.solved], [1, 1, 1]);
  a.equal(migrated.snap.recent[0].problemId, "same");
  a.equal(migrated.snap.migrationWarning, "");
  const twice = migrateSnapshot("AT", migrated.snap);
  a.equal(twice.changed, false);
  const corrupt = migrateSnapshot("AT", { ...legacy, index: [[1, 10000, "unrecoverable", "AC", null, null]] });
  a.match(corrupt.snap.migrationWarning, /全量重建/);
  a.equal(corrupt.snap.index[0][2], "unrecoverable");
});

test("复验 P2-14：比赛字段校验与最早提交回退顺序无关", async () => {
  const bad = {};
  await a.rejects(matches("AT", "alpha", async () => [bad]));
  const rated = [{
    contestId: 9, contestName: "Rated", ratingUpdateTimeSeconds: 10,
    rank: 1, oldRating: null, newRating: null,
  }];
  const rows = [
    { contest: 77, at: 2000 },
    { contest: 77, at: 1000 },
    { contest: 77, at: 1500 },
  ];
  const got = await matches("CF", "alpha", async () => rated, rows);
  a.equal(got.find((x) => x.id === 77).at, 1000);
  a.equal(got.find((x) => x.id === 77).atSource, "submission");
  a.equal(got.find((x) => x.id === 9).ratingUnavailable, true);
  const reversed = await matches("CF", "alpha", async () => rated, [...rows].reverse());
  a.deepEqual(reversed, got);
});
