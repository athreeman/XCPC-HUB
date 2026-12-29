const { test } = require("node:test"),
  a = require("node:assert/strict"),
  { normalize, summarize, pages, scheduler, day } = require("../src/api.cjs");
test("去重、原值、重判与日期", () => {
  const f = require("../fixtures/stats.json"),
    map = new Map();
  for (const x of f.rows) map.set(x.id, { ...x, at: Date.parse(x.at) });
  for (const step of [{ expected: f.expected }, ...f.updates]) {
    if (step.upsert)
      map.set(step.upsert.id, {
        ...step.upsert,
        at: Date.parse(step.upsert.at),
      });
    const r = summarize(map.values());
    a.deepEqual([r.total, r.attempted, r.solved], [4, 2, step.expected.solved]);
    a.equal(
      r.topics.find((t) => t.problem.endsWith("A")).first?.toString() ?? null,
      step.expected.first_solve_day_A
        ? String(
            Date.parse(
              step.expected.first_solve_day_A +
                (step.expected.first_solve_day_A.endsWith("26")
                  ? "T13:00Z"
                  : "T01:00Z"),
            ),
          )
        : null,
    );
  }
  a.equal(
    normalize("AT", {
      id: 3,
      problem_id: "a",
      contest_id: "aa",
      result: "AC",
      epoch_second: 42,
    }).at,
    42000,
  );
});
const raw = (i) => ({
  id: i,
  creationTimeSeconds: i,
  author: { members: [{ handle: "u" }] },
  problem: { index: "A", contestId: 1 },
  verdict: "OK",
});
test("CF 交叠校验与增量", async () => {
  const list = Array.from({ length: 1100 }, (_, i) => raw(1200 - i));
  const req = async (url) =>
    list.slice(+new URL(url).searchParams.get("from") - 1).slice(0, 1000);
  const all = await pages("CF", "u", req);
  a.equal(all.rows.length, 1100);
  list.unshift(raw(1300));
  a.deepEqual(
    await pages("CF", "u", req, all.rows),
    await pages("CF", "u", req),
  );
});
test("AT 同秒交集和停滞", async () => {
  const rows = Array.from({ length: 502 }, (_, i) => ({
    id: i,
    epoch_second: Math.floor(i / 2),
    user_id: "u",
    problem_id: "aa",
    contest_id: "a",
  }));
  const req = async (url) =>
    rows
      .filter(
        (x) => x.epoch_second >= +new URL(url).searchParams.get("from_second"),
      )
      .slice(0, 500);
  a.equal((await pages("AT", "u", req)).rows.length, 502);
  rows.forEach((x) => (x.epoch_second = 0));
  a.match((await pages("AT", "u", req)).reason, /同秒/);
});
test("共享队列、取消、重试", async () => {
  let now = 0,
    times = [];
  const ask = scheduler(
    async () => {
      times.push(now);
      return new Response(
        times.length === 1
          ? '{"status":"FAILED","comment":"Call limit exceeded"}'
          : '{"status":"OK","result":[]}',
      );
    },
    () => now,
    async (n) => {
      now += n;
    },
  );
  const go = () =>
    ask("https://codeforces.com/api/user.status", new AbortController().signal);
  await Promise.all([go(), go()]);
  a.deepEqual(times, [0, 2050, 4100]);
  await a.rejects(
    ask("https://codeforces.com/api/user.info", AbortSignal.abort()),
  );
  a.equal(times.length, 3);
});
test("重判与增量一致、账号异常、首尾缺口、反复分页及锚点消失", async () => {
  const list = Array.from({ length: 1200 }, (_, i) => raw(1200 - i));
  const request = async (url) =>
    list.slice(+new URL(url).searchParams.get("from") - 1).slice(0, 1000);
  const before = await pages("CF", "u", request);
  list[2].verdict = "WRONG_ANSWER";
  list.splice(99, 1);
  list.unshift(raw(1300));
  const latest = await pages("CF", "u", request, before.rows);
  a.equal(latest.rows.find((r) => r.id === 1198).verdict, "WA");
  a.deepEqual(latest, await pages("CF", "u", request));
  await a.rejects(pages("CF", "mismatch", request));
  const broken = await pages("CF", "u", async (url) =>
    +new URL(url).searchParams.get("from") === 1
      ? list.slice(0, 1000)
      : list.slice(1001),
  );
  a.ok(broken.reason);
  const current = await pages("CF", "u", async () => list.slice(0, 1000));
  a.ok(current.reason);
});
test("同一题累计与时间段的结果相互隔离", () => {
  const now = new Date(2026, 11, 27, 1).getTime(),
    sample = [
      { id: 3, problem: "a", verdict: "WA", at: now + 1 },
      { id: 2, problem: "a", verdict: "WA", at: now },
      { id: 1, problem: "a", verdict: "AC", at: now - 86400000 },
    ];
  const whole = summarize(sample),
    today = summarize(sample.slice(0, 2));
  a.equal(whole.total, 3);
  a.equal(whole.solved, 1);
  a.equal(today.total, 2);
  a.equal(today.solved, 0);
  a.equal(whole.daily[day(now)].newAC, 0);
});

test("AT bounded refresh applies the earlier count or time boundary", async () => {
  const history = Array.from({length:1200}, (_,i) => ({
    id:i+1, problem_id:"a", contest_id:"aa", result:"AC", user_id:"u", epoch_second:i+1,
  }));
  const prior = history.map(r => normalize("AT",r)).reverse();
  for (const [since, expected] of [[0,201],[1111000,1111],[2000000,1200]]) {
    const calls = [];
    const result = await pages("AT","u",async url => {
      const start = Number(new URL(url).searchParams.get("from_second"));
      calls.push(start);
      return history.filter(r => r.epoch_second >= start).slice(0,500);
    },prior,()=>{}, {since,count:1000});
    a.equal(calls[0],expected);
    a.equal(result.rows.length,1200);
    a.equal(result.reason,"");
  }
});

test("CF bounded refresh keeps earlier history and all new submissions", async () => {
  const data = Array.from({length:3000},(_,i) => raw(3000-i));
  const prior = data.slice(1500).map(r => normalize("CF",r));
  const result = await pages("CF","u",async url => {
    const start = Number(new URL(url).searchParams.get("from"))-1;
    return data.slice(start,start+Number(new URL(url).searchParams.get("count")));
  },prior,()=>{}, {since:0,count:1000});
  a.equal(result.reason,"");
  a.equal(result.rows.length,3000);
  a.equal(result.rows[0].id,3000);
  a.equal(result.rows.at(-1).id,1);
});
