const root = "https://kenkoooo.com/atcoder/resources/";
async function enrich(p, contests, rows, req, previous = []) {
  if (!contests.length) return;
  const cf = p === "CF";
  const prior = new Map(previous.map((c) => [c.id, c]));
  const key = (id) =>
    cf ? id : id.replace(/\.contest\.atcoder\.jp$/i, "").toLowerCase();
  const byId = new Map(contests.map((c) => [key(c.id), c]));
  const tasks = new Map();
  // Optional catalog requests must never discard a successful account sync.
  const read = async (url) => {
    try {
      return await req(url);
    } catch {
      return null;
    }
  };
  const calendar = await read(
    cf
      ? "https://codeforces.com/api/contest.list?gym=false"
      : root + "contests.json",
  );
  const list = await read(
    cf
      ? "https://codeforces.com/api/problemset.problems"
      : root + "contest-problem.json",
  );
  if (Array.isArray(calendar))
    for (const item of calendar) {
      if (item?.id == null) continue;
      const c = byId.get(key(item.id));
      if (!c) continue;
      const start =
        1000 * (cf ? item.startTimeSeconds : item.start_epoch_second);
      const duration =
        1000 * (cf ? item.durationSeconds : item.duration_second);
      if (start > 0 && duration > 0) {
        c.start = start;
        c.end = start + duration;
      }
      if (cf && item.name) c.name = item.name;
    }
  const problems = cf ? list?.problems : list;
  if (Array.isArray(problems))
    for (const r of problems) {
      const id = cf ? r?.contestId : r?.contest_id;
      const index = cf ? r?.index : r?.problem_id;
      if (id == null || !index) continue;
      const c = byId.get(key(id));
      if (!c) continue;
      if (!tasks.has(c)) tasks.set(c, new Set());
      tasks.get(c).add(index);
    }
  const solved = new Map();
  for (const c of contests) {
    const old = prior.get(c.id);
    c.start ||= old?.start;
    c.end ||= old?.end;
    c.taskCount = tasks.get(c)?.size ?? old?.taskCount;
    if (cf || (c.start && c.end)) solved.set(c, new Set());
  }
  for (const r of rows) {
    if (r.verdict !== "AC") continue;
    const [id, index] = String(r.link || r.problem).split("/");
    const c = byId.get(cf ? r.contest : key(id));
    if (!solved.has(c)) continue;
    if (!cf && (r.at < c.start || r.at >= c.end)) continue;
    const problem = cf ? index : r.problem;
    if (problem) solved.get(c).add(problem);
  }
  for (const [c, set] of solved) {
    c.passed = set.size;
    if (
      c.passed > c.taskCount ||
      (tasks.has(c) && [...set].some((x) => !tasks.get(c).has(x)))
    )
      delete c.taskCount;
  }
}
module.exports = { enrich };
