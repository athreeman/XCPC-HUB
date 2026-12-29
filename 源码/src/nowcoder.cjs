const host = "https://ac.nowcoder.com/";
async function read(req, path, params) {
  const json = await req(host + path + "?" + new URLSearchParams(params));
  if (json?.code !== 0 || !json.data) throw Error("牛客接口异常：" + (json?.msg || "请稍后重试"));
  return json.data;
}
function time(v) {
  const t = +v > 0 ? +v * (+v < 1e11 ? 1000 : 1)
    : Date.parse(String(v).replace(" ", "T").replace(/^(\d{4}-\d\d-\d\dT[\d:.]+)$/, "$1+08:00"));
  if (!(new Date(t).getTime() > 0)) throw Error("牛客时间字段异常");
  return t;
}
async function list(req, params) {
  const status = !!params.id;
  const path = "acm-heavy/acm/contest/" + (status ? "status-list" : "profile/contest-joined-history");
  const items = new Map();
  let total, pages;
  for (let page = 1; ; page++) {
    const d = await read(req, path, {...params, page});
    const info = status ? d.basicInfo : d.pageInfo;
    const rows = status ? d.data : d.dataList;
    const count = status ? info?.statusCount : info?.totalCount;
    total ??= count;
    pages ??= info?.pageCount;
    if (!Array.isArray(rows) || !Number.isInteger(total) || !Number.isInteger(pages) ||
        info.pageCurrent !== page || count !== total || pages !== info.pageCount ||
        (status && String(info.contestId) !== params.id) || (!rows.length && count))
      throw Error("牛客分页信息异常，请稍后重试");
    for (const row of rows) {
      const id = +(status ? row.submissionId : row.contestId);
      if (!Number.isSafeInteger(id) || id <= 0 || items.has(id))
        throw Error("牛客记录缺失或重复，请重新同步");
      items.set(id,row);
    }
    if (page >= pages) break;
  }
  if (items.size !== total) throw Error("牛客分页存在缺口，请重新同步");
  return [...items.values()];
}
function matches(data, uid) {
  let previous;
  return data.filter(x => !x.endTime || time(x.endTime) <= Date.now())
    .sort((a,b) => time(a.startTime) - time(b.startTime))
    .map(x => {
      const team = !!x.teamId && String(x.teamId) !== uid;
      const start = time(x.startTime);
      const rating = !team && x.ratingStatus === "FINISHED" && Number.isFinite(x.rating)
        ? x.rating : null;
      const old = rating == null ? null : Number.isFinite(x.changeValue)
        ? rating - x.changeValue : previous;
      if (rating != null) previous = rating;
      return {
        id: String(x.contestId), name: (x.contestName || String(x.contestId)) + (team ? " · 团队" : ""),
        at: start, start, end: x.endTime ? time(x.endTime) : undefined, atSource: "contest-joined-history", kind: "Algorithm",
        rank: x.rank > 0 ? x.rank : null, passed: x.acceptedCount ?? null,
        taskCount: x.problemCount > 0 ? x.problemCount : null,
        rating, old, ratingUnavailable: rating == null,
      };
    }).reverse();
}
const verdicts = [
  [/答案正确|通过测试|^AC$|^Accepted$/i, "AC"],
  [/答案错误|格式错误|部分正确|^WA$/i, "WA"],
  [/超时|时间超限|运行时间过长|^TLE$/i, "TLE"],
  [/内存|空间超限|^MLE$/i, "MLE"],
  [/运行错误|运行时错误|非零返回|段错误|^RE$/i, "RE"],
  [/编译错误|编译失败|^CE$/i, "CE"],
];
function normalize(r, contest) {
  const raw = String(r.statusMessage || "").trim();
  if (!raw || /等待|运行中|评测中|排队|系统错误|未知错误|编译中|判题中/.test(raw)) return null;
  const problem = String(r.problemId);
  if (!/^[1-9]\d*$/.test(problem)) throw Error("牛客题号缺失");
  return {
    id: +r.submissionId, at: time(r.submitTime), contest, problem,
    name: r.problemName || (r.index ? contest + " " + r.index : problem),
    verdict: verdicts.find(([pattern]) => pattern.test(raw))?.[1] || "其他",
    raw, lang: r.languageName || r.language,
  };
}
async function scan(uid, req, previous, prior, mark, rule = null) {
  const profile = await read(req, "acm/contest/rating-basic", { uid });
  if (String(profile.uid) !== uid || !profile.nickname?.trim()) throw Error("牛客账号验证失败");
  mark("同步牛客比赛与评分");
  const contests = matches(await list(req, {
    uid, onlyJoinedFilter: true, onlyRatingFilter: false, contestEndFilter: true,
  }), uid);
  const cached = new Map(), rows = [], scanned = {};
  for (const row of prior) {
    if (!cached.has(row.contest)) cached.set(row.contest, []);
    cached.get(row.contest).push(row);
  }
  const now = Date.now(), day = 86400000;
  // The submission endpoint returns complete contests, not a user timeline.
  const refresh = rule && new Set(prior.slice(0, rule.count)
    .filter(r => r.at >= rule.since).map(r => r.contest));
  for (const [i,c] of contests.entries()) {
    const last = previous?.scanned?.[c.id];
    const keep = refresh ? !refresh.has(c.id) &&
      (cached.has(c.id) || c.start < rule.since) :
      (now - c.start > 30 * day || now - last < day / 4);
    if (last && keep) {
      scanned[c.id] = last;
      for (const row of cached.get(c.id) || []) rows.push(row);
      continue;
    }
    mark("牛客 " + (i+1) + "/" + contests.length + " · " + c.name + " · 已读 " + rows.length + " 条");
    const data = await list(req, {id:c.id, searchUserName:profile.nickname, pageSize:50});
    let pending = false;
    for (const r of data) {
      if (String(r.userId) !== uid || (r.contestId != null && String(r.contestId) !== c.id)) continue;
      const row = normalize(r, c.id);
      if (row) rows.push(row);
      else pending = true;
    }
    if (!pending) scanned[c.id] = now;
  }
  const currentRating = profile.hasRating && Number.isFinite(profile.rating) ? profile.rating : null;
  return { rows: rows.sort((a,b) => b.at-a.at || b.id-a.id), contests, scanned, currentRating };
}
module.exports = { scan };
