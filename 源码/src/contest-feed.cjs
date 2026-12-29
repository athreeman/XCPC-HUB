const DAY = 86400000, INTERVAL = 30 * 60000;
const AT = "https://atcoder.jp/contests/?lang=en";
const NC = "https://ac.nowcoder.com/acm/contest/vip-index";
const hosts = {
  CF: "https://codeforces.com/contest/",
  AT: "https://atcoder.jp/contests/",
  NC: "https://ac.nowcoder.com/acm/contest/",
};
function link(p,id) {
  if (!Object.hasOwn(hosts,p) || typeof p !== "string" || typeof id !== "string" ||
      !(p === "AT" ? /^[\w-][\w.-]{0,63}$/ : /^[1-9]\d{0,15}$/).test(id))
    throw Error("无法打开该比赛");
  return hosts[p] + id;
}
function decode(s) {
  const entities = {amp:"&",quot:'"',apos:"'",lt:"<",gt:">",nbsp:" "};
  return s.replace(/&(amp|quot|apos|lt|gt|nbsp|#x[\da-f]+|#\d+);/gi, (_,k) =>
    entities[k] ?? String.fromCodePoint(Number(k.slice(1).replace(/^x/i,"0x"))));
}
function item(platform,id,name,start,end) {
  id = String(id);
  try { link(platform,id); } catch { return null; }
  if (!(Number.isSafeInteger(start) && start > 0 && Number.isSafeInteger(end) && end > start)) return null;
  return {platform,id,name:String(name || "").trim() || platform+" "+id,start,end};
}
function upcoming(html) {
  if (!html.includes("contest-table-")) throw Error("AtCoder 官网赛程不可用");
  const rows = [];
  for (const table of html.matchAll(/id="contest-table-(?:active|upcoming|daily)"([\s\S]*?)<\/table>/g)) {
    for (const [tr] of table[1].matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/g)) {
      const a = tr.match(/href=["']\/contests\/([\w.-]+)["'][^>]*>([\s\S]*?)<\/a>/);
      if (!a) continue;
      const date = tr.match(/<time[^>]*>([^<]+)<\/time>/)?.[1];
      const dur = tr.match(/<td[^>]*>\s*(\d+):(\d\d)\s*<\/td>/);
      if (!date || !dur) continue;
      const start = Date.parse(date.trim().replace(" ","T").replace(/([+-]\d\d)(\d\d)$/,"$1:$2"));
      rows.push(item("AT",a[1],decode(a[2].replace(/<[^>]+>/g,"")),start,start+(+dur[1]*60 + +dur[2])*60000));
    }
  }
  if (!rows.some(Boolean) && html.includes("contest-table-upcoming")) throw Error("未来赛程解析失败");
  return rows;
}
function vip(html) {
  const rows = [];
  for (const m of html.matchAll(/\bdata-json=(["'])(.*?)\1/gs)) {
    try {
      let value = m[2];
      for (let i=0;i<2 && !value.trim().startsWith('{"');i++) value=decode(value);
      const x = JSON.parse(value);
      rows.push(item("NC",x.contestId,x.contestName,+x.contestStartTime,+x.contestEndTime));
    } catch { /* Ignore unrelated attributes. */ }
  }
  return rows;
}
function calendar(json) {
  if (json?.code !== 0 || !Array.isArray(json.data)) throw Error("牛客日历异常");
  return json.data.map(x => {
    const id = x.link?.match(/^https:\/\/ac\.nowcoder\.com\/acm\/contest\/(\d+)(?:[?#]|$)/)?.[1];
    return item("NC",id,x.contestName,+x.startTime,+x.endTime);
  });
}
async function fetchFeed(p,get,now) {
  if (p === "CF") {
    const data = await get("https://codeforces.com/api/contest.list?gym=false");
    return data.map(x => item(p,x.id,x.name,x.startTimeSeconds*1000,
      (Number(x.startTimeSeconds)+Number(x.durationSeconds))*1000));
  }
  if (p === "AT") {
    const [history,future] = await Promise.allSettled([
      get("https://kenkoooo.com/atcoder/resources/contests.json").then(data =>
        data.map(x => item(p,x.id,x.title,x.start_epoch_second*1000,
          (+x.start_epoch_second + +x.duration_second)*1000))),
      get(AT).then(upcoming),
    ]);
    const rows = [history,future].flatMap(x => x.status === "fulfilled" ? x.value : []);
    return { rows, partial: history.status === "rejected" || future.status === "rejected" };
  }
  try {
    const rows = vip(await get(NC));
    if (rows.some(x => x && x.end >= now-30*DAY)) return rows;
  } catch (e) { if (e.name === "AbortError") throw e; }
  const date = new Date(now + 8*3600000), rows = [];
  const first = new Date(+date - 30*DAY);
  for (let m=first.getUTCFullYear()*12+first.getUTCMonth();
       m<=date.getUTCFullYear()*12+date.getUTCMonth()+1;m++) {
    const month = Math.floor(m/12)+"-"+(m%12+1);
    rows.push(...calendar(await get("https://ac.nowcoder.com/acm/calendar/contest?token=&month="+month)));
  }
  return rows;
}
function createContestFeed({s,query,emit,log,icon}) {
  const cache = {}, errors = {};
  for (const p of Object.keys(hosts)) cache[p] = s.read("contestFeed:"+p) || {items:[],at:null};
  let timer, interval, running, controller, stopped = false;
  const snapshot = () => ({cache, errors, busy:!!running, subscriptions:alerts.snapshot()});
  const notify = () => { if (!stopped) emit("feed",snapshot()); };
  const alerts = require("./reminders.cjs").reminders({s,cache,notify,link,log,icon});
  async function update(p,signal) {
    try {
      const now = Date.now();
      const result = await fetchFeed(p,url => query(url,signal),now);
      if (stopped) return;
      const valid = (result.rows || result).filter(x => x && x.end >= now-30*DAY);
      if (!valid.length) throw Error("未取得有效赛程");
      const old = result.partial ? cache[p].items.filter(x => x.end >= now-30*DAY) : [];
      const items = [...new Map([...old,...valid].map(x => [x.id,x])).values()];
      const next = {items,at:Date.now()};
      s.save("contestFeed:"+p,next);
      cache[p] = next;
      alerts.check();
      if (result.partial) errors[p] = "部分来源不可用，赛程可能不完整";
      else delete errors[p];
    } catch (e) {
      if (stopped) return;
      errors[p] = "更新失败" + (cache[p].at ? "，显示缓存" : "，请重试");
      log.add(p+" feed: "+e.message);
    }
    notify();
  }
  function refresh() {
    if (stopped || running) return;
    controller = new AbortController();
    running = Promise.allSettled(Object.keys(hosts).map(p => update(p,controller.signal)))
      .finally(() => { running = null; notify(); });
    notify();
  }
  return {
    snapshot,refresh,reminder:alerts.set,
    start() { alerts.start(); timer=setTimeout(refresh,1000); interval=setInterval(refresh,INTERVAL); },
    stop() { stopped=true; alerts.stop(); clearTimeout(timer); clearInterval(interval); controller?.abort(); return running; },
  };
}
module.exports = {createContestFeed,link,htmlPages:new Set([AT,NC])};
