const sleep = require("timers/promises").setTimeout;
function scheduler(send, clock = Date.now, wait = sleep) {
  const queues = new Map();
  return function query(url, signal) {
    const host = new URL(url).hostname;
    const q = queues.get(host) || { tail: Promise.resolve(), next: 0 };
    queues.set(host, q);
    const result = q.tail.then(async () => {
      for (let i = 0; i <= 2; i++) {
        signal.throwIfAborted();
        if (clock() < q.next) await wait(q.next - clock(), null, { signal });
        signal.throwIfAborted();
        q.next = clock() + (["codeforces.com", "ac.nowcoder.com"].includes(host) ? 2050 : 1100);
        try {
          const response = await send(url, {
            signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
          });
          if (response.status === 404) throw Error("账号或资源不存在");
          if (response.status === 429 || response.status >= 500) {
            const retry = response.headers.get("retry-after");
            q.next = Math.max(
              q.next,
              clock() +
                (Number(retry) * 1000 ||
                  Date.parse(retry) - clock() ||
                  3000 * (i + 1)),
            );
            throw Error("服务暂不可用 " + response.status);
          }
          if (!response.ok) throw Error("访问受限 " + response.status);
          const body = await response.text();
          if (/^\s*</.test(body)) {
            if (require("./contest-feed.cjs").htmlPages.has(url)) return body;
            if (
              url.startsWith("https://atcoder.jp/users/") &&
              !url.includes("/history/")
            ) {
              if (!body.includes("user-nav-tabs") && !body.includes("/history"))
                throw Error("账号页结构异常");
              return body;
            }
            throw Error("返回 HTML，可能需验证");
          }
          const json = JSON.parse(body);
          if (host !== "codeforces.com") return json;
          if (json.status === "OK" && json.result != null) return json.result;
          if (/limit exceeded/i.test(json.comment)) throw Error("请求限流");
          throw Error(
            /not found/i.test(json.comment) ? "账号不存在" : "接口拒绝请求",
          );
        } catch (e) {
          if (
            i === 2 ||
            !/fetch|network|timeout|timed out|限流|暂不可用|net::/i.test(
              e.message,
            )
          )
            throw e;
        }
      }
    });
    q.tail = result.catch(() => {});
    return result;
  };
}
const cf = (method, args = {}) =>
  "https://codeforces.com/api/" + method + "?" + new URLSearchParams(args);
function normalize(p, r) {
  if (!r || typeof r !== "object") throw Error("提交字段缺失");
  const isCF = p === "CF";
  const time = isCF ? r.creationTimeSeconds : r.epoch_second;
  let problem, link, contestId, problemId;
  if (isCF) {
    const id = r.problem?.contestId,
      index = r.problem?.index;
    if (!Number.isSafeInteger(id) || id <= 0 || typeof index !== "string" || !index)
      throw Error("提交字段缺失");
    problemId = index;
    contestId = id;
    problem = link = id + "/" + index;
  } else {
    if (
      typeof r.contest_id !== "string" ||
      !r.contest_id ||
      typeof r.problem_id !== "string" ||
      !r.problem_id
    )
      throw Error("提交字段缺失");
    // An AtCoder problem is identified by problem_id, not by the contest it
    // happened to be submitted in. Keep the original path separately for links.
    problemId = r.problem_id;
    contestId = r.contest_id;
    problem = problemId;
    link = contestId + "/" + problemId;
  }
  if (!Number.isSafeInteger(r.id) || !Number.isInteger(time) || time < 0)
    throw Error("提交字段缺失");
  const raw = (isCF ? r.verdict : r.result) ?? "PENDING";
  const verdict =
    {
      OK: "AC",
      WRONG_ANSWER: "WA",
      TIME_LIMIT_EXCEEDED: "TLE",
      MEMORY_LIMIT_EXCEEDED: "MLE",
      RUNTIME_ERROR: "RE",
      COMPILATION_ERROR: "CE",
      TESTING: "等待",
      PENDING: "等待",
      WJ: "等待",
      WR: "等待",
    }[raw] ||
    (["AC", "WA", "TLE", "MLE", "RE", "CE"].includes(raw) ? raw : "其他");
  return {
    id: r.id,
    at: time * 1000,
    problem,
    link,
    contestId,
    problemId,
    verdict,
    raw,
    name: r.problem?.name || r.problem_id,
    rating: r.problem?.rating,
    tags: r.problem?.tags,
    lang: r.programmingLanguage || r.language,
    ms: isCF ? r.timeConsumedMillis : r.execution_time,
    kb: Number.isFinite(isCF ? r.memoryConsumedBytes : r.memory) ? (isCF ? r.memoryConsumedBytes : r.memory) / 1024 : undefined,
    contest: r.author?.participantType === "CONTESTANT" ? r.contestId : null,
  };
}
function day(at) {
  return new Date(at).toLocaleDateString("sv-SE");
}
function summarize(rows) {
  const topics = new Map(),
    daily = {};
  let total = 0,
    solved = 0;
  for (const r of rows) {
    total++;
    const d = day(r.at);
    const counts = (daily[d] ??= { count: 0, newAC: 0 });
    counts.count++;
    let t = topics.get(r.problem);
    if (!t) {
      t = {
        name: r.name,
        problem: r.problem,
        link: r.link || r.problem,
        rating: r.rating,
        tags: r.tags,
        count: 0,
        ac: 0,
        last: 0,
        first: null,
      };
      topics.set(r.problem, t);
    }
    t.count++;
    t.last = Math.max(t.last, r.at);
    if (r.verdict === "AC") {
      t.ac++;
      t.first = Math.min(t.first ?? Infinity, r.at);
    }
    if (r.verdict === "等待") t.pending = true;
  }
  for (const t of topics.values()) {
    if (t.ac) {
      solved++;
      daily[day(t.first)].newAC++;
    }
    t.verdict = t.ac ? "已通过" : t.pending ? "等待" : "未通过";
  }
  return {
    total,
    solved,
    attempted: topics.size,
    daily,
    topics: [...topics.values()].sort(
      (a, b) => b.last - a.last || a.problem.localeCompare(b.problem),
    ),
  };
}
async function pages(p, user, request, previous = [], progress = () => {}, rule = null) {
  const rows = new Map(),
    isCF = p === "CF",
    limit = isCF ? 1000 : 500;
  // Recheck cached submissions up to either bound. Always overlap at least
  // one known ID so long offline periods cannot leave a gap in new records.
  let overlap = Math.min(isCF ? 100 : limit, previous.length);
  if (rule && previous.length) {
    overlap = 1;
    while (overlap < previous.length && overlap < rule.count &&
      previous[overlap].at >= rule.since) overlap++;
  }
  const anchor = previous[overlap - 1];
  let cursor = isCF ? 1 : anchor ? Math.floor(anchor.at / 1000) : 0,
    first,
    reason = "";
  function absorb(list) {
    if (!Array.isArray(list)) throw Error("分页结构异常");
    for (const item of list) {
      if (
        isCF
          ? !item.author?.members?.some(
              (m) => m.handle.toLowerCase() === user.toLowerCase(),
            )
          : item.user_id?.toLowerCase() !== user.toLowerCase()
      )
        throw Error("账号不匹配");
      const row = normalize(p, item);
      rows.set(row.id, row);
    }
  }
  const page = (n, count = limit) =>
    request(
      isCF
        ? cf("user.status", { handle: user, from: n, count })
        : "https://kenkoooo.com/atcoder/atcoder-api/v3/user/submissions?" +
            new URLSearchParams({ user, from_second: n }),
    );
  const finishAT = () => {
    if (previous.length && !reason) {
      if (
        !rows.has(anchor.id) ||
        previous.some((r) => r.verdict === "等待" && !rows.has(r.id))
      )
        return pages(p, user, request, [], progress);
      for (const row of previous) if (!rows.has(row.id)) rows.set(row.id, row);
    }
    return {
      rows: [...rows.values()].sort((a, b) => b.at - a.at || b.id - a.id),
      reason,
    };
  };
  if (!isCF) {
    // AtCoder's cursor is an inclusive second, not an exclusive ID. A full
    // page is only conclusive after the following page proves that it shares
    // the previous boundary. Retry that read a bounded number of times.
    let boundary = null,
      pagesRead = 0;
    while (true) {
      let list = await page(cursor);
      if (!Array.isArray(list)) throw Error("分页结构异常");
      if (boundary) {
        let retries = 0;
        while (!list.some((x) => boundary.has(x?.id))) {
          if (retries >= 2) {
            reason =
              list.length === 0
                ? "页间缺口：后续页为空"
                : "页间缺口：边界无交集";
            break;
          }
          retries++;
          list = await page(cursor);
          if (!Array.isArray(list)) throw Error("分页结构异常");
        }
        if (reason) break;
      } else if (previous.length && list.length === 0) {
        // Unlike a fresh account's legitimate empty first page, an incremental
        // read must return the existing boundary before we may trust it.
        let retries = 0;
        while (list.length === 0 && retries < 2) {
          retries++;
          list = await page(cursor);
          if (!Array.isArray(list)) throw Error("分页结构异常");
        }
        if (list.length === 0) {
          reason = "页间缺口：未返回增量边界";
          break;
        }
      }
      if (
        list.some(
          (x, i) =>
            x.epoch_second < cursor ||
            (i && x.epoch_second < list[i - 1].epoch_second),
        )
      ) {
        reason = "时间顺序异常";
        break;
      }
      const before = rows.size;
      absorb(list);
      progress(rows.size);
      if (list.length < limit) break;
      if (rows.size === before) {
        reason = "重复页";
        break;
      }
      const next = list.at(-1).epoch_second;
      if (next <= cursor) {
        reason = "同秒满页，无法继续";
        break;
      }
      boundary = new Set(
        list.filter((x) => x.epoch_second === next).map((x) => x.id),
      );
      cursor = next;
      if (++pagesRead > 10000) {
        reason = "分页次数超限";
        break;
      }
    }
    return finishAT();
  }
  // Size CF reads to the cached overlap. Full scans keep the normal page size.
  const bounded = !!(rule && anchor);
  let lastId, matched = 0;
  let count = bounded ? Math.min(limit, Math.max(32, overlap)) : limit;
  while (true) {
    const list = await page(cursor, count),
      before = rows.size;
    absorb(list);
    progress(rows.size);
    if (isCF) {
      if (!first) first = list;
      if (lastId && !list.some((x) => x.id === lastId)) {
        reason = "页间缺口";
        break;
      }
      if (anchor && rows.has(anchor.id)) {
        if (
          previous
            .slice(0, overlap)
            .some((r) => !rows.has(r.id))
        )
          return pages(p, user, request, [], progress);
        break;
      }
      if (list.length < count) break;
      if (rows.size === before) {
        reason = "重复页";
        break;
      }
      lastId = list.at(-1).id;
      cursor += list.length - 1;
      if (bounded) {
        while (matched < overlap && rows.has(previous[matched].id)) matched++;
        // Keep one shared ID across pages. Catch up long gaps in large pages.
        count = matched ? Math.min(limit, overlap - matched + 1) : limit;
      }
    }
  }
  if (isCF && !reason) {
    const head = await page(1, bounded ? 32 : limit);
    absorb(head);
    if (first.length && !head.some((x) => x.id === first[0].id))
      reason = "首页已变动";
  }
  if (previous.length && !reason) {
    if (
      !rows.has(anchor.id) ||
      previous.some((r) => r.verdict === "等待" && !rows.has(r.id))
    )
      return pages(p, user, request, [], progress);
    for (const row of previous) if (!rows.has(row.id)) rows.set(row.id, row);
  }
  return {
    rows: [...rows.values()].sort((a, b) => b.at - a.at || b.id - a.id),
    reason,
  };
}
const valid = (p, id) =>
  typeof id === "string" &&
  (p === "NC" ? /^[1-9][0-9]{0,15}$/ : p === "CF" ? /^[\w.-]{1,24}$/ : /^\w{1,32}$/).test(id);
async function verify(p, id, req) {
  if (!valid(p, id)) throw Error("公开 ID 格式错误");
  if (p === "NC") return id;
  if (p === "AT") {
    await req("https://atcoder.jp/users/" + id);
    return id;
  }
  const [info] = await req(cf("user.info", { handles: id }));
  if (info?.handle?.toLowerCase() !== id.toLowerCase())
    throw Error("账号验证失败");
  return info.handle;
}
async function matches(p, user, req, rows) {
  if (p === "CF") {
    const rated = await req(cf("user.rating", { handle: user }));
    if (!Array.isArray(rated)) throw Error("比赛记录结构异常");
    const map = new Map();
    for (const x of rated) {
      if (
        !x ||
        typeof x !== "object" ||
        !Number.isSafeInteger(x.contestId) ||
        x.contestId <= 0 ||
        typeof x.contestName !== "string" ||
        !x.contestName.trim() ||
        !Number.isFinite(x.ratingUpdateTimeSeconds) ||
        x.ratingUpdateTimeSeconds <= 0 ||
        !Number.isFinite(x.ratingUpdateTimeSeconds * 1000) ||
        !Number.isSafeInteger(x.rank) ||
        x.rank <= 0
      )
        throw Error("CF 比赛记录字段缺失或无效");
      const optionalRating = (value) => {
        if (value == null) return null;
        if (!Number.isInteger(value)) throw Error("CF 比赛评分数据无效");
        return value;
      };
      const old = optionalRating(x.oldRating),
        rating = optionalRating(x.newRating);
      map.set(x.contestId, {
        id: x.contestId,
        name: x.contestName,
        at: x.ratingUpdateTimeSeconds * 1000,
        rank: x.rank,
        old,
        rating,
        ratingUnavailable: old == null || rating == null,
        kind: "Algorithm",
        atSource: "rating",
      });
    }
    // Unrated contests have no reliable start/end in the rating response.
    // Derive one value per contest from the earliest submission, never from
    // whichever row happened to be visited first.
    const inferred = new Map();
    for (const r of rows) {
      if (!r.contest || map.has(r.contest)) continue;
      const prev = inferred.get(r.contest);
      if (prev === undefined || r.at < prev) inferred.set(r.contest, r.at);
    }
    for (const [id, at] of inferred)
      map.set(id, {
        id,
        name: "Contest " + id,
        at,
        rank: null,
        old: null,
        rating: null,
        ratingUnavailable: false,
        kind: "未计分 / 未知",
        atSource: "submission",
      });
    return [...map.values()];
  }
  const all = [];
  for (const kind of ["Algorithm", "Heuristic"]) {
    const items = await req(
      "https://atcoder.jp/users/" +
        user +
        "/history/json" +
        (kind === "Heuristic" ? "?contestType=heuristic" : ""),
    );
    if (!Array.isArray(items)) throw Error("AtCoder 比赛记录结构异常");
    for (const x of items) {
      if (
        !x ||
        typeof x !== "object" ||
        typeof x.ContestScreenName !== "string" ||
        !x.ContestScreenName.trim() ||
        typeof x.ContestName !== "string" ||
        !x.ContestName.trim() ||
        typeof x.EndTime !== "string" ||
        !Number.isFinite(Date.parse(x.EndTime)) ||
        !Number.isSafeInteger(x.Place) ||
        x.Place <= 0 ||
        typeof x.IsRated !== "boolean"
      )
        throw Error("AtCoder 比赛记录字段缺失或无效");
      if (kind === "Heuristic" && all.some((a) => a.id === x.ContestScreenName))
        continue;
      let old = null,
        rating = null,
        ratingUnavailable = false;
      if (x.IsRated) {
        if (x.OldRating == null || x.NewRating == null) {
          ratingUnavailable = true;
        } else if (
          Number.isInteger(x.OldRating) &&
          Number.isInteger(x.NewRating)
        ) {
          old = x.OldRating;
          rating = x.NewRating;
        } else {
          throw Error("AtCoder 比赛评分数据无效");
        }
      }
      all.push({
        kind,
        id: x.ContestScreenName,
        name: x.ContestName,
        at: Date.parse(x.EndTime),
        start: Date.parse(x.StartTime) || undefined,
        end: Date.parse(x.EndTime),
        rank: x.Place,
        old,
        rating,
        ratingUnavailable,
        atSource: "contest",
      });
    }
  }
  return all;
}
module.exports = {
  scheduler,
  normalize,
  summarize,
  pages,
  verify,
  matches,
  cf,
  day,
  valid,
};
