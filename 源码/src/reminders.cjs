const {Notification, shell, powerMonitor} = require("electron");
const lead = 10 * 60000;
function reminders({s,cache,notify,link,log,icon}) {
  const key = "contestReminders";
  let entries = s.read(key) || {}, timer, stopped = true;
  const active = new Set();
  function save(next) {
    s.save(key,next);
    entries = next;
    notify();
  }
  function deliver(k,x) {
    const url = link(x.platform,x.id);
    const when = new Date(x.start).toLocaleString("zh-CN",{
      month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"
    });
    const toast = new Notification({
      title: x.platform + " · 比赛即将开始",
      body: x.name + "\n" + when + " 开赛 · 点击打开比赛",
      icon,
    });
    active.add(toast);
    toast.once("click", () => {
      active.delete(toast);
      shell.openExternal(url).catch(e => log.add("contest link: "+e.message));
    });
    toast.once("close", () => active.delete(toast));
    toast.once("failed", () => {
      active.delete(toast);
      if (!stopped && entries[k]?.start === x.start)
        save({...entries,[k]:{...x,failed:true}});
    });
    try { toast.show(); }
    catch { active.delete(toast); save({...entries,[k]:{...x,failed:true}}); }
  }
  function check() {
    if (stopped) return;
    clearTimeout(timer);
    let delay = 30000;
    try {
      const next = {...entries}, due = [];
      let changed = false;
      const now = Date.now();
      for (const [k,old] of Object.entries(entries)) {
        const current = cache[old.platform]?.items.find(i => i.id === old.id);
        let x = old;
        if (current && (current.start !== old.start || current.name !== old.name)) {
          x = next[k] = current.start === old.start ? {...old,...current} : {...current};
          changed = true;
        }
        if (x.start <= now) {
          delete next[k]; changed = true;
        } else if (!x.sent) {
          const wait = x.start - lead - now;
          if (wait > 0) delay = Math.min(delay,wait);
          else {
            next[k] = {...x,sent:true};
            changed = true;
            due.push([k,next[k]]);
          }
        }
      }
      if (changed) save(next);
      for (const [k,x] of due) deliver(k,x);
    } catch(e) { log.add("reminder: "+e.message); }
    timer = setTimeout(check,Math.max(1,delay));
  }
  return {
    snapshot: () => entries,
    set(p,id,enabled) {
      link(p,id);
      const item = cache[p].items.find(x => x.id === id);
      if (typeof enabled !== "boolean" || !item || item.start <= Date.now())
        throw Error("比赛已开始或赛程已变更");
      const k = p+":"+id, next = {...entries};
      if (enabled) {
        if (!Notification.isSupported()) throw Error("系统不支持桌面通知");
        if (next[k]) return;
        next[k] = {...item};
      } else delete next[k];
      save(next);
      check();
    },
    check,
    start() { stopped=false; powerMonitor.on("resume",check); check(); },
    stop() {
      stopped=true;
      clearTimeout(timer);
      powerMonitor.removeListener("resume",check);
      for (const toast of active) toast.close();
      active.clear();
    },
  };
}
module.exports = {reminders};
