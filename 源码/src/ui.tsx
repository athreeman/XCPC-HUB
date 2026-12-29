import {
  useState as state,
  useEffect as effect,
  createContext,
  useContext,
} from "react";
import { createRoot } from "react-dom/client";
import { createPortal } from "react-dom";
import {
  CircleAlert as HintIcon,
  X as CloseIcon,
  PanelsTopLeft,
  ArrowLeft,
  Users,
  Database,
  BookOpen,
  PanelLeftOpen,
  PanelLeftClose,
  CalendarDays, Bell, BellRing,
  Trophy,
  LayoutDashboard,
  ChartNoAxesCombined,
  ListFilter,
  FolderCode,
  Blocks,
  List,
  Info,
  Settings,
  PanelLeft,
  Shuffle,
  ChevronDown,
  RefreshCw,
  ArrowUpRight,
  Plus,
  Trash2,
  Undo2,
  Folder,
  FileCode,
  ChevronRight,
  Check,
  CloudOff,
  SlidersHorizontal,
} from "lucide-react";
import "./ui.css";
import {TeamPage, RatingTip, stamp as time} from "./teams";
import tagLabelMap from "./tagLabels.json";
declare const __APP_VERSION__: string;
const hub = (window as any).hub;
const ctx = createContext<any>(null);
const useHub = () => useContext(ctx);
const tagLabel = (tag: string): string =>
  (tagLabelMap as Record<string, string>)[tag] || tag;
import { uid as ncUid } from "./nc-id.cjs";
const platforms = ["CF", "AT", "NC"];
const title = {
  CF: "Codeforces",
  AT: "AtCoder",
  NC: "牛客",
  teams: "团队",
  home: "总览",
  records: "刷题记录",
  contests: "比赛记录",
  feed: "最近比赛",
  repo: "模板仓库",
  plugins: "插件中心",
  about: "关于",
  settings: "设置",
  picker: "CF Random Picker",
};
const date = (x = new Date()) => x.toLocaleDateString("sv-SE");
const ago = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return date(d);
};
function notice(m) {
  window.dispatchEvent(
    new CustomEvent("notice", { detail: String(m).replace(/^.*?Error: /, "") }),
  );
}
window.onunhandledrejection = (e) => notice(e.reason);
const menus = {
  teams: [
    ["members","成员管理",Users],
    ["manage","团队管理",List],
    ["data","团队数据",ChartNoAxesCombined],
  ],
  settings: [
    ["general", "常规", Settings],
    ["accounts", "账号", Users],
    ["sync", "同步与数据", Database],
    ["templates", "模板仓库", FolderCode],
    ["pluginSettings", "插件", Blocks],
  ],
  plugins: [
    ["catalog", "插件列表", List],
    ["picker", "CF Random Picker", Shuffle],
  ],
  about: [
    ["version", "版本信息", Info],
    ["credits", "组件与来源", BookOpen],
  ],
} as const;
function App() {
  const [page, setPage] = state("home"),
    [tab, setTab] = state(""),
    [back, setBack] = state("home"),
    [config, set] = state<any>({}),
    [data, put] = state<any>({}),
    [rev, tick] = state(0),
    [teamJob, setTeamJob] = state<any>(null),
    [updateNotice, setUpdateNotice] = state(""),
    [toast, msg] = state(""),
    [expanded, toggle] = state(false);
  const menu = menus[page as keyof typeof menus];
  function go(next: string, child?: string) {
    const options = menus[next as keyof typeof menus];
    if (options && !menu) setBack(page);
    setTab(child ?? options?.[0][0] ?? "");
    setPage(next);
  }
  async function refresh() {
    put(await hub.snapshot());
    tick((i) => i + 1);
  }
  async function option(k, v) {
    await hub.option(k, v);
    set(await hub.preferences());
  }
  effect(() => {
    hub.preferences().then(set);
    refresh();
    let timer;
    window.addEventListener("notice", (e: any) => {
      clearTimeout(timer);
      msg(e.detail);
      timer = setTimeout(() => msg(""), 4800);
    });
    let receivedUpdate = false;
    hub.updateStatus().then(s => { if (!receivedUpdate) setUpdateNotice(s.noticeVersion || ""); });
    let received = false;
    hub.teamList().then(r => { if (!received) setTeamJob(r.progress); });
    return hub.subscribe((type, job) => {
      if (type === "teamProgress") {
        received = true;
        setTeamJob(job);
      }
      if (type === "teamDone") {
        received = true;
        setTeamJob(null);
        notice((job.cancel ? "团队更新已取消" : "团队更新完成") +
          " · 已处理 " + job.done + "/" + job.total + " 个账号" + (job.failed ? "，失败或不完整 " + job.failed : ""));
      }
      if (type === "pickerSettings") {
        go("plugins", "picker");
        document.querySelector("main")?.scrollTo(0, 0);
      }
      if (type === "stableNotice") {
        receivedUpdate = true;
        setUpdateNotice(job);
      }
      if (type === "settings") go("settings");
      if (type === "data") refresh();
    });
  }, []);
  effect(() => {
    document.documentElement.dataset.theme = config.theme || "system";
  }, [config.theme]);
  const nav = (key, Icon, fn = () => go(key)) => (
    <button
      title={title[key]}
      aria-current={page === key ? "page" : undefined} className={page === key ? "active" : ""}
      onClick={fn}
    >
      <Icon />
      <span>{title[key]}</span>
    </button>
  );
  return (
    <ctx.Provider
      value={{
        page,
        go,
        config,
        option,
        data,
        rev,
        refreshPreferences: async () => set(await hub.preferences()),
      }}
    >
      <div className={config.fold ? "layout folded" : "layout"}>
        <aside>
          <div className="brand">
            <b>
              <img src="assets/icon.png" alt="" />
            </b>
            <strong>XCPC Hub</strong>
          </div>
          {menu ? (
            <>
              <button
                className="backMain"
                title="返回主导航"
                onClick={() => go(back)}
              >
                <ArrowLeft />
                <span>返回主导航</span>
              </button>
              <strong className="menuName">{title[page]}</strong>
              {menu.map(([id, label, Icon]) => (
                <button
                  key={id}
                  title={label}
                  className={tab === id ? "active" : ""}
                  aria-current={tab === id ? "page" : undefined}
                  onClick={() => setTab(id)}
                >
                  <Icon />
                  <span>{label}</span>
                </button>
              ))}
            </>
          ) : (
            <>
              <span className="navGroup">训练数据</span>
              {nav("home", LayoutDashboard)}
              <button
                title="平台数据"
                aria-expanded={expanded && !config.fold}
                className={
                  platforms.includes(page) && (!expanded || config.fold)
                    ? "active"
                    : ""
                }
                onClick={() => {
                  if (config.fold) option("fold", false);
                  toggle(!expanded);
                }}
              >
                <ChartNoAxesCombined />
                <span>平台数据</span>
                <ChevronDown />
              </button>
              {expanded &&
                platforms.map((p) => (
                  <button
                    key={p}
                    data-site={p}
                    className={page === p ? "active sub" : "sub"}
                    onClick={() => go(p)}
                  >
                    <span>{title[p]}</span>
                  </button>
                ))}

              {nav("records", ListFilter)}
              {nav("contests", Trophy)}
              {nav("feed", CalendarDays)}
              {nav("teams", Users,()=>go("teams","data"))}
              <span className="navGroup">训练工具</span>
              {nav("repo", FolderCode)}
              {config.pin && nav("picker", Shuffle)}
              <div style={{ flex: 1 }} />
              {nav("plugins", Blocks)}
              {nav("about", Info)}
              {nav("settings", Settings)}
            </>
          )}
        </aside>
        <main>
          <header>
            <button
              title="收起或展开"
              onClick={() => option("fold", !config.fold)}
            >
              <PanelLeft />
            </button>
            {teamJob ? (
              <div className="teamJob" role="status" aria-live="polite">
                <strong>团队更新</strong>
                <progress aria-label="团队更新进度" value={teamJob.done} max={teamJob.total} />
                <span>{teamJob.done}/{teamJob.total} 个账号</span>
                <span className="jobName" title={teamJob.name}>{teamJob.name} · {teamJob.p}</span>
                <button disabled={teamJob.cancel} onClick={() => hub.teamCancel()}>
                  {teamJob.cancel ? "正在取消" : "取消同步"}
                </button>
              </div>
            ) : platforms.map((p) => (
              <button
                className="status"
                data-site={p}
                key={p}
                title={data[p]?.status}
                onClick={() => {
                  toggle(true);
                  go(p);
                }}
              >
                <i
                  className={
                    data[p]?.busy
                      ? "busy"
                      : data[p]?.reason || data[p]?.status?.includes("失败")
                        ? "bad"
                        : data[p]?.bound
                          ? "ok"
                          : ""
                  }
                />
                <b>{p}</b>{" "}
                {data[p]?.busy
                  ? "同步中"
                  : data[p]?.status === "已更新"
                    ? "已更新"
                    : data[p]?.bound
                      ? "缓存"
                      : "未绑定"}
              </button>
            ))}
            <div style={{ flex: 1 }} />
            <button className="refreshAll" disabled={page==="teams" && !!teamJob} onClick={() => page==="teams"?hub.teamSync("","",""):hub.sync("ALL")}>
              <RefreshCw />
              {page==="teams"?"更新全部成员":"刷新全部"}
            </button>
          </header>
          {updateNotice && (
            <section className="stableNotice" role="status">
              <strong>发现新正式版 v{updateNotice}</strong>
              <span>当前版本 v{__APP_VERSION__}</span>
              <button className="primary" onClick={async () => {
                if (!await hub.updateNotice(updateNotice, true)) return notice("请先完成当前更新任务");
                go("about", "version");
                document.querySelector("main")?.scrollTo(0, 0);
              }}>查看更新</button>
              <button onClick={() => hub.updateNotice(updateNotice, false)}>稍后再说</button>
            </section>
          )}
          <article key={page} data-page={page}>
            <h1>
              {title[page]}
              {menu && (
                <span className="subheading">
                  {menu.find(([id]) => id === tab)?.[1]}
                </span>
              )}
              {page === "home" && <small>{date()}</small>}
            </h1>
            {page === "about" && tab === "version" && <VersionPanel />}
            {page==="teams" && <TeamPage tab={tab} go={go} Curve={Curve} bands={ratingBands}/>}
            {data.CF && (
              <>
                {page === "home" && <Home />}
                {platforms.includes(page) && <Platform key={page} p={page} />}
                {page === "records" && <Records />}
                {page === "contests" && <Contests />}
                {page === "feed" && <RecentContests />}
                {(page === "settings" ||
                  (page === "about" && tab === "credits")) && (
                  <Options tab={tab} />
                )}
                {page === "plugins" && tab === "catalog" && <Plugins />}
                {(page === "picker" ||
                  (page === "plugins" && tab === "picker")) && <Picker />}
              </>
            )}
          </article>
          <div hidden={page !== "repo"}>
            <Repo />
          </div>
        </main>
      </div>
      {toast && (
        <div role="status" className="toast" data-feedback={feedbackKind(toast)} onClick={() => msg("")}>
          {toast.split(/\n\s*at /)[0]}
        </div>
      )}
    </ctx.Provider>
  );
}
function feedbackKind(message) {
  if (/失败|错误|异常|无法|error|failed|timeout/i.test(message)) return "error";
  if (/取消|中断|警告|受限|warn|cancel/i.test(message)) return "warning";
  if (/成功|已保存|完成|已更新|success/i.test(message)) return "success";
  return "info";
}
function LogView({text}) {
  const entries = text.split(/\r?\n/).filter(Boolean).reverse();
  const labels = {error:"错误",warning:"警告",success:"成功",info:"信息"};
  return <>
    <div className="logRows" aria-label="最近日志" tabIndex={0}>
      <div className="logColumns"><span>时间</span><span>级别</span><span>来源</span><span>内容</span></div>
      {entries.slice(0,100).map((line,i) => {
        const match = line.match(/^(\d{4}-\d\d-\d\dT[\d:.]+Z)\s+(.*)$/);
        const body = match?.[2] || line;
        const level = feedbackKind(body);
        const source = body.match(/^(CF|AT|NC|picker|team\w*|repo|core|update\w*|plugin|store)\b/i)?.[1];
        return <div key={i}>
          <time title={match?.[1]}>{match ? time(match[1]) : "—"}</time>
          <b data-feedback={level}>{labels[level]}</b>
          <span>{source || "应用"}</span>
          <span>{source ? body.slice(source.length).trim() || body : body}</span>
        </div>;
      })}
    </div>
    <details><summary>查看原始日志（{entries.length} 条）</summary><pre>{text}</pre></details>
  </>;
}
function Account({ p }) {
  const { data } = useHub(),
    x = data[p];
  const [id, change] = state(""),
    [busy, setBusy] = state(false),
    [error, setError] = state("");
  async function syncTo(target) {
    if (busy || x.busy) return;
    setBusy(true);
    setError("");
    try {
      await hub.sync(p, target);
      if (target.trim().toLowerCase() === id.trim().toLowerCase()) change("");
    } catch (e) {
      // Keep the input. The core transaction also keeps the last complete
      // snapshot and reports an explicit pending state instead of switching.
      setError(String(e?.message || e).replace(/^.*?Error: /, ""));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="accountCard" data-site={p}>
      <h3>
        <span className="siteMark">{p}</span> {title[p]}{" "}
        <small>
          {x.bound ? "已绑定 " + x.bound : "未绑定"} · 最后成功{" "}
          {time(x.success)}
        </small>
      </h3>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (
            !x.bound ||
            x.bound === (p === "NC" ? ncUid(id) : id) ||
            confirm("完整同步成功后覆盖 " + x.bound + " 的缓存？")
          )
            syncTo(id);
        }}
      >
        <input
          placeholder={p === "NC" ? "数字 UID / 比赛主页链接" : "公开 ID"}
          value={id}
          onChange={(e) => change(e.target.value)}
        />
        <button
          className={x.bound ? "" : "primary"}
          disabled={!id || x.busy || busy || !!x.pending}
        >
          {busy ? "同步中…" : x.bound ? "更换绑定账号" : "验证并绑定"}
        </button>
        {x.bound && (
          <button
            type="button"
            disabled={busy || x.busy}
            onClick={() => {
              if (confirm("解绑并保留缓存？")) hub.unbind(p);
            }}
          >
            解绑
          </button>
        )}
      </form>
      {x.pending && (
        <div className="pending-notice" role="alert">
          <b>待处理数据 · {x.pending.user}</b>
          <p>
            {x.pending.reason || "本次提交不完整"}
            。旧快照仍可使用，新账号尚未切换。你可以继续原任务，或放弃本次待处理数据后重试。
          </p>
          <div className="row">
            <button
              type="button"
              disabled={busy || x.busy}
              onClick={() => syncTo(x.pending.user)}
            >
              继续原任务 · {x.pending.user}
            </button>
            {!!id.trim() &&
              id.trim().toLowerCase() !== x.pending.user.toLowerCase() && (
                <button
                  type="button"
                  disabled={busy || x.busy}
                  onClick={async () => {
                    if (
                      !confirm(
                        "放弃 " +
                          x.pending.user +
                          " 的待处理数据，并重试绑定 " +
                          id.trim() +
                          "？",
                      )
                    )
                      return;
                    try {
                      await hub.resolve(p, "discard");
                    } catch (e) {
                      setError(
                        String(e?.message || e).replace(/^.*?Error: /, ""),
                      );
                      return;
                    }
                    await syncTo(id);
                  }}
                >
                  放弃待处理并重试 {id.trim()}
                </button>
              )}
          </div>
        </div>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <Sync p={p} />
    </section>
  );
}
function Sync({ p }) {
  const { data } = useHub(),
    x = data[p];
  return (
    <div className="row syncBar" data-site={p}>
      <div className="syncSummary">
        <div role="status">
          {x.user && <strong>{x.user}{!x.bound && " · 已解绑"}</strong>}
          <span data-feedback={x.busy ? "info" : x.reason ? "warning" : feedbackKind(x.status || "")}>
            {x.busy && <progress aria-label="正在同步" />} {x.status}
          </span>
        </div>
        <div className="syncDates">
          {!!x.at && <small>快照 {time(x.at)}</small>}
          {!!x.last && <small>最近尝试 {time(x.last)}</small>}
          {x.reason && <small data-feedback="warning">不完整 · {x.reason}</small>}
        </div>
      </div>
      {x.migrationWarning && (
        <p className="form-error" role="alert">
          {x.migrationWarning}
        </p>
      )}
      {x.busy ? (
        <button onClick={() => hub.cancel(p)}>取消</button>
      ) : (
        x.bound && (
          <>
            <button onClick={() => hub.sync(p)}>刷新</button>
            <button onClick={() => hub.sync(p, null, true)}>全量校准</button>
          </>
        )
      )}
      {x.pending && (
        <div>
          {x.pending.user} · {x.pending.reason}
          ，本次数据不完整，缺少部分提交。保留后统计可能偏低。
          <button onClick={() => hub.resolve(p, "discard")}>丢弃</button>
          {x.pending.canKeep && (
            <button
              onClick={() => {
                if (confirm(x.pending.user + " 缺少部分提交，确认保留？"))
                  hub.resolve(p, "keep");
              }}
            >
              保留
            </button>
          )}
        </div>
      )}
      {x.reason && x.success && (
        <button onClick={() => hub.resolve(p, "restore")}>恢复完整快照</button>
      )}
    </div>
  );
}
const metrics = {
  rating: "Rating",
  solved: "过题数",
  attempted: "尝试题数",
  total: "提交数",
  peak: "最高 Rating",
};
const defaults = ["CF.rating", "CF.solved", "CF.attempted", "CF.total"];
function Cards({ keys, kind = "Algorithm" }) {
  const { data, go } = useHub();
  return (
    <div className="cards" role="group" aria-label="训练指标">
      {keys.map((k) => {
        const [p, m] = k.split("."),
          x = data[p],
          scores =
            x.contests
              ?.filter((c) => c.kind === kind && c.rating != null)
              .map((c) => c.rating) || [];
        return (
          <button
            className="panel"
            data-site={p}
            key={k}
            onClick={() => go(x.user ? p : "settings", "accounts")}
          >
            <small>
              <b>{p}</b> {metrics[m]}
            </small>
            <strong>
              {(m === "rating"
                ? (x.currentRating ?? scores[0])
                : m === "peak"
                  ? scores.length
                    ? Math.max(...scores)
                    : null
                  : x[m]) ?? "—"}
            </strong>
            <small>
              {x.user ? x.user + (x.bound ? "" : " · 旧账号") : "绑定账号 ↗"}
              {x.reason ? " · 不完整" : ""}
            </small>
          </button>
        );
      })}
    </div>
  );
}
function Home() {
  const { data, go, config } = useHub();
  return (
    <>
      <Cards keys={config.cards || defaults} />
      {!platforms.some(p => data[p].bound) && (
        <section className="welcome">
          <div>
            <h2>关联你的竞赛账号</h2>
            <span>绑定公开 ID 后，这里会显示训练趋势和最近提交。</span>
          </div>
          <button
            className="primary"
            onClick={() => go("settings", "accounts")}
          >
            账号设置 <ArrowUpRight />
          </button>
        </section>
      )}
      {platforms
        .filter((p) => data[p].user)
        .map((p) => (
          <section key={p}>
            <Sync p={p} />
            <Curve p={p} kind="Algorithm" />
          </section>
        ))}
      <section>
        <h2>
          最近提交{" "}
          <button onClick={() => go("records")}>
            全部记录 <ChevronRight />
          </button>
        </h2>
        <Table home />
      </section>
    </>
  );
}
const ratingBands: Record<string, [number, string, string][]> = {
  NC: [
    [0,"灰名","light-dark(#B4B4B4,#9AA3B2)"],
    [700,"紫名","light-dark(#C177E7,#C79BF0)"],
    [1100,"蓝名","light-dark(#5EA1F4,#7AB2FF)"],
    [1500,"青名","light-dark(#25BB9B,#3FD3B0)"],
    [2000,"黄名","light-dark(#E8CA2D,#F1D45A)"],
    [2400,"橙名","light-dark(#FC7123,#FF9148)"],
    [2800,"红名","light-dark(#FF0000,#FF5E5E)"],
  ],
  CF: [
    [0, "Newbie", "#808080"],
    [1200, "Pupil", "#008000"],
    [1400, "Specialist", "#03a89e"],
    [1600, "Expert", "#4040ff"],
    [1900, "CM", "#aa00aa"],
    [2100, "Master", "#ff8c00"],
    [2300, "IM", "#ff8c00"],
    [2400, "GM", "#ff3030"],
    [2600, "IGM", "#ff2020"],
    [3000, "LGM", "#ed1010"],
    [4000, "Tourist", "#c91738"],
  ],
  AT: [
    [0, "灰", "#808080"],
    [400, "茶", "#804000"],
    [800, "绿", "#008000"],
    [1200, "青", "#00c0c0"],
    [1600, "蓝", "#4040ff"],
    [2000, "黄", "#c0c000"],
    [2400, "橙", "#ff8000"],
    [2800, "红", "#ff3030"],
  ],
};
function RatingChange({p,c,compact=false,onlyTier=false}) {
  if (!c || c.old == null || c.rating == null)
    return onlyTier ? null : <>{compact ? "—" : c?.rating ?? "—"}</>;
  const d = c.rating - c.old;
  const bands = ratingBands[p];
  const tier = score => bands.reduce((a,b) => score >= b[0] ? b : a, bands[0]);
  const from = tier(c.old), to = tier(c.rating);
  const crossed = from !== to;
  if (onlyTier && !crossed) return null;
  return <div className="ratingChange">
    {!onlyTier && <div>{!compact && <>{c.old} → {c.rating} </>}
      <b className={d > 0 ? "gain" : d < 0 ? "loss" : ""}>
        {d > 0 ? "▲ +" + d : d < 0 ? "▼ " + d : "0"}
      </b></div>}
    {crossed && <span className="tierJump" style={{"--tier":to[2]} as any}
      title={onlyTier ? "所属比赛的赛后分段变化" : undefined}>
      {onlyTier && "本场 "}{d > 0 ? "升段" : "降段"} · {from[1]} → {to[1]}
    </span>}
  </div>;
}
function Curve({ p, kind, source = null as any, teamMember = false }) {
  const [showBands, setShowBands] = state(true);
  const { data } = useHub();
  const rows = (source ?? data[p].contests)
    .filter((x) => x.kind === kind && x.rating != null)
    .reverse();
  const [left, setLeft] = state(0),
    [right, setRight] = state<number | null>(null),
    [hover, point] = state<any>(null);
  if (!rows.length)
    return (
      <p>
        {title[p]} · {kind} 暂无评分记录
      </p>
    );
  const last = rows.length - 1,
    end = Math.min(right ?? last, last),
    start = Math.min(left, Math.max(0, end - 1));
  const items = rows.slice(start, end + 1),
    count = items.length,
    low = Math.min(...items.map((x) => x.rating)),
    high = Math.max(...items.map((x) => x.rating));
  const bands = ratingBands[p];
  const pad = Math.max(60, (high - low) * 0.08);
  const paddedBottom = Math.floor((low - pad) / 50) * 50;
  const bottom = low >= 0 ? Math.max(0, paddedBottom) : paddedBottom;
  const top = Math.ceil((high + pad) / 50) * 50;
  const y = (v: number) => 242 - ((v - bottom) * 224) / (top - bottom);
  const xy = (x, i) => [teamMember && count === 1 ? 475 : 68 + (i * 814) / Math.max(1, count - 1), y(x.rating)];
  const active = hover?.rating ?? items[count - 1].rating;
  const ticks = [
    top,
    ...bands
      .map(([v]) => v)
      .reverse()
      .filter((v) => v > bottom && v < top),
    bottom,
  ];
  const visible = ticks.filter(
    (v, i) =>
      i === 0 ||
      v === bottom ||
      (y(v) - 18 >= 17 && 242 - y(v) >= 17 && y(v) - y(ticks[i - 1]) >= 17),
  );
  if (visible.length === 2) visible.splice(1, 0, (bottom + top) / 2);
  return (
    <>
      <h3>
        {title[p]} · {kind} Rating <span className="spacer" />
        <button type="button" aria-expanded={showBands} onClick={() => setShowBands(v => !v)}>
          {showBands ? "收起分段" : "展开分段"}
        </button>
        <button
          onClick={() => {
            setLeft(0);
            setRight(null);
            point(null);
          }}
        >
          全部时间
        </button>
      </h3>
      <div className="ratingPlot" data-collapsed={!showBands || undefined} data-team-member={teamMember || undefined} data-site={p}>
        <div className="ratingKey" aria-label="Rating 分段">
          {bands
            .map(([v, name, color], i) => {
              const next = bands[i + 1]?.[0] ?? Infinity;
              return (
                <div
                  key={v} style={{"--tier": color} as any}
                  className={
                    active < next && (i === 0 || active >= v)
                      ? "currentBand"
                      : ""
                  }
                >
                  <i style={{ background: color }} />
                  <span>{name}</span>
                  <span>
                    {!i
                      ? "< " + next
                      : next === Infinity
                        ? v + "+"
                        : v + "–" + (next - 1)}
                  </span>
                </div>
              );
            })
            .reverse()}
        </div>
        <div>
          <div className="ratingCanvas">
          <svg
            className="curve"
            viewBox="0 0 900 260"
            onMouseLeave={() => point(null)}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              point(
                items[
                  Math.max(
                    0,
                    Math.min(
                      count - 1,
                      Math.round(
                        ((((e.clientX - rect.left) / rect.width) * 900 - 68) /
                          814) *
                          (count - 1),
                      ),
                    ),
                  )
                ],
              );
            }}
          >
            {bands.map(([v, name, color], i) => {
              const from = i ? Math.max(bottom, v) : bottom;
              const to = Math.min(top, bands[i + 1]?.[0] ?? top);
              return (
                to > from && (
                  <rect
                    key={v}
                    x={60}
                    width={832}
                    y={y(to)}
                    height={y(from) - y(to)}
                    fill={color}
                    opacity={0.12}
                  >
                    <title>{name}</title>
                  </rect>
                )
              );
            })}
            {visible.map((v) => (
              <g key={v}>
                <text
                  x={51}
                  y={y(v) + 5}
                  textAnchor="end"
                  fontSize={16}
                  fill="var(--muted)"
                >
                  {v}
                </text>
                <path
                  d={"M60 " + y(v) + "H892"}
                  stroke="var(--muted)"
                  opacity=".4"
                  strokeDasharray="4 4"
                />
              </g>
            ))}
            <polyline
              points={items.map(xy).join(" ")}
              stroke="var(--accent)"
              strokeWidth="2.5"
              fill="none"
            />
            {items.map((x, i) => (
              <circle
                key={i}
                cx={xy(x, i)[0]}
                cy={xy(x, i)[1]}
                r={hover === x ? 5 : 2}
                fill="var(--accent)"
                stroke="transparent" strokeWidth={8}
                onMouseEnter={() => point(x)}
              />
            ))}
          </svg>
          {hover && items.includes(hover) && <RatingTip c={hover}
            x={xy(hover,items.indexOf(hover))[0]/9} y={100*y(hover.rating)/260}/>}
          </div>
          {last > 0 && (
            <div className="ratingRange">
              <div className="rangeRail">
                <div
                  style={{
                    left: (100 * start) / last + "%",
                    right: 100 - (100 * end) / last + "%",
                  }}
                />
              </div>
              <input
                type="range"
                aria-label="起始比赛日期"
                aria-valuetext={date(new Date(rows[start].at))}
                min={0}
                max={last}
                value={start}
                onChange={(e) => setLeft(Math.min(end - 1, +e.target.value))}
              />
              <input
                type="range"
                aria-label="结束比赛日期"
                aria-valuetext={date(new Date(rows[end].at))}
                min={0}
                max={last}
                value={end}
                onChange={(e) => setRight(Math.max(start + 1, +e.target.value))}
              />
            </div>
          )}
        </div>
      </div>
      <small>
        {hover
          ? time(hover.at) + " · " + hover.name + " · " + hover.rating
          : date(new Date(items[0].at)) +
            " 至 " +
            date(new Date(items.at(-1).at)) +
            " · " +
            low +
            " – " +
            high +
            " 分"}
      </small>
    </>
  );
}
function Score({ c }) {
  return (
    <strong className="match-score" title="赛时通过的不同题目数 / 比赛题目总数">
      {c.passed ?? "—"}{c.taskCount != null ? "/" + c.taskCount : c.atSource === "contest-joined-history" ? "" : "/—"}
    </strong>
  );
}
function RecentContests() {
  const [saving, setSaving] = state<Record<string,boolean>>({});
  async function toggleReminder(x, subscribed) {
    const key = x.platform+":"+x.id;
    if (saving[key]) return;
    setSaving(prev => ({...prev,[key]:true}));
    try {
      await hub.contestReminder(x.platform,x.id,!subscribed);
      const at = x.start - 600000;
      notice((subscribed ? "已取消订阅" : at <= Date.now() ? "已订阅 · 已请求立即提醒" :
        "已订阅 · 将于 " + time(at) + " 提醒") + "\n" + x.name);
    } catch(e) {
      notice("操作失败 · " + String(e.message || e).replace(/^.*?Error: /,""));
    } finally {
      setSaving(prev => ({...prev,[key]:false}));
    }
  }
  const [feed, setFeed] = state<any>({ cache: {}, errors: {} });
  const [filter, select] = state("ALL");
  const [now, tick] = state(Date.now());
  const [error, fail] = state("");
  const [expanded, expand] = state(false);
  effect(() => {
    let initial = true;
    const off = hub.subscribe((type, value) => {
      if (type === "feed") {
        initial = false;
        setFeed(value);
        fail("");
      }
    });
    hub.contestFeed().then(value => { if (initial) setFeed(value); })
      .catch(() => fail("赛程读取失败，请重试"));
    const timer = window.setInterval(() => tick(Date.now()), 1000);
    return () => { initial = false; off(); clearInterval(timer); };
  }, []);
  const rows = platforms.filter(p => filter === "ALL" || p === filter)
    .flatMap(p => feed.cache[p]?.items || []);
  const live = rows.filter(x => x.start <= now && now < x.end).sort((a,b) => a.end-b.end);
  const next = rows.filter(x => x.start > now).sort((a,b) => a.start-b.start);
  const past = rows.filter(x => x.end <= now && now-x.end <= 30*86400000).sort((a,b) => b.end-a.end);
  function remaining(ms) {
    const n = Math.ceil(ms/1000);
    const pad = (x) => String(x).padStart(2,"0");
    return (n >= 86400 ? Math.floor(n/86400)+"天 " : "") +
      [Math.floor(n/3600)%24, Math.floor(n/60)%60,n%60].map(pad).join(":");
  }
  function group(label, list, closed=false) {
    if (!list.length) return null;
    return <section className="feedGroup">
      <h3>{label} <small>{list.length} 场</small>
        {closed && <button aria-expanded={expanded} onClick={() => expand(!expanded)}>
          {expanded ? "收起" : "展开"}</button>}
      </h3>
      {(!closed || expanded) && list.map(x => {
        const minutes = Math.round((x.end-x.start)/60000);
        const duration = (minutes >= 60 ? Math.floor(minutes/60)+" 小时 " : "") +
          (minutes%60 ? minutes%60+" 分钟" : "");
        const gap = x.start-now;
        const sub = feed.subscriptions?.[x.platform+":"+x.id];
        const pending = saving[x.platform+":"+x.id];
        const urgency = gap <= 600000 ? "soon" : gap <= 3600000 ? "hour" : gap <= 86400000 ? "day" : "later";
        return <div key={x.platform+x.id} className="feedEntry" data-site={x.platform}>
          <span className="siteMark">{x.platform}</span>
          <div>
            <button className="link" onClick={() => hub.contestLink(x.platform,x.id)
              .catch(() => fail("无法打开该比赛"))}>{x.name} <ArrowUpRight /></button>
            <div className="raceTime"><strong>{time(x.start)} 开赛</strong><span className="softTag">{duration}</span></div>
          </div>
          <div className="raceActions">
            <span className={gap > 0 ? "countdown "+urgency : closed ? "raceEnded" : "feedLive"}>
              {closed ? "已结束" : gap>0 ? "距开赛 "+remaining(gap) : "进行中 · 剩余 "+remaining(x.end-now)}
            </span>
            {gap > 0 && sub && <small role="status" className={sub.failed ? "alertFailed" : "alertSet"}>
              <BellRing size={14}/>{sub.failed ? "通知失败，请检查系统设置" : sub.sent ? "已发送提醒" :
                "已订阅 · "+time(x.start-600000).slice(-5)+" 提醒"}
            </small>}
            <button type="button" className="subscribeRace" disabled={gap<=0 || pending}
              aria-busy={!!pending}
              aria-label={x.name + (sub ? " 取消订阅" : " 订阅提醒")}
              title={gap<=0 ? "已开赛，无法订阅" : sub ? "取消本场比赛提醒" : gap<=600000 ? "订阅后立即提醒" : "将在 "+time(x.start-600000)+" 提醒"}
              onClick={() => toggleReminder(x,!!sub)}>
              {pending ? "保存中…" : gap<=0 ? "不可订阅" : sub ? "取消订阅" :
                <><Bell size={15}/> {gap<=600000 ? "立即提醒" : "订阅提醒"}</>}
            </button>
          </div>
        </div>;
      })}
    </section>;
  }
  return <div className="feedPage">
    <section className="matches">
      <h2>赛程 <span className="spacer" />
        <button disabled={feed.busy} onClick={() => hub.contestFeedRefresh()
          .catch(() => fail("刷新失败，请稍后重试"))}>{feed.busy ? "正在刷新…" : "刷新赛程"}</button>
      </h2>
      <div className="row">
        {["ALL",...platforms].map(p => <button key={p} aria-pressed={filter===p}
          onClick={() => select(p)}>{p==="ALL" ? "全部平台" : title[p]}</button>)}
      </div>
      <div className="feedSources">{platforms.map(p => <div key={p} data-site={p}>
        <b>{p}</b> {feed.cache[p]?.at ? "更新于 " + time(feed.cache[p].at).slice(-5) : "暂无缓存"}
        {feed.errors[p] && <small role="alert">{feed.errors[p]}</small>}
      </div>)}</div>
      <small>本地时间 · 每 30 分钟自动刷新</small>
      <p className="reminderNote">订阅后，开赛前 10 分钟发送系统通知。距开赛不足 10 分钟时立即提醒。请保持应用运行，可最小化到托盘。</p>
      {error && <p role="alert">{error}</p>}
      {!live.length && !next.length && !past.length &&
        <p>{feed.busy ? "正在获取比赛…" : "暂无可显示的比赛，可点击刷新赛程重试。"}</p>}
    </section>
    {group("进行中",live)}
    {group("即将开始",next)}
    {group("最近结束 · 近 30 天",past,true)}
  </div>;
}

function Contests() {
  const { data, go } = useHub();
  const [platform, setPlatform] = state("ALL"),
    [search, setSearch] = state(""),
    [page, setPage] = state(1);
  const rows = platforms
    .filter((p) => platform === "ALL" || platform === p)
    .flatMap((p) => (data[p].contests || []).map((c) => ({ ...c, p })))
    .filter((c) =>
      (c.name + " " + c.id).toLowerCase().includes(search.trim().toLowerCase()),
    )
    .sort((a, b) => (b.start || b.at) - (a.start || a.at));
  const pages = Math.max(1, Math.ceil(rows.length / 20)),
    cur = Math.min(page, pages);
  return (
    <section className="matches">
      <div className="row">
        {["ALL", ...platforms].map((p) => (
          <button
            key={p}
            aria-pressed={platform === p}
            onClick={() => {
              setPlatform(p);
              setPage(1);
            }}
          >
            {p === "ALL" ? "全部平台" : title[p]}
          </button>
        ))}
        <input
          type="search"
          placeholder="搜索比赛名称或编号"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <strong>共 {rows.length} 场</strong>
      </div>
      {rows.length ? (
        <>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {["比赛场次", "日期", "Rating 变化", "排名", "过题数"].map(
                    (x) => (
                      <th key={x}>{x}</th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.slice((cur - 1) * 20, cur * 20).map((c) => {
                  return (
                    <tr key={c.p + ":" + c.id}>
                      <td>
                        <small className="match-platform" data-site={c.p}>
                          {title[c.p]}
                          {c.kind === "Heuristic" ? " · 启发式" : ""}
                        </small>
                        {c.name}
                      </td>
                      <td>
                        {time(c.start || c.at)}
                        {!c.start && c.p === "CF" ? " *" : ""}
                      </td>
                      <td>
                        <RatingChange c={c} p={c.p} />
                      </td>
                      <td>{c.rank ?? "—"}</td>
                      <td>
                        <Score c={c} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="row">
            <button disabled={cur === 1} onClick={() => setPage(cur - 1)}>
              上一页
            </button>
            {cur} / {pages}
            <button disabled={cur === pages} onClick={() => setPage(cur + 1)}>
              下一页
            </button>
          </div>
        </>
      ) : (
        <p>
          {search ? "没有匹配的比赛" : "暂无比赛记录，请绑定账号并刷新。"}{" "}
          <button onClick={() => go("settings", "accounts")}>账号设置</button>
        </p>
      )}
      <p>
        过题数按赛时 AC
        去重，分母为公开题单中的题数。缺失数据以“—”显示，升级后请先刷新全部。
      </p>
      <small>
        日期按本地时间显示。*
        表示使用评分更新或首次参赛提交日期。未计分比赛可能缺失。
      </small>
    </section>
  );
}

function Platform({ p }) {
  const { data, go } = useHub(),
    x = data[p];
  const [kind, K] = state("Algorithm"),
    [sort, S] = state("at"),
    [dir, D] = state(-1),
    [days, N] = state(90);
  const val = (c) =>
    sort === "delta" ? (c.rating != null && c.old != null ? c.rating - c.old : null) : c[sort];
  const rows = (x.contests || [])
    .filter((c) => c.kind === kind || c.kind.includes("未知"))
    .sort((a, b) =>
      val(a) == null
        ? Number(val(b) != null)
        : val(b) == null
          ? -1
          : dir * (val(a) - val(b)),
    );
  const activity = Array.from({ length: days }, (_, i) => ago(days - 1 - i));
  return (
    <>
      <Sync p={p} />
      {!x.bound && (
        <button onClick={() => go("settings", "accounts")}>前往账号设置</button>
      )}
      {p === "AT" && (
        <select value={kind} onChange={(e) => K(e.target.value)}>
          <option>Algorithm</option>
          <option>Heuristic</option>
        </select>
      )}
      <Cards keys={Object.keys(metrics).map((m) => p + "." + m)} kind={kind} />
      {x.user && (
        <>
          <section>
            <Curve key={p + kind} kind={kind} p={p} />
          </section>
          <section>
            <h2>
              {p} · 每日提交与新增过题{p === "NC" && <small>（仅竞赛提交，含补题）</small>}{" "}
              <select value={days} onChange={(e) => N(+e.target.value)}>
                {[30, 90, 180, 365].map((i) => (
                  <option key={i} value={i}>
                    {i} 天
                  </option>
                ))}
              </select>
            </h2>
            <p>
              {activity[0]} 至 {ago(0)} · 本地日期
            </p>
            <div className="heat" data-site={p}>
              {activity.map((d) => (
                <i
                  key={d}
                  title={
                    d +
                    " · " +
                    (x.daily[d]?.count || 0) +
                    " 次提交 · 新增过题 " +
                    (x.daily[d]?.newAC || 0) +
                    " 道"
                  }
                  style={{
                    opacity: x.daily[d]
                      ? Math.min(1, 0.23 + x.daily[d].count / 20)
                      : 0.08,
                  }}
                />
              ))}
            </div>
            <div className="heatLegend" data-site={p}>
              提交量少
              {[0.08, 0.28, 0.48, 0.72, 1].map((opacity) => (
                <i key={opacity} style={{ opacity }} />
              ))}
              多
            </div>
            {p === "NC" ? (
              <small>近 30 天的比赛每隔 6 小时可重新同步提交。更早的补题请使用全量校准。</small>
            ) : <>
              <h3>累计难度 · 通过 / 尝试（题）</h3>
              <div className="row">
                {Object.entries<any>(x.difficulty).map(([k, v]) => (
                  <span key={k} className="chip">
                    {k === "未知" ? k : k + "–" + (+k + 199)}　{v[1]} / {v[0]}
                  </span>
                ))}
              </div>
            </>}
          </section>
          <section>
            <h2>比赛记录 · {rows.length} 场</h2>
            <p>
              以公开历史为准，未计分比赛可能缺失。CF
              未计分场次以正式参赛提交时间近似。
              “提交时间推测”采用该场最早的提交时间，缺失数据以“—”表示。
            </p>
            <div className="scroll">
              <table className="platformMatches" data-site={p}>
                <thead>
                  <tr>
                    {[
                      "比赛",
                      "日期",
                      "排名",
                      "赛前",
                      "赛后",
                      "变化",
                      "过题数",
                    ].map((label, i) => {
                      const key = ["", "at", "rank", "", "", "delta"][i];
                      return (
                        <th key={label}>
                          {key ? (
                            <button
                              onClick={() => {
                                D(sort === key ? -dir : -1);
                                S(key);
                              }}
                            >
                              {label}
                              {sort === key ? (dir === 1 ? " ↑" : " ↓") : ""}
                            </button>
                          ) : (
                            label
                          )}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((c) => (
                    <tr key={c.id}>
                      <td>{c.name}</td>
                      <td>
                        {time(c.at)}
                        {c.atSource === "submission" && (
                          <small
                            className="provenance"
                            title="平台未提供比赛时间；取该场最早一次提交的时间，与提交顺序无关"
                          >
                            提交时间推测
                          </small>
                        )}
                      </td>
                      <td>{c.rank ?? "—"}</td>
                      {c.old == null && c.rating == null ? <td colSpan={2}>—</td> :
                        <><td>{c.old ?? "—"}</td><td>{c.rating ?? "—"}</td></>}
                      <td><RatingChange p={p} c={c} compact /></td>
                      <td>
                        <Score c={c} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}
function Problem({ r }) {
  return (
    <button className="link" onClick={() => hub.problem(r.p, r.problem)}>
      {r.name || r.problem} <ArrowUpRight />
    </button>
  );
}
function Records() {
  return (
    <section>
      <Table home={false} />
    </section>
  );
}
function Table({ home = false }) {
  const { config, option, rev, data } = useHub();
  const [p, P] = state("ALL"),
    group: boolean = false,
    [filter, F] = state(""),
    [page, turn] = state(1),
    [result, set] = state<any>({ rows: [], total: 0 }),
    [start, A] = state(ago(29)),
    [end, B] = state(ago(0)),
    [temp, T] = state(false);
  const contestIndex = new Map<string,any>();
  for (const site of platforms)
    for (const match of data[site]?.contests || [])
      contestIndex.set(site + ":" + String(match.id).replace(/\.contest\.atcoder\.jp$/i,"").toLowerCase(), match);
  function submittedMatch(r) {
    const id = r.contest ?? r.contestId ?? r.link?.split("/")[0];
    if (r.p === "CF" && !r.contest) return null;
    const c = contestIndex.get(r.p + ":" + String(id).toLowerCase());
    if (!c || r.at < c.start || (c.end && r.at >= c.end)) return null;
    if (r.p !== "CF" && !(c.start && c.end)) return null;
    return c;
  }
  const key = home ? "home" : group ? "group" : "flow",
    size = config[key] || 50;
  const viewing = temp && data[p]?.history;
  effect(() => {
    let current = true;
    hub.records(p, group, filter, size, page, !!viewing).then((r) => {
      if (current) set(r);
    });
    return () => {
      current = false;
    };
  }, [p, group, filter, size, page, rev, viewing]);
  const pages = Math.max(1, Math.ceil(result.total / size));
  effect(() => {
    if (page > pages) turn(pages);
  }, [pages]);
  return (
    <>
      {!home && (
        <>
          <div className="row">
            <select
              value={p}
              onChange={(e) => {
                P(e.target.value);
                turn(1);
                T(false);
              }}
            >
              <option value="ALL">全部平台</option>
              <option value="CF">Codeforces</option>
              <option value="AT">AtCoder</option>
              <option value="NC">牛客</option>
            </select>
            <select
              value={filter}
              onChange={(e) => {
                F(e.target.value);
                turn(1);
              }}
            >
              <option value="">全部结果</option>
              {(group
                ? ["已通过", "未通过"]
                : ["AC", "WA", "TLE", "MLE", "RE", "CE", "等待", "其他"]
              ).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <small>
              {viewing
                ? "历史区间 " + start + " 至 " + end
                : group
                  ? "累计题目"
                  : "近期明细"}
            </small>
          </div>
          {p === "ALL" ? (
            <p>
              选择单个平台可联网查询历史区间。
              {platforms.map((k) =>
                data[k]?.user
                  ? " " +
                    k +
                    " · " +
                    data[k].user +
                    (data[k].bound ? "" : "（已解绑）")
                  : "",
              )}
            </p>
          ) : (
            <>
              <Sync p={p} />
              <div className="row">
                <select value={[7,30,90,180,365].find(n => start===ago(n-1) && end===ago(0)) ?? ""}
                  onChange={(e) => {
                    if (+e.target.value) {
                      A(ago(+e.target.value - 1));
                      B(ago(0));
                    }
                  }}
                >
                  <option value="">自定义</option>
                  {[7,30,90,180,365].map((n) => (
                    <option key={n} value={n}>
                      最近 {n} 天
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={start}
                  onChange={(e) => A(e.target.value)}
                />{" "}
                至{" "}
                <input
                  type="date"
                  value={end}
                  onChange={(e) => B(e.target.value)}
                />
                <button
                  disabled={data[p].busy || !data[p].bound}
                  onClick={() => {
                    turn(1);
                    T(true);
                    hub.history(p, start, end);
                  }}
                >
                  查询历史
                </button>
                {viewing && (
                  <button
                    onClick={() => {
                      hub.history(p);
                      T(false);
                      turn(1);
                    }}
                  >
                    退出查询
                  </button>
                )}
              </div>
            </>
          )}
        </>
      )}
      <div className="scroll">
        <table className="submissionTable">
          <thead>
            <tr>
              {(group
                ? ["题名", "平台", "难度", "提交次数", "结果"]
                : [
                    "提交时间",
                    "题名",
                    "平台",
                    "结果",
                    "语言",
                    "运行时间 ms",
                    "内存 KiB",
                  ]
              ).map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {result.rows.map((r) => (
              <tr key={r.p + (group ? r.problem : r.id)}>
                {!group && <td>{time(r.at)}</td>}
                <td>
                  <Problem r={r} />
                  {!group && <RatingChange p={r.p} c={submittedMatch(r)} onlyTier />}
                </td>
                <td>
                  <span className="siteMark" data-site={r.p}>
                    {r.p}
                  </span>
                </td>
                {group && (
                  <>
                    <td>{r.rating ?? "—"}</td>
                    <td>{r.count}</td>
                  </>
                )}
                <td title={r.raw}>
                  <span className={"verdict result-" + r.verdict}>
                    {r.verdict === "其他" ? r.raw || "其他" : r.verdict}
                  </span>
                </td>
                {!group && (
                  <>
                    <td>{r.lang || "—"}</td>
                    <td>{Number.isFinite(r.ms) ? r.ms : "—"}</td>
                    <td>{Number.isFinite(r.kb) ? r.kb : "—"}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!result.rows.length && (
        <div className="empty">
          <ListFilter />{" "}
          {platforms.some((k) => data[k]?.user)
            ? "当前范围暂无匹配记录"
            : "尚未同步提交记录"}
        </div>
      )}
      <div className="row">
        共 {result.total} 条 <span className="spacer" />
        <select
          value={size}
          onChange={(e) => {
            option(key, +e.target.value);
            turn(1);
          }}
        >
          {[20, 50, 100, 200].map((n) => (
            <option key={n} value={n}>
              {n} 条 / 页
            </option>
          ))}
        </select>
        <button disabled={page <= 1} onClick={() => turn(page - 1)}>
          上一页
        </button>
        {page} / {pages}
        <button disabled={page >= pages} onClick={() => turn(page + 1)}>
          下一页
        </button>
      </div>
    </>
  );
}
function Hint({text}) {
  const [pos, place] = state<{left:number;top:number;above:boolean} | null>(null);
  function show(e) {
    const r = e.currentTarget.getBoundingClientRect();
    const width = Math.min(224, window.innerWidth - 24);
    const above = r.bottom + 100 > window.innerHeight;
    place({
      left: Math.max(12, Math.min(r.left + r.width/2 - width/2, window.innerWidth-width-12)),
      top: above ? r.top-6 : r.bottom+6, above,
    });
  }
  effect(() => {
    if (!pos) return;
    const close = () => place(null);
    window.addEventListener("scroll",close,true);
    window.addEventListener("resize",close);
    return () => {
      window.removeEventListener("scroll",close,true);
      window.removeEventListener("resize",close);
    };
  },[pos]);
  return <span className="helpMark" tabIndex={0} role="note" aria-label={text}
    onMouseEnter={show} onFocus={show} onMouseLeave={() => place(null)}
    onBlur={() => place(null)} onClick={e => {e.preventDefault();show(e);}}
    onKeyDown={e => {if(e.key==="Escape") place(null);}}>
    <HintIcon size={16} strokeWidth={1.8} aria-hidden="true"/>
    {pos && createPortal(<span className="helpBubble" role="tooltip"
      style={{left:pos.left,top:pos.top,transform:pos.above ? "translateY(-100%)" : undefined}}>
      {text}
    </span>,document.body)}
  </span>;
}
function Options({ tab }) {
  const { config: c, option, data, go } = useHub();
  const [logs, L] = state<string | null>(null);
  const [runtime, setRuntime] = state<any>(null);
  effect(() => {
    if (tab !== "pluginSettings") return;
    let live = true;
    const read = () => hub.picker().then(x => { if (live) setRuntime(x); }).catch(() => {});
    read();
    const off = hub.subscribe(type => { if (type === "picker") read(); });
    return () => { live = false; off(); };
  }, [tab]);
  const [registered, showPath] = state("");
  const [moving, setMoving] = state(false);
  const check = (key, label, def = false) => (
    <label key={key}>
      <input
        type="checkbox"
        checked={c[key] ?? def}
        onChange={(e) => option(key, e.target.checked)}
      />
      {label}
    </label>
  );
  return (
    <div className="preferencesPage">
      {tab === "general" && (
        <>
          <section>
            <h2>外观与启动</h2>
            <label className="appearance-setting">
              外观
              <select
                value={c.theme || "system"}
                onChange={(e) => option("theme", e.target.value)}
              >
                <option value="system">跟随系统</option>
                <option value="light">浅色</option>
                <option value="dark">深色</option>
              </select>
            </label>
            <p>{check("startup", "开机自启动（登录 Windows 后）")}</p>
            <h3>用户数据与配置</h3>
            <div className="row">
              <button onClick={async () => showPath(await hub.dataLocation())}>
                <Database />
                查询用户数据注册目录
              </button>
              <button
                disabled={moving}
                onClick={async () => {
                  setMoving(true);
                  try {
                    await hub.migrateData();
                  } finally {
                    setMoving(false);
                  }
                }}
              >
                <Folder />
                迁移用户数据及配置
              </button>
              <button
                disabled={moving}
                onClick={async () => {
                  setMoving(true);
                  try {
                    await hub.migrateData(true);
                  } finally {
                    setMoving(false);
                  }
                }}
              >
                <Undo2 />
                还原默认路径
              </button>
            </div>
            {registered && (
              <p role="status" style={{ overflowWrap: "anywhere" }}>
                注册目录　{registered}
              </p>
            )}
            <Hint text="迁移后自动重启，模板和导出文件不移动。"/>
            <h3>总览指标</h3>
            <div className="metricGroups">
              {platforms.map(p => <fieldset key={p} data-site={p}>
                <legend><span className="siteMark">{p}</span> {title[p]}</legend>
                {Object.entries(metrics).map(([k, label]) => {
                  const id = p + "." + k,
                    items = c.cards || defaults;
                  return (
                    <label key={id}>
                      <input
                        type="checkbox"
                        checked={items.includes(id)}
                        disabled={defaults.slice(0, 2).includes(id)}
                        onChange={(e) =>
                          option(
                            "cards",
                            e.target.checked
                              ? [...items, id]
                              : items.filter((x) => x !== id),
                          )
                        }
                      />
                        {label}
                    </label>
                  );
                })}
              </fieldset>)}
            </div>
          </section>
        </>
      )}
      {tab === "accounts" && (
        <>
          <h2>账号</h2>
          {platforms.map((p) => (
            <Account key={p} p={p} />
          ))}
        </>
      )}
      {tab === "sync" && (
        <>
          <section>
            <h2>同步与数据 <Hint text="应用运行时才会定时刷新。"/></h2>
            <div className="scroll"><table className="syncSettings">
              <thead><tr><th>平台</th><th>启动时刷新</th><th>刷新周期</th><th>保留明细</th></tr></thead>
              <tbody>{platforms.map(p => (
              <tr key={p} data-site={p}>
                <td><span className="siteMark">{p}</span> {title[p]}</td>
                <td><input type="checkbox" aria-label={title[p]+" 启动时刷新"} checked={c[p+"start"] ?? true}
                  onChange={e => option(p+"start",e.target.checked)} /></td>
                <td><select aria-label={title[p]+" 刷新周期"} value={c[p+"hours"] ?? (c[p+"auto"]===false ? 0 : 3)}
                  onChange={e => option(p+"hours",Number(e.target.value))}>
                  {[1,2,3].map(n => <option key={n} value={n}>每 {n} 小时</option>)}
                  <option value={0}>关闭</option>
                </select></td>
                <td>
                <input
                  key={c[p + "limit"]}
                  type="number"
                  min="1"
                  max="50000"
                  defaultValue={c[p + "limit"] || 5000}
                  onBlur={(e) => {
                    const n = +e.target.value;
                    if (
                      n !== (c[p + "limit"] || 5000) &&
                      (n > (c[p + "limit"] || 5000) ||
                        confirm("校准后将裁剪旧明细，累计统计保留。继续？"))
                    )
                      option(p + "limit", n);
                    else e.target.value = c[p + "limit"] || 5000;
                  }}
                />{" "}
                条</td>
              </tr>))}</tbody></table></div>
            <div className="syncRules">
            <label><span>已同步 ID 更新规则 <Hint text="首次同步全部记录。之后可只更新近期记录。"/></span>
              <select value={c.syncAllHistory ? "all" : "window"}
                onChange={e => option("syncAllHistory", e.target.value === "all")}>
                <option value="window">根据时间和条数查询</option>
                <option value="all">更新全部历史记录</option>
              </select>
            </label>
            {!c.syncAllHistory && <div className="row">
              {([["syncDays","回查时间",30,180,"天",30],["syncCount","回查条数",300,5000,"条",1000]] as const).map(([key,label,min,max,unit,initial]) =>
                <label key={key}>{label}
                  <input key={c[key] ?? initial} type="number" min={min} max={max} step={1}
                    defaultValue={c[key] ?? initial}
                    onKeyDown={e => {if(e.key==="Enter") e.currentTarget.blur();}}
                    onBlur={e => {
                      const el=e.currentTarget;
                      if (!el.value || !el.validity.valid) {
                        el.value=String(c[key] ?? initial);
                        notice(label+"请输入 "+min+" 至 "+max+" 的整数");
                      } else if (+el.value !== (c[key] ?? initial)) option(key,+el.value);
                    }}/>
                  {unit}<Hint text={min+"–"+max+" "+unit}/>
                </label>)}
            </div>}
            </div>
          </section>
        </>
      )}
      {tab === "templates" && (
        <>
          <section>
            <h2>模板仓库</h2>
            <Hint text="切换目录不会移动模板。"/>
            {!c.repo && <p>尚未指定目录</p>}
            {c.repo && (
              <p style={{ overflowWrap: "anywhere" }}>当前仓库　{c.repo}</p>
            )}
            <button onClick={() => go("repo")}>
              {c.repo ? "打开模板仓库" : "指定本地目录"}
            </button>
          </section>
        </>
      )}
      {tab === "pluginSettings" && (
        <>
          <section>
            <h2>插件</h2>
            <div className="prefGroup"><strong>侧栏入口</strong><div>
              {check("pin", "固定 CF 抽题到侧栏")}
              <Hint text="在侧栏显示抽题入口。"/>
            </div></div>
            <div className="prefGroup"><strong>运行环境</strong><div>
              <span className="softTag">{runtime?.exe ? "自定义" : "内置"} · {runtime?.env || "等待环境信息"}</span>{" "}
              <button onClick={() => go("plugins", "picker")}>管理运行环境</button>
              <Hint text="在抽题页底部切换 Python。"/>
            </div></div>
            <div className="prefGroup"><strong>日志与目录</strong><div><div className="row">
              <button onClick={async () => L(await hub.logs())}>
                查看日志
              </button>
              <button onClick={() => hub.openLogs()}>打开目录</button>
              <button className="clearLogs"
                onClick={async () => {
                  if (confirm("准备清空日志？")) {
                    await hub.clearLogs();
                    L(await hub.logs());
                  }
                }}
              >
                清空日志
              </button>
            </div>
              <Hint text="清空后无法恢复日志。"/>
              {logs ? <LogView text={logs}/> : logs === "" && <p role="status">暂无日志</p>}
            </div></div>
          </section>
        </>
      )}
      {tab === "credits" && (
        <>
          <section>
            <h2>组件与来源</h2>
            <p>界面　React 19 · Lucide · highlight.js</p>
            <p>运行环境　Electron 41 · SQLite · CPython 3.12 · requests · adm-zip</p>
            <p>数据　Codeforces · AtCoder · AtCoder Problems · 牛客竞赛</p>
            <small>抽题算法改编自 s7win99/cf-random-picker。</small>
          </section>
        </>
      )}
    </div>
  );
}
function Plugins() {
  const { config, option, go } = useHub();
  return (
    <>
      <section>
        <h2 className="pluginTitle"><Shuffle />随机抽题 <small>CF Random Picker</small>
          <button className="primary" onClick={() => go("plugins", "picker")}>打开抽题</button>
        </h2>
        <p>按比赛日期、难度和算法标签随机选题，排除名单中任一人已通过的题。</p>
        <div className="row">
          <label>
            <input
              type="checkbox"
              checked={!!config.pin}
              onChange={(e) => option("pin", e.target.checked)}
            />
            固定到侧栏
          </label>
        </div>
      </section>
    </>
  );
}
import hljs from "highlight.js/lib/core";
import cpp from "highlight.js/lib/languages/cpp";
import python from "highlight.js/lib/languages/python";
import markdown from "highlight.js/lib/languages/markdown";
hljs.registerLanguage("cpp", cpp);
hljs.registerLanguage("python", python);
hljs.registerLanguage("markdown", markdown);
function Code({ text, name }) {
  const language = /\.(cpp|h|cc|hpp)$/i.test(name)
    ? "cpp"
    : name.endsWith(".py")
      ? "python"
      : name.endsWith(".md")
        ? "markdown"
        : null;
  const content =
    language && text.length < 300000
      ? hljs.highlight(text, { language }).value
      : null;
  return (
    <div className="code">
      <pre>
        {text
          .split("\n")
          .map((_, i) => i + 1)
          .join("\n")}
      </pre>
      {content ? (
        <pre dangerouslySetInnerHTML={{ __html: content }} />
      ) : (
        <pre>{text}</pre>
      )}
    </div>
  );
}
function Repo() {
  const { refreshPreferences } = useHub();
  const [treeHidden, hideTree] = state(false);
  const [root, R] = state<any>({}),
    [files, L] = state<any[]>([]),
    [search, Q] = state(""),
    [open, O] = state<string[]>([]),
    [file, F] = state<any>(null),
    [editing, E] = state(false),
    [text, T] = state(""),
    [error, err] = state(""),
    [action, A] = state(""),
    [target, J] = state(""),
    [selected, S] = state(""),
    [pending, H] = state<any>(null),
    [draftBusy, setDraftBusy] = state(false);
  const dirty = editing && text !== file?.content;
  effect(() => {
    hub.draft(dirty);
  }, [dirty]);
  effect(
    () =>
      hub.subscribe((type) => {
        if (type === "quit")
          H(
            (old: any) =>
              old || {
                run: async () => {
                  await hub.draft(false);
                  await hub.quit();
                },
              },
          );
      }),
    [],
  );
  effect(() => {
    hub.choose(false).then(R);
  }, []);
  async function list() {
    if (!root.path) return;
    const all: any[] = [];
    async function add(dir) {
      for (const entry of await hub.tree(root.token, dir, search)) {
        all.push(entry);
        if (!search && entry.dir && open.includes(entry.rel))
          await add(entry.rel);
      }
    }
    try {
      await add("");
      L(all);
      err("");
    } catch (e) {
      err(String(e));
      L([]);
    }
  }
  effect(() => {
    list();
  }, [root, open, search]);
  function guard(run) {
    if (dirty) H({ run });
    else {
      E(false);
      run();
    }
  }
  async function load(rel) {
    const m = await hub.read(root.token, rel);
    F({ ...m, rel });
    T(m.content);
    E(false);
    S(rel);
    A("");
    err("");
  }
  async function save(as = "") {
    try {
      await hub.save(root.token, file.rel, text, file.stamp, as);
      await load(as || file.rel);
      await list();
      notice("已保存");
      return true;
    } catch (e) {
      err(String(e));
      return false;
    }
  }
  function choose() {
    guard(async () => {
      const next = await hub.choose(true);
      if (next.token !== root.token) {
        F(null);
        S("");
        O([]);
        Q("");
        A("");
        R(next);
        await refreshPreferences();
      }
    });
  }
  async function manage() {
    await hub.manage(
      root.token,
      action,
      action === "move" ? selected : target,
      target,
    );
    A("");
    S("");
    F(null);
    list();
  }
  return (
    <>
      <h1>
        模板仓库
        {root.path && <button onClick={choose}><Folder />切换仓库</button>}
      </h1>
      {!root.path ? (
        <section className="repoEmpty">
          <FolderCode /><h2>还没有指定模板目录</h2>
          <p>模板文件保留在本地原处，不会同步到竞赛平台。</p>
          <button className="primary" onClick={choose}>选择或新建文件夹</button>
        </section>
      ) : (
        <>
          <div className="row">
            {root.path}
            <span className="spacer" />
            <button onClick={list}>刷新</button>
            <button
              onClick={async () => {
                if (await hub.exportZip(root.token)) notice("ZIP 导出成功");
              }}
            >
              导出 ZIP
            </button>
          </div>
          <div className="row">
            <button
              aria-controls="repo-files"
              aria-expanded={!treeHidden}
              onClick={() => hideTree((v) => !v)}
            >
              {treeHidden ? <PanelLeftOpen /> : <PanelLeftClose />}
              {treeHidden ? "展开文件栏" : "收起文件栏"}
            </button>
            {[
              ["file", "新建文件"],
              ["folder", "新建目录"],
              ["move", "重命名 / 移动"],
            ].map(([k, l]) => (
              <button
                disabled={k === "move" && !selected}
                key={k}
                onClick={() =>
                  guard(() => {
                    A(k);
                    J(k === "move" ? selected : "");
                  })
                }
              >
                {l}
              </button>
            ))}
            <button
              disabled={!selected}
              onClick={() =>
                guard(async () => {
                  await hub.manage(root.token, "delete", selected);
                  F(null);
                  S("");
                  list();
                })
              }
            >
              移入回收站
            </button>
          </div>
          {action && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (action === "copy") save(target).then((ok) => ok && A(""));
                else manage();
              }}
            >
              <input
                autoFocus
                required
                placeholder="相对路径，如 图论/最短路.cpp"
                value={target}
                onChange={(e) => J(e.target.value)}
              />
              <button>确认</button>
              <button type="button" onClick={() => A("")}>
                取消
              </button>
            </form>
          )}
          {error && (
            <p>
              {error.replace(/^.*Error: /, "")}{" "}
              {file && (
                <>
                  <button onClick={() => guard(() => load(file.rel))}>
                    重载磁盘版本
                  </button>
                  <button
                    onClick={() => {
                      A("copy");
                      J("");
                    }}
                  >
                    另存为
                  </button>
                  <button onClick={() => err("")}>取消</button>
                </>
              )}
            </p>
          )}
          <div className={treeHidden ? "repo repoWide" : "repo"}>
            <section id="repo-files" hidden={treeHidden}>
              <input
                type="search"
                placeholder="查找文件和目录"
                value={search}
                onChange={(e) => Q(e.target.value)}
              />
              {files.map((f) => (
                <button
                  title={f.rel}
                  key={f.rel}
                  disabled={f.link}
                  className={selected === f.rel ? "chosen" : ""}
                  style={{
                    paddingLeft: search ? 6 : f.rel.split("/").length * 10,
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    if (!f.dir) hub.manage(root.token, "open", f.rel);
                  }}
                  onClick={() => {
                    if (f.dir) {
                      S(f.rel);
                      O(
                        open.includes(f.rel)
                          ? open.filter((x) => x !== f.rel)
                          : [...open, f.rel],
                      );
                    } else guard(() => load(f.rel));
                  }}
                >
                  {f.dir ? <Folder /> : <FileCode />}
                  {search ? f.rel : f.name}
                </button>
              ))}
            </section>
            <section>
              {!file ? (
                <div className="empty">
                  <FileCode />
                  {treeHidden ? (
                    <button onClick={() => hideTree(false)}>
                      展开文件栏并选择文件
                    </button>
                  ) : (
                    "从左侧选择文件以只读方式查看"
                  )}
                </div>
              ) : (
                <>
                  <div className="row">
                    {file.rel} · {editing ? "编辑中" : "只读"}{" "}
                    <span className="spacer" />
                    {editing ? (
                      <>
                        <button className="primary" onClick={() => save()}>
                          保存
                        </button>
                        <button
                          onClick={() => {
                            if (!dirty || confirm("放弃改动？")) {
                              T(file.content);
                              E(false);
                            }
                          }}
                        >
                          取消
                        </button>
                      </>
                    ) : (
                      <button disabled={file.readonly} onClick={() => E(true)}>
                        编辑
                      </button>
                    )}
                  </div>
                  {file.readonly && <p>编码或换行无法安全还原，已禁用编辑。</p>}
                  {editing ? (
                    <textarea
                      autoFocus
                      spellCheck={false}
                      value={text}
                      onChange={(e) => T(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.ctrlKey && e.key === "s") {
                          e.preventDefault();
                          save();
                        }
                      }}
                    />
                  ) : (
                    <Code text={file.content} name={file.rel} />
                  )}
                </>
              )}
            </section>
          </div>
        </>
      )}
      {pending &&
        createPortal(
          <div
            className="overlay"
            role="presentation"
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                if (!draftBusy) {
                  H(null);
                  err("");
                }
                return;
              }
              if (e.key !== "Tab") return;
              const items = Array.from(
                e.currentTarget.querySelectorAll<HTMLButtonElement>(
                  "button:not(:disabled)",
                ),
              );
              if (!items.length) return;
              const first = items[0],
                last = items[items.length - 1];
              if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
              } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
              }
            }}
          >
            <section
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="draft-dialog-title"
              aria-describedby="draft-dialog-description"
            >
              <h2 id="draft-dialog-title">保存 {file.rel} 的更改？</h2>
              <p id="draft-dialog-description">
                草稿尚未保存。退出前请选择保存、放弃或返回编辑。保存失败或文件已被修改时不会退出。
              </p>
              {error && (
                <p className="form-error" role="alert">
                  {error.replace(/^.*?Error: /, "")}
                </p>
              )}
              <div className="row">
                <button
                  autoFocus
                  disabled={draftBusy}
                  onClick={() => {
                    H(null);
                    err("");
                  }}
                >
                  返回
                </button>
                <button
                  disabled={draftBusy}
                  onClick={async () => {
                    if (draftBusy) return;
                    setDraftBusy(true);
                    try {
                      H(null);
                      err("");
                      E(false);
                      T(file.content);
                      await pending.run();
                    } finally {
                      setDraftBusy(false);
                    }
                  }}
                >
                  放弃并退出
                </button>
                <button
                  className="primary"
                  disabled={draftBusy}
                  onClick={async () => {
                    if (draftBusy) return;
                    setDraftBusy(true);
                    try {
                      if (await save()) {
                        H(null);
                        await pending.run();
                      }
                    } finally {
                      setDraftBusy(false);
                    }
                  }}
                >
                  {draftBusy ? "正在处理…" : "保存并退出"}
                </button>
              </div>
            </section>
          </div>,
          document.body,
        )}
    </>
  );
}
function Picker() {
  const [allTags, showTags] = state(false);
  const { go } = useHub(),
    [x, X] = state<any>(null),
    [p, P] = state<any>({ tags: [] }),
    [name, N] = state(""),
    [edit, E] = state<any>(null),
    [del, D] = state(""),
    [search, Q] = state(""),
    [undo, U] = state<any>(null);
  async function refresh() {
    const next = await hub.picker();
    X(next);
    U(next.undo);
  }
  effect(() => {
    hub.picker().then((r) => {
      X(r);
      P(r.params);
      U(r.undo);
      if (!r.tags.length && !r.busy) hub.draw("tags");
      else if (r.busy && !r.tags.length && r.status === "准备中") {
        const off = hub.subscribe(async (t) => {
          if (t === "picker" && !(await hub.picker()).busy) {
            off();
            hub.draw("tags");
          }
        });
      }
    });
    return hub.subscribe((t) => {
      if (t === "picker") refresh();
    });
  }, []);
  effect(() => {
    if (undo) {
      const t = setTimeout(() => U(null), undo.until - Date.now());
      return () => clearTimeout(t);
    }
  }, [undo]);
  if (!x) return <section>正在读取配置…</section>;
  const busy = x.busy,
    b = x.batch;
  function set(k, v) {
    const next = { ...p, [k]: v };
    P(next);
    hub.parameters(next);
  }
  function field(k, label, type = "text") {
    return (
      <label>
        {label}
        <input
          type={type}
          value={p[k] ?? ""}
          onChange={(e) => set(k, e.target.value)}
        />
      </label>
    );
  }
  let reason = "";
  const integer = (n) => /^\d+$/.test(n) && Number.isSafeInteger(+n);
  if (!integer(p.min) || !integer(p.max) || +p.min > +p.max)
    reason = "请填写非负整数 Rating 区间，下限不得高于上限";
  else if (!integer(p.count) || +p.count < 1 || +p.count > 10)
    reason = "请填写 1 到 10 的数量";
  else if (!p.years) reason = "请指定比赛时间";
  else if (
    p.years === "custom" &&
    (!p.start || !p.end || p.end < p.start || p.end > date())
  )
    reason = "请选择有效日期，结束日不能晚于今天";
  else if (p.tags.some((t) => !x.tags.includes(t)))
    reason = "存在未知标签，请清空或重载题库";
  else if (p.tags.length && !p.mode) reason = "请选择标签逻辑";
  const missing = [
    reason,
    !x.users.length && "请添加 Handle",
    !x.env && "请检查 Python",
  ]
    .filter(Boolean)
    .join(" · ");
  const tagQuery = search.trim().toLowerCase();
  const tags = Array.from(new Set<string>([...p.tags, ...x.tags]))
    .filter(
      (t) =>
        p.tags.includes(t) ||
        tagLabel(t).toLowerCase().includes(tagQuery) ||
        t.toLowerCase().includes(tagQuery),
    )
    .sort((a, b) => tagLabel(a).localeCompare(tagLabel(b), "zh-Hans-CN"));
  function begin(old) {
    N(old);
    E(old);
    D("");
  }
  function reset() {
    E(null);
    N("");
  }
  const form = (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!name) {
          reset();
          return;
        }
        await hub.member(edit, name);
        reset();
      }}
    >
      <input
        autoFocus
        disabled={busy}
        value={name}
        placeholder="Codeforces Handle"
        onKeyDown={(e) => {
          if (e.key === "Escape") reset();
        }}
        onBlur={() => {
          if (!name.trim()) reset();
        }}
        onChange={(e) => N(e.target.value)}
      />
      <button disabled={busy}>验证</button>
      <button type="button" onClick={reset}>
        取消
      </button>
    </form>
  );
  return (
    <>
      <section>
        <h2>
          随机抽题 <small>CF Random Picker · 条件自动保存</small>
          <button onClick={() => hub.openFloat()}>
            <PanelsTopLeft />
            打开抽题浮窗
          </button>
        </h2>
        <fieldset disabled={busy}>
          <div className="pickerFields">
            {field("min", "最低 Rating")}
            {field("max", "最高 Rating")}
            {field("count", "数量")}
            <label>
              比赛开始时间
              <select
                value={p.years || ""}
                onChange={(e) => set("years", e.target.value)}
              >
                <option value="">选择时间</option>
                {[1, 2, 3, 5].map((n) => (
                  <option key={n} value={n}>
                    最近 {n} 年
                  </option>
                ))}
                <option value="custom">自定义</option>
              </select>
            </label>
            {p.years === "custom" && (
              <>
                {field("start", "开始", "date")}
                {field("end", "截至", "date")}
              </>
            )}
          </div>
          <div className="row">
            <input
              type="search"
              placeholder="搜索中文标签"
              title="可搜索中文标签或英文原标签"
              value={search}
              onChange={(e) => Q(e.target.value)}
            />
            <select
              value={p.mode || ""}
              disabled={!p.tags.length}
              onChange={(e) => set("mode", e.target.value)}
            >
              <option value="">标签逻辑</option>
              <option value="all">AND · 全部</option>
              <option value="any">OR · 任一</option>
            </select>
            <button onClick={() => set("tags", [])}>清空标签</button>
            <button onClick={() => hub.draw("tags")}>加载标签</button>
          </div>
          <div className="tags">
            {tags.filter(t => allTags || tagQuery || p.tags.includes(t) ||
              ["math","greedy","dp","implementation","graphs","data structures","binary search","strings","constructive algorithms","number theory","sortings","two pointers"].includes(t)).map((t) => (
              <button
                aria-pressed={p.tags.includes(t)}
                key={t}
                title={`Codeforces 标签：${t}`}
                onClick={() =>
                  set(
                    "tags",
                    p.tags.includes(t)
                      ? p.tags.filter((a) => a !== t)
                      : [...p.tags, t],
                  )
                }
              >
                {tagLabel(t)}
              </button>
            ))}
          </div>
          {!tagQuery && tags.length > 0 && <button type="button" aria-expanded={allTags}
            onClick={() => showTags(!allTags)}>{allTags ? "收起标签" : "展开全部标签 ("+tags.length+")"}</button>}
        </fieldset>
        {reason && <small>{reason}</small>}
      </section>
      <section>
        <h2>
          排除已通过题目的用户 <span className="spacer" />
          <button
            disabled={busy || !x.users.length}
            onClick={() => hub.draw("refresh")}
          >
            刷新全部用户
          </button>
          <button title="添加 Handle" disabled={busy} onClick={() => begin("")}>
            <Plus />
          </button>
        </h2>
        {!!x.needsResync?.length && (
          <p className="pending-notice" role="status">
            旧 AC 缓存已隔离：
            {x.needsResync.join("、")}
            的旧集合仅保留作核对，完整性不足，尚未当作可用 AC，也不会被当成“零
            AC”。请重新添加该 Handle 并完成在线同步后再抽题。
          </p>
        )}
        {x.users.map((u) => (
          <div className="row" key={u.name}>
            {edit === u.name ? (
              form
            ) : (
              <>
                <b>{u.name}</b>
                <small>
                  {u.error || "已同步"} · {time(u.at)}
                </small>
                <span className="spacer" />
                {del === u.name ? (
                  <>
                    <span>确认移除 {u.name}？</span>
                    <button
                      disabled={busy}
                      onClick={() => {
                        hub.member(u.name, null);
                        D("");
                      }}
                    >
                      确定
                    </button>
                    <button onClick={() => D("")}>取消</button>
                  </>
                ) : (
                  <>
                    <button
                      disabled={busy}
                      onClick={() => hub.draw("refresh", u.name)}
                    >
                      刷新
                    </button>
                    <button disabled={busy} onClick={() => begin(u.name)}>
                      修改
                    </button>
                    <button disabled={busy} onClick={() => D(u.name)}>
                      移除
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        ))}
        {edit === ""
          ? form
          : !x.users.length && (
              <p>点击右上角的 ＋ 添加用户。主账号需单独加入。</p>
            )}
      </section>
      <section>
        <h2>
          随机抽题
          {busy ? (
            <button onClick={() => hub.draw("cancel")}>取消任务</button>
          ) : (
            <button
              className="primary"
              disabled={!!missing || edit !== null}
              onClick={() => hub.draw("draw")}
            >
              <Shuffle />
              开始抽题
            </button>
          )}
        </h2>
        {missing && <p>{missing}</p>}
        <div className="row" aria-live="polite">
          {x.busy && <RefreshCw className="working" />}
          {x.status}
        </div>
        {b && (
          <>
            <div className="row">
              {time(b.at)} · 现有 {b.items.length} 题 · 请求 {b.requested} 题{" "}
              <span className="spacer" />
              <label>
                <input
                  type="checkbox"
                  checked={!!p.hidden}
                  onChange={(e) => set("hidden", e.target.checked)}
                  disabled={busy}
                />
                隐藏题目标签
              </label>
              <button
                onClick={async () => {
                  if (confirm("清空当前批次？")) {
                    await hub.clear(b.id);
                    refresh();
                  }
                }}
              >
                清空本批
              </button>
            </div>
            {b.items.map((r, i) => {
              const id = r.contestId + "/" + r.index;
              return (
                <div className="row" key={id}>
                  {i + 1}.{" "}
                  <Problem
                    r={{
                      p: "CF",
                      problem: id,
                      name: r.contestId + r.index + " · " + r.name,
                    }}
                  />
                  <b>{r.rating}</b>
                  {!p.hidden &&
                    r.tags.map((t) => (
                      <small key={t} title={`Codeforces 标签：${t}`}>
                        {tagLabel(t)}
                      </small>
                    ))}
                  <span className="spacer" />
                  <button
                    title="删除此题"
                    onClick={async () => {
                      await hub.remove(b.id, id);
                      refresh();
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              );
            })}
            {undo && (
              <button
                onClick={async () => {
                  await hub.undo(b.id, undo.key);
                  refresh();
                }}
              >
                <Undo2 />
                撤销删除 {undo.key}
              </button>
            )}
          </>
        )}
      </section>
      <section>
        <h2>运行环境</h2>
        <span className="softTag">{x.env || "环境不可用"} · {x.exe || "内置解释器"}</span>
        <div className="row">
          <button disabled={busy} onClick={() => hub.python(true)}>
            选择 Python
          </button>
          <button disabled={busy} onClick={() => hub.python(false)}>
            使用内置
          </button>
          <button disabled={busy} onClick={() => hub.draw("probe")}>
            重新检查
          </button>
          <button
            disabled={busy}
            onClick={async () => {
              const n = await hub.migrate();
              if (n != null)
                notice(
                  n
                    ? `已隔离 ${n} 个旧 AC 缓存；它们缺少现行完整性证明，请重新添加对应 Handle 并在线同步。`
                    : "旧比赛缓存已校验；没有可导入的旧 AC 集合。",
                );
            }}
          >
            从旧目录读取缓存
          </button>
        </div>
      </section>
    </>
  );
}
createRoot(document.getElementById("root")).render(
  location.hash === "#float" ? <FloatPicker /> : <App />,
);
function FloatPicker() {
  const [data, setData] = state<any>(null),
    [expanded, expand] = state(false),
    [ask, confirmBatch] = state(""),
    [error, report] = state("");
  const batch = data?.batch,
    items = batch?.items || [],
    undo = data?.undo;
  function collapse() {
    expand(false);
    confirmBatch("");
  }
  effect(() => {
    document.title = "CF 抽题";
    const size = new ResizeObserver(([entry]) =>
      hub.floatHeight(entry.contentRect.height),
    );
    size.observe(document.getElementById("root"));
    const theme = (v) =>
      (document.documentElement.dataset.theme = v || "system");
    hub.preferences().then((p) => theme(p.theme));
    const refresh = () => hub.picker().then(setData);
    const off = hub.subscribe((type, v) => {
      if (type === "picker") refresh();
      if (type === "theme") theme(v);
    });
    refresh();
    window.addEventListener("blur", collapse);
    const warn = (e: any) => report(e.detail);
    window.addEventListener("notice", warn);
    return () => {
      size.disconnect();
      off();
      window.removeEventListener("blur", collapse);
      window.removeEventListener("notice", warn);
    };
  }, []);
  effect(collapse, [batch?.id]);
  effect(() => {
    if (items.length <= 2) expand(false);
  }, [items.length]);
  effect(() => {
    if (undo) {
      const t = setTimeout(
        () => hub.picker().then(setData),
        Math.max(0, undo.until - Date.now() + 30),
      );
      return () => clearTimeout(t);
    }
  }, [undo]);
  if (!data) return null;
  const hint = !data.users.length
    ? "请在更多设置选项中添加 Handle"
    : !data.env
      ? "请检查 Python 环境"
      : !data.params.count
        ? "请先设置抽题条件"
        : "";
  const status = error || (data.busy ? data.status : hint || data.status);
  return (
    <div
      className="cfFloat"
      onMouseLeave={collapse}
      onKeyDown={(e) => {
        if (e.key === "Escape") collapse();
      }}
    >
      <div className="cfHead">
        <Shuffle size={17} />
        <strong>CF 抽题</strong>
        <span>本批 {items.length} 题</span>
        <button title="关闭浮窗" onClick={() => hub.closeFloat()}>
          <CloseIcon />
        </button>
      </div>
      <div className="cfActions">
        <button
          className="primary"
          disabled={data.busy || !!hint}
          onClick={() => {
            report("");
            collapse();
            hub.draw("draw");
          }}
        >
          {data.busy ? <RefreshCw className="working" /> : <Shuffle />}
          {data.busy ? "任务进行中" : "一键抽题"}
        </button>
        <button
          onClick={() => {
            collapse();
            hub.pickerSettings();
          }}
        >
          <SlidersHorizontal />
          更多设置选项
        </button>
      </div>
      {status && (
        <div className="cfStatus" role="status" title={status}>
          {status}
        </div>
      )}
      {!items.length && (
        <div className="cfEmpty">暂无题目 · 抽取后在这里查看</div>
      )}
      <div className="cfList">
        {items.slice(0, expanded ? items.length : 2).map((r) => {
          const key = r.contestId + "/" + r.index;
          return (
            <div key={key} className="cfItem">
              <button title={r.name} onClick={() => hub.problem("CF", key)}>
                <strong>
                  {r.contestId}
                  {r.index}
                </strong>
                <span>{r.name}</span>
              </button>
              <b>{r.rating}</b>
              <button
                title="删除此题"
                disabled={data.busy}
                onClick={() => {
                  confirmBatch("");
                  hub.remove(batch.id, key);
                }}
              >
                <Trash2 />
              </button>
            </div>
          );
        })}
      </div>
      {(batch || undo) && (
        <div className="cfFoot">
          {ask === batch?.id ? (
            <>
              <span>清空当前批次？</span>
              <button onClick={() => confirmBatch("")}>取消</button>
              <button
                disabled={data.busy}
                onClick={() => {
                  hub.clear(batch.id);
                  collapse();
                }}
              >
                确定清空
              </button>
            </>
          ) : (
            <>
              {items.length > 2 && (
                <button onClick={() => expand(!expanded)}>
                  {expanded ? "收起" : "更多 (" + (items.length - 2) + ")"}
                  <ChevronDown
                    style={{ transform: expanded ? "rotate(180deg)" : "" }}
                  />
                </button>
              )}
              {undo && (
                <button
                  title={undo.key}
                  onClick={() => hub.undo(batch.id, undo.key)}
                >
                  <Undo2 />
                  撤销删除
                </button>
              )}
              <button
                disabled={data.busy}
                onClick={() => confirmBatch(batch.id)}
              >
                清空本批
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
import { ReleaseNotes } from "./release-notes";
function VersionPanel(){
 const {config,option}=useHub();
 const [saving,setSaving]=state(false);
 const [saveError,setSaveError]=state("");
 async function changeStartup(value:boolean){
   setSaving(true);
   setSaveError("");
   try { await option("updateOnStart",value); }
   catch { setSaveError("保存失败，请重试"); }
   finally { setSaving(false); }
 }
 const [s,set]=state<any>({stage:"idle"});
 effect(()=>{
 const off=hub.subscribe((key,value)=>{if(key==="updater")set(value)});
 hub.updateStatus().then(set);
 return off
 },[]);
 const busy=["downloading","checking","verifying","installing","ready"].includes(s.stage);
 const mb=(n:number)=>(n/1048576).toFixed(1);
 const labels={idle:"尚未检查",checking:"正在查询 GitHub…",latest:"已是最新版本",older:"该渠道版本较低，不会自动降级",empty:"暂无预览版",available:"发现新版本",downloading:"正在下载",verifying:"正在校验 SHA-256…",ready:"下载完成，SHA-256 校验通过",cancelled:"下载已取消",failed:"操作失败",installing:"准备退出并安装…"};
 return <>
 <section className="versionCard"><img src="assets/icon.png" alt="" width="64" height="64"/><div><h2>XCPC Hub <span className="softTag">v{__APP_VERSION__}</span> <span className="softTag">{__APP_VERSION__.includes("-")?"预览版":"正式版"}</span></h2><p>算法竞赛训练、赛程追踪与本地模板管理</p></div></section>
 <section className="hubUpdate">
 <h2>软件更新</h2>
 {__APP_VERSION__.includes("-")?<small>当前为预览版，请手动检查更新。</small>:<>
 <label className="updatePreference">
 <span><strong>启动时检查正式版更新</strong><small>有新正式版时在应用内提醒。关闭后，仍会每 24 小时检查一次。</small></span>
 <input type="checkbox" role="switch" aria-label="启动时检查正式版更新" checked={config.updateOnStart !== false} disabled={saving} onChange={e=>changeStartup(e.target.checked)}/>
 </label>
 {saveError&&<small role="alert">{saveError}</small>}
 </>}
 <div><button disabled={busy} onClick={()=>hub.updateCheck("stable")}>检查正式版更新</button>
 <button disabled={busy} onClick={()=>hub.updateCheck("beta")}>检查预览版</button>
 <button onClick={()=>hub.updateOpenRelease(s.id)}>打开发布页 ↗</button></div>
 <article aria-live="polite">
 <strong>{s.channel?(s.channel==="beta"?"预览版 · ":"正式版 · "):""}{labels[s.stage]} {s.version&&" v"+s.version}</strong>
 {s.time&&<small>上次检查 {time(s.time)}</small>}
 {s.message&&<p>{s.message}</p>}
 {s.notes&&<details key={s.time} open={s.channel==="stable"}><summary>更新说明 {s.date&&new Date(s.date).toLocaleDateString()}</summary><ReleaseNotes source={s.notes}/></details>}
 {s.stage==="downloading"&&s.total>0&&<><progress value={s.size} max={s.total}/><small>{Math.floor(s.size*100/s.total)}%　{mb(s.size)} / {mb(s.total)} MB　{mb(s.speed)} MB/s</small></>}
 <div>
 {s.id&&["available","failed","cancelled"].includes(s.stage)&&<button className="primary" onClick={()=>hub.updateDownload(s.id)}>{s.stage==="available"?"下载更新":"重新下载"}</button>}
 {["downloading","verifying"].includes(s.stage)&&<button onClick={()=>hub.updateCancel()}>取消下载</button>}
 {s.stage==="ready"&&<><button className="primary" onClick={()=>hub.updateInstall()}>立即安装</button><button onClick={()=>hub.updateDiscard()}>删除下载</button><small>可在本次运行期间稍后安装。退出时清理下载。</small></>}
 </div></article>
 </section></>
}
