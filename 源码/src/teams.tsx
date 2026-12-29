import { useEffect as effect, useState as state, useRef } from "react";

import "./teams.css";
const hub = (window as any).hub,
  ps = ["CF", "AT", "NC"],
  names = { CF: "Codeforces", AT: "AtCoder", NC: "牛客" };
const key = (m, p) =>
  p + ":" + (p === "AT" ? m.handles[p] : m.handles[p]?.toLowerCase());
const day = (x) => new Date(x).toLocaleDateString("sv-SE");
export function stamp(x) {
  if (!x) return "—";
  const d = new Date(x);
  const two = n => String(n).padStart(2,"0");
  return d.getFullYear()+"."+two(d.getMonth()+1)+"."+two(d.getDate())+" "+two(d.getHours())+":"+two(d.getMinutes());
}
function accountStatus(a) {
  const task = a?.task ?? a?.state;
  const detail = task === "已取消" ? "已取消" : a?.state;
  return [a?.success && stamp(a.success), detail !== "已更新" && detail].filter(Boolean).join(" · ") || "待同步";
}
function relativeTime(at) {
  if (!at) return "尚未同步";
  const n = Math.floor((Date.now()-at)/60000);
  return n < 1 ? "刚刚" : n < 60 ? n+" 分钟前" : n < 1440 ? Math.floor(n/60)+" 小时前" : Math.floor(n/1440)+" 天前";
}
function SyncInfo({at, children}) {
  return <details className="syncInfo">
    <summary>{at ? "同步 " : ""}{relativeTime(at)} <span /></summary>
    {children}
  </details>;
}
function tier(score, band) {
  if (score == null) return <small>暂无评分</small>;
  return <span className="tmTier" style={{"--level":band?.[2] || "var(--muted)"} as any}>
    {score} · {band?.[1] || "未分段"}
  </span>;
}
function passed(c) {
  return <strong className="tmPassed">{c.passed ?? "—"}/{c.taskCount ?? "—"}</strong>;
}
function verdict(r) {
  return <strong className={"tmResult " + (r.verdict === "AC" ? "ok" : "other")}>
    {r.verdict}{r.first && " · 首次通过"}
  </strong>;
}
function ago(n) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - n + 1);
  return +d;
}
const plus = (x) => x == null ? "—" : (
  <span className={x > 0 ? "ratingGain" : x < 0 ? "ratingLoss" : ""}>
    {x > 0 ? "+" : ""}{x}
  </span>
);
export function RatingTip({ c, x, y, label = "" }) {
  return (
    <div className="ratingTip" role="tooltip" style={{
      left: x + "%", top: y + "%",
      transform: "translate(" + (x > 50 ? "-100%" : "0") + "," + (y > 50 ? "-100%" : "0") + ")"
    }}>
      <strong>{label}{c.name || "比赛记录"}</strong>
      <div>{stamp(c.at)}{c.rank != null && " · 第 " + c.rank + " 名"}</div>
      <div>Rating {c.old ?? "—"} → {c.rating}　{plus(c.old == null ? null : c.rating - c.old)}</div>
    </div>
  );
}
function table(headers, rows) {
  return (
    <div className="tmScroll">
      <table>
        <thead>
          <tr>
            {headers.map((x) => (
              <th key={x}>{x}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((v, j) => (
                <td key={j}>{v ?? "—"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>当前条件下暂无可显示的记录</p>}
    </div>
  );
}
function parse(text) {
  if (text.trim().startsWith("[")) {
    const a = JSON.parse(text);
    if (!Array.isArray(a)) throw Error("需要 JSON 数组");
    return a.map((r) =>
      Object.fromEntries(
        ["name", ...ps].map((k) => [
          k,
          String(
            r?.[k] ??
              r?.[k.toLowerCase()] ??
              (k === "AT" ? (r?.ATC ?? r?.atc) : "") ??
              "",
          ),
        ]),
      ),
    );
  }
  return text
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .filter((l, i) => i || !/^name[,\t]/i.test(l))
    .map((l) => {
      const cols = l.includes("\t")
        ? l.split("\t")
        : l.includes(",")
          ? l.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
          : l.trim().split(/\s+/);
      if (cols.length > 4) throw Error("每行最多四列");
      const [name, CF, AT, NC] = cols.map((x) =>
        x.trim().replace(/^"|"$/g, "").replace(/""/g, '"'),
      );
      return { name, CF, AT, NC };
    });
}
const blank = { name: "", CF: "", AT: "", NC: "", id: "" };
function Members({ model, change, busy }) {
  const editor = useRef<HTMLDialogElement>(null);
  const [error, setError] = state("");
  function openEditor(m?: any) {
    D(m ? { ...blank, ...m.handles, name: m.name, id: m.id } : blank);
    P(null);
    setError("");
    editor.current?.showModal();
  }
  const [draft, D] = state(blank),
    [text, T] = state(""),
    [preview, P] = state<any>(null),
    [query, Q] = state("");
  async function show(rows) {
    P({ rows, report: await hub.teamChange("preview", "", rows) });
  }

  const people = model.members.filter((m) =>
    [m.name, ...Object.values(m.handles)]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const sync = (id = "", p = "") => hub.teamSync("", id, p);
  return (
    <>
      <section>
        <div className="tmBar">
          <h2>全局成员</h2>
          <button className="primary" onClick={() => openEditor()}>
            添加成员
          </button>
        </div>
        <p>
          至少填写一个平台账号，保存后可在团队管理中组队。平台账号在关联团队间共用。
        </p>
        <dialog className="tmEditor" ref={editor}>
          <h2>{draft.id ? "编辑成员" : "添加成员"}</h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setError("");
              try {
                if (await change(draft.id ? "edit" : "add", draft))
                  editor.current?.close();
              } catch (err) {
                setError(String(err).replace(/^.*Error: /, ""));
              }
            }}
          >
            {["name", ...ps].map((k) => (
              <label key={k}>
                {names[k] || "姓名"}
                <input
                  placeholder={
                    k === "name"
                      ? "留空时使用首个账号"
                      : k === "NC"
                        ? "UID 或主页链接（选填）"
                        : "公开 ID（选填）"
                  }
                  value={draft[k]}
                  onChange={(e) => D({ ...draft, [k]: e.target.value })}
                />
              </label>
            ))}
            <small>
              {draft.id
                ? "请保留至少一个账号。其他关联团队将同步变更。"
                : "至少填写一个平台账号。"}
            </small>
            {error && <p role="alert">{error}</p>}
            <div className="tmBar">
              <button type="button" onClick={() => editor.current.close()}>
                取消
              </button>
              <button type="submit" className="primary">
                {draft.id ? "保存修改" : "确认添加"}
              </button>
            </div>
          </form>
        </dialog>
        <details>
          <summary>批量导入 · 文本 / CSV / JSON</summary>
          <p>
            列顺序为 name,CF,AT,NC，缺失列留空。也可粘贴使用同名字段的 JSON
            数组。预览只检查格式，账号有效性在同步时确认。
          </p>
          <textarea
            placeholder={"name,CF,AT,NC\n成员 A,example_cf,example_at,123456"}
            value={text}
            onChange={(e) => {
              T(e.target.value);
              P(null);
            }}
          />
          <div className="tmBar">
            <input
              type="file"
              accept=".txt,.csv,.json"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) {
                  T(await f.text());
                  P(null);
                }
              }}
            />
            <button onClick={async () => show(parse(text))}>预览导入</button>
          </div>
        </details>
        {preview && (
          <>
            <h3>导入预览</h3>
            {table(
              ["名称", ...ps, "操作"],
              preview.rows.map((r, i) => [
                r.name,
                ...ps.map((p) => r[p]),
                preview.report[i],
              ]),
            )}
            <div className="tmBar">
              <button
                className="primary"
                disabled={preview.report.some((x) => x.startsWith("无效"))}
                onClick={async () => {
                  if (await change("import", preview.rows)) {
                    P(null);
                    D(blank);
                    T("");
                  }
                }}
              >
                确认导入
              </button>
              <button onClick={() => P(null)}>取消</button>
            </div>
          </>
        )}
      </section>
      <section className="tmRoster">
        <div className="tmBar">
          <h2>成员列表 · {people.length}</h2>
          <input
            placeholder="搜索姓名或账号"
            value={query}
            onChange={(e) => Q(e.target.value)}
          />
        </div>
        {!model.members.length && <p>尚无成员，请先添加成员或批量导入。</p>}
        {table(
          ["成员", ...ps, "操作"],
          people.map((m) => [
            m.name,
            ...ps.map((p) => {
              const a = model.states[key(m, p)];
              return (
                m.handles[p] && (
                  <>
                    <div className="tmHandle">{m.handles[p]}</div>
                    <div className="tmSingleSync">
                    <SyncInfo key={m.id+p} at={a?.success}>
                      {accountStatus(a)}{" "}
                      {a?.success && Date.now() - a.success > 604800000
                        ? " · 已过期"
                        : ""}
                    </SyncInfo>
                    <button className="link" disabled={busy}
                      aria-label={m.name + " " + p + " 更新"}
                      onClick={() => sync(m.id, p)}>更新</button>
                    </div>
                  </>
                )
              );
            }),

            <div className="tmMemberActions">
              <button
                disabled={busy || !Object.keys(m.handles).length}
                onClick={() => sync(m.id)}
              >
                全平台更新
              </button>
              <button onClick={() => openEditor(m)}>编辑</button>
              <button
                className="tmDelete"
                onClick={() => change("deleteProfile", m.id)}
              >
                删除
              </button>
            </div>,
          ]),
        )}
      </section>
    </>
  );
}
function Groups({ model, t, people, change, go, bands }) {
  const [view, setView] = state<any>({});
  effect(() => {
    let live = true;
    if (t && !t.archived) hub.teamView(t.id).then(v => { if (live) setView(v); });
    return () => { live = false; };
  }, [model,t]);
  function profile(m,p) {
    if (!m.handles[p]) return "—";
    const x = view[key(m,p)];
    const scores = (x?.contests || []).filter(c => c.rating != null).sort((a,b) => b.at-a.at);
    const main = (p === "NC" ? x?.currentRating : null) ?? scores.find(c => c.kind === "Algorithm")?.rating;
    const heuristic = p === "AT" ? scores.find(c => c.kind === "Heuristic")?.rating : null;
    const badge = n => tier(n,bands[p].filter(b => n >= b[0]).at(-1) || bands[p][0]);
    return <>{m.handles[p]}<div>{badge(main)}</div>
      {heuristic != null && <div>启发式 {badge(heuristic)}</div>}</>;
  }
  const [name, N] = state(""),
    [rename, R] = state(t?.name || ""),
    [existing, E] = state("");
  const available = model.members.filter(
    (m) => !people.some((x) => x.id === m.id),
  );
  return (
    <>
      <section>
        <div className="tmBar">
          <input
            placeholder="新团队名称"
            value={name}
            onChange={(e) => N(e.target.value)}
          />
          <button
            className="primary"
            onClick={async () => {
              if (await change("create", name)) N("");
            }}
          >
            创建团队
          </button>
        </div>
        {t && (
          <div className="tmBar">
            <input
              aria-label="团队名称"
              value={rename}
              onChange={(e) => R(e.target.value)}
            />
            <button onClick={() => change("rename", rename)}>重命名</button>
            <button onClick={() => change("archive")}>
              {t.archived ? "恢复团队" : "停用团队"}
            </button>
            <button className="link tmDelete" onClick={() => change("delete")}>删除团队</button>
          </div>
        )}
      </section>

      {t && !t.archived && (
        <section>
          <h2>
            {t.name} · {people.length} 名成员
          </h2>
          {!!available.length && (
            <div className="tmBar">
              <select value={existing} onChange={(e) => E(e.target.value)}>
                <option value="">从全局档案选择成员</option>
                {available.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <button
                disabled={!existing}
                onClick={async () => {
                  if (await change("join", existing)) E("");
                }}
              >
                加入当前团队
              </button>
            </div>
          )}

          {!model.members.length ? (
            <button onClick={() => go("teams", "members")}>
              前往成员管理添加成员
            </button>
          ) : (
            !available.length && <p>全部成员均已加入。</p>
          )}
          {table(
            ["成员", ...ps, "操作"],
            people.map((m) => [
              m.name,
              ...ps.map((p) => profile(m,p)),
              <button onClick={() => change("leave", m.id)}>移出团队</button>,
            ]),
          )}
        </section>
      )}
    </>
  );
}
function BatchMembers({ t = null as any, people, busy }) {
  const [ids, select] = state<string[]>([]);
  const picked = people.filter(m => ids.includes(m.id)).map(m => m.id);
  const all = picked.length === people.length;
  return (
    <section className="tmBatchPanel">
      <details>
        <summary>{t ? t.name + " · " : ""}批量更新（已选 {picked.length}/{people.length}）</summary>
        <div className="tmBar">
          <button disabled={busy} onClick={() => select(all ? [] : people.map(m => m.id))}>
            {all ? "取消全选" : "全选"}
          </button>
          <small>{t?.archived ? "请先恢复团队" : busy ? "正在后台更新" :
            picked.length ? "已选 " + picked.length + " 人" : "请至少选择一名成员"}</small>
          <button className="primary" disabled={busy || !picked.length || t?.archived}
            onClick={() => hub.teamSync(t?.id || "", picked, "")}>更新所选成员</button>
        </div>
        <div className="tmBatch">
          {people.map(m => (
            <label key={m.id}>
              <input type="checkbox" disabled={busy} checked={ids.includes(m.id)}
                onChange={e => select(e.target.checked ? [...picked, m.id] : picked.filter(id => id !== m.id))} />
              <span>{m.name}</span>
            </label>
          ))}
        </div>
      </details>
    </section>
  );
}
export function TeamPage({ tab, go, Curve, bands }) {
  const [model, M] = state<any>(),
    [prog, G] = state<any>(),
    [message, B] = state(""),
    [selected, S] = state<string | null>(null);
  const [, refreshTime] = state(0);
  effect(() => {
    const timer = setInterval(() => refreshTime(n => n+1), 60000);
    return () => clearInterval(timer);
  }, []);
  async function load() {
    const r = await hub.teamList();
    M(r);
    G(r.progress);
    return r;
  }
  effect(() => {
    load();
    return hub.subscribe((type, x) => {
      if (type === "teamProgress") {
        G(x);
        B("");
      }
      if (type === "teamDone") {
        B(
          (x.cancel ? "已取消" : "同步结束") +
            " · 已处理 " +
            x.done +
            " 个账号，失败或不完整 " +
            x.failed,
        );
        load();
      }
    });
  }, []);
  effect(() => S(null), [tab]);
  if (!model) return <p>正在读取团队档案…</p>;
  const groups = model.teams.filter((t) => tab === "manage" || !t.archived);
  const t = groups.find((x) => x.id === (selected ?? model.last));
  const members = (g) =>
    model.members.filter((m) => g?.links.some((l) => l.id === m.id && !l.left));
  const people = members(t);
  async function change(action, row) {
    const ok = await hub.teamChange(action, t?.id || "", row);
    if (ok) {
      const r = await load();
      if (action === "create") S(r.teams.at(-1).id);
      if (action === "delete") S("");
    }
    return ok;
  }
  return (
    <div className="tm">
      {prog ? (
        <section className="tmBar">
          <progress value={prog.done} max={prog.total} />
          {prog.name} · {prog.p}　{prog.done}/{prog.total} 个账号
          <button onClick={() => hub.teamCancel()}>取消同步</button>
        </section>
      ) : (
        message && <small>{message}</small>
      )}
      {tab === "members" ? (
        <>
          {model.members.length > 0 && <BatchMembers key="global" people={model.members} busy={!!prog} />}
          <Members model={model} busy={!!prog} change={change} />
        </>
      ) : (
        <>
          {(!t || tab === "manage") && (
            <section>
              <h2>我的团队</h2>
              {groups.length ? (
                <div className="tmGroups">
                  {groups.map((g) => (
                    <button
                      key={g.id}
                      data-archived={g.archived || undefined}
                      aria-pressed={g === t}
                      onClick={async () => {
                        if (tab === "data") await hub.teamRemember(g.id);
                        S(g.id);
                        if (tab === "data") M({ ...model, last: g.id });
                      }}
                    >
                      <strong>{g.name}</strong>
                      {g.archived ? <small className="tmArchived">Ⅱ　已停用</small>
                        : <small>{members(g).length} 名成员</small>}
                    </button>
                  ))}
                </div>
              ) : (
                <p>
                  暂无{tab === "manage" ? "" : "启用的"}团队。
                  {tab === "manage" ? (
                    "在下方输入名称创建团队。"
                  ) : (
                    <button onClick={() => go("teams", "manage")}>
                      前往团队管理
                    </button>
                  )}
                </p>
              )}
            </section>
          )}
          {t && !t.archived && people.length > 0 && (
            <BatchMembers key={"batch:" + t.id} t={t} people={people} busy={!!prog} />
          )}
          {tab === "manage" ? (
            <Groups key={"groups:" + (t?.id ?? "")} {...{ model, t, people, change, go, bands }} />
          ) : (
            t && (
              <>
                <div className="tmBar">
                  <button onClick={() => S("")}>← 团队列表</button>
                  <h2>{t.name}</h2>
                </div>
                {people.length ? (
                  <TeamData
                    key={t.id}
                    {...{ model, t, people, Curve, bands }}
                  />
                ) : (
                  <section>
                    暂无在队成员。
                    <button onClick={() => go("teams", "manage")}>
                      前往团队管理
                    </button>
                  </section>
                )}
              </>
            )
          )}
        </>
      )}
    </div>
  );
}

function TeamData({ model, t, people, Curve, bands }) {
  const [tab, T] = state("rating"),
    [result, setResult] = state("all"),
    [view, V] = state<any>({}),
    [mid, M] = state(""),
    [platform, P] = state(""),
    [days, D] = state(0),
    [from, F] = state(day(ago(30))),
    [to, E] = state(day(Date.now())),
    [kind, K] = state("Algorithm"),
    [more, L] = state(30),
    [focus, H] = state<any>(null),
    [order, O] = state("");
  const id = t.id,
    member = people.find((m) => m.id === mid),
    selected = member ? [member] : people,
    sites = platform ? [platform] : ps;
  effect(() => {
    let live = true;
    hub.teamView(id).then((x) => {
      if (live) V(x);
    });
    return () => {
      live = false;
    };
  }, [id, model]);
  effect(() => {
    H(null);
    L(30);
  }, [tab, mid, platform, days, from, to, model]);
  const since = days < 0 ? +new Date(from + "T00:00:00") : days ? ago(days) : 0;
  const until = days < 0 ? +new Date(to + "T23:59:59.999") : Infinity;
  const data = (m, p) => view[key(m, p)];
  let earliest = Infinity;
  if (tab === "rating")
    for (const m of selected)
      for (const p of sites) {
        for (const c of data(m, p)?.contests || []) {
          if (c.rating != null && c.kind === (p === "AT" ? kind : "Algorithm"))
            earliest = Math.min(earliest, c.at);
        }
      }
  function status(m) {
    const last = Math.max(0,...sites.map(p => m.handles[p] ? model.states[key(m,p)]?.success || 0 : 0));
    return <div key={m.id}><strong>{m.name}</strong>{"  ·  "}{last ? "最近同步于 " + relativeTime(last) : "尚未同步"}</div>;
  }
  const choose = ({ member }) => M(member),
    who = (m) => (
      <button className="link" onClick={() => M(m.id)}>
        {m.name}
      </button>
    );
  const stats = selected.map((m) => ({ m }));
  function sortBy(k, title) {
    return (
      <button onClick={() => O(order === k ? "-" + k : k)}>
        {title}
        {order === k ? " ↓" : order === "-" + k ? " ↑" : " ↕"}
      </button>
    );
  }
  function rating(m, p) {
    const x = data(m, p),
      list = (x?.contests || [])
        .filter(
          (c) =>
            c.rating != null && c.kind === (p === "AT" ? kind : "Algorithm"),
        )
        .sort((a, b) => b.at - a.at);
    const score = (p === "NC" ? x?.currentRating : null) ?? list[0]?.rating;
    const period = list.filter((c) => c.at >= since && c.at <= until);
    const last = period[0],
      base = period.at(-1)?.old;
    const delta = last && base != null ? last.rating - base : null;
    const band = bands[p].filter((b) => score != null && score >= b[0]).at(-1);
    return {
      score,
      period,
      last,
      delta,
      band,
      peak:
        score != null ? Math.max(score, ...list.map((c) => c.rating)) : null,
    };
  }

  if (order) {
    const field = order.replace("-", "");
    stats.sort((a, b) => {
      const x = rating(a.m, field).score,
        y = rating(b.m, field).score;
      return x == null
        ? Number(y != null)
        : y == null
          ? -1
          : (order.startsWith("-") ? 1 : -1) * (x - y);
    });
  }
  const accounts = selected.flatMap((m) =>
    sites.filter((p) => m.handles[p]).map((p) => model.states[key(m, p)]),
  );
  const all =
    tab === "recent" || tab === "matches"
      ? selected
          .flatMap((m) =>
            sites.flatMap((p) =>
              (data(m, p)?.contests || []).map((c) => ({ ...c, p, m })),
            ),
          )
          .filter(
            (c) =>
              tab === "recent" ||
              ((c.start || c.at) >= since && (c.start || c.at) <= until),
          )
          .sort((a, b) => (b.start || b.at) - (a.start || a.at))
      : [];
  return (
    <>
      <section className="tmFilters">
        <div className="tmBar tmTabs" role="group" aria-label="团队数据视图">
          <button aria-pressed={tab === "rating"} onClick={() => T("rating")}>
            团队 Rating
          </button>
          <button aria-pressed={tab === "ledger"} onClick={() => T("ledger")}>
            刷题流水
          </button>
          <button aria-pressed={tab === "recent"} onClick={() => T("recent")}>
            最近比赛
          </button>
          <button aria-pressed={tab === "matches"} onClick={() => T("matches")}>
            团队比赛
          </button>
        </div>
        <div className="tmBar">
          <select
            aria-label="成员"
            value={mid}
            onChange={(e) => M(e.target.value)}
          >
            <option value="">全部成员</option>
            {people.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
          <select
            aria-label="平台"
            value={platform}
            onChange={(e) => P(e.target.value)}
          >
            <option value="">全部平台</option>
            {ps.map((p) => (
              <option key={p} value={p}>
                {names[p]}
              </option>
            ))}
          </select>
          {tab !== "recent" && (
            <select
              aria-label="时间范围"
              value={days}
              onChange={(e) => D(+e.target.value)}
            >
              {[7, 30, 90, 0, -1].map((d) => (
                <option key={d} value={d}>
                  {d < 0 ? "自定义范围" : d ? "近 " + d + " 天" : "全部时间"}
                </option>
              ))}
            </select>
          )}
          {tab !== "recent" && days < 0 && (
            <>
              <input
                aria-label="开始日期"
                type="date"
                value={from}
                onChange={(e) => F(e.target.value)}
              />
              至
              <input
                aria-label="结束日期"
                type="date"
                value={to}
                onChange={(e) => E(e.target.value)}
              />
            </>
          )}
        </div>
        {tab === "rating" && Number.isFinite(earliest) && (
          <RatingWindow
            first={day(earliest)}
            start={since ? day(since) : day(earliest)}
            end={Number.isFinite(until) ? day(until) : day(Date.now())}
            change={(a, b) => {
              F(a);
              E(b);
              D(-1);
            }}
            reset={() => D(0)}
          />
        )}
        <SyncInfo key={[id,tab,mid,platform].join(":")} at={Math.max(0,...accounts.map(a => a?.success || 0))}>
          {selected.map(status)}
        </SyncInfo>
        {tab !== "recent" && days < 0 && (!from || !to || from > to) && (
          <p role="alert">请选择有效日期范围</p>
        )}
      </section>
      {tab === "rating" && (
        <>
          <section className="tmCompact">
            <div className="tmBar">
              <h2>成员 Rating 汇总</h2>
              {sites.includes("AT") && (
                <select value={kind} onChange={(e) => K(e.target.value)}>
                  <option value="Algorithm">AtCoder · Algorithm</option>
                  <option value="Heuristic">AtCoder · Heuristic</option>
                </select>
              )}
            </div>
            {table(
              ["成员", ...sites.map((p) => sortBy(p, names[p]))],
              stats.map(({ m }) => [
                <>
                  {who(m)}
                </>,
                ...sites.map((p) => {
                  const { score, band } = rating(m,p);
                  return score == null ? "—" : tier(score,band);
                }),
              ]),
            )}
          </section>
          {!member &&
            sites.map((p) => (
              <Comparison
                key={id + p + kind}
                platform={names[p]} bands={bands[p]}
                series={people.map((m) => ({
                  id: m.id,
                  name: m.name,
                  handle: m.handles[p],
                  points: rating(m, p).period.slice().reverse(),
                }))}
                onPick={(member) => choose({ member })}
              />
            ))}
          {member && (
            <button className="link" onClick={() => choose({ member: "" })}>
              ← 返回全队 Rating 对比
            </button>
          )}
          {member &&
            sites
              .filter((p) => member.handles[p])
              .map((p) => {
                const list = rating(member, p).period;
                return (
                  <section key={p}>
                    <h2>
                      {member.name} · {names[p]}
                    </h2>
                    <Curve
                      key={[p, kind, mid, days, from, to, list.length].join(
                        ":",
                      )}
                      source={list} teamMember
                      p={p}
                      kind={p === "AT" ? kind : "Algorithm"}
                    />
                    {table(
                      ["比赛", "日期", "赛前", "赛后", "变化"],
                      list
                        .slice(0, more)
                        .map((c) => [
                          c.name,
                          day(c.at),
                          c.old,
                          c.rating,
                          plus(c.old == null ? null : c.rating - c.old),
                        ]),
                    )}
                    {list.length > more && (
                      <button onClick={() => L(more + 30)}>显示更多</button>
                    )}
                  </section>
                );
              })}
        </>
      )}

      {tab === "ledger" && (
        <Ledger
          key={[id, mid, platform, since, until].join(":")}
          {...{ id, mid, platform, since, until, model, result, setResult }}
          reset={() => {
            M("");
            P("");
            D(0);
            F(day(ago(30)));
            E(day(Date.now()));
            setResult("all");
          }}
        />
      )}
      {(tab === "matches" || tab === "recent") && (
        <section>
          <h2>
            {tab === "recent"
              ? (member?.name || "全队") + " · 最近比赛"
              : "团队比赛 · " + all.length + " 条参赛记录"}
          </h2>
          {tab === "recent" && (
            <div className="tmBar">
              <button
                onClick={() => {
                  D(0);
                  T("matches");
                }}
              >
                查看全部比赛
              </button>
            </div>
          )}
          {focus && (
            <MatchDetail
              key={focus.m.id + ":" + focus.p + ":" + focus.id}
              c={focus}
              close={() => H(null)}
            />
          )}
          {table(
            [
              "比赛",
              "成员",
              "平台",
              "日期",
              "排名",
              "通过",
              "计分情况",
              "赛前 → 赛后",
              "变化",
            ],
            all.slice(0, tab === "recent" ? 10 : more).map((c) => [
              <button className="link" onClick={() => H(c)}>
                {c.name}
              </button>,
              c.m.name,
              <b className="tmSite" data-site={c.p}>{c.p}{c.kind === "Heuristic" && " · 启发式"}</b>,
              <span title={c.start ? undefined : "评分更新或提交时间"}>{stamp(c.start || c.at)}</span>,
              c.rank,
              passed(c),
              c.rating != null
                ? "Rated"
                : c.p === "AT" && !c.ratingUnavailable
                  ? "非 Rated"
                  : "未计分 / 未知",
              (c.old ?? "—") + " → " + (c.rating ?? "—"),
              plus(c.rating != null && c.old != null ? c.rating - c.old : null),
            ]),
          )}
          {tab === "matches" && all.length > more && (
            <button onClick={() => L(more + 30)}>更多比赛</button>
          )}
        </section>
      )}
    </>
  );
}
function RatingWindow({ first, start, end, change, reset }) {
  const index = (d: string) => Math.floor(Date.parse(d) / 86400000);
  const dateAt = (i: number) =>
    new Date(i * 86400000).toISOString().slice(0, 10);
  const min = Math.min(index(first), index(start) || Infinity),
    max = Math.max(index(day(Date.now())), index(end) || 0);
  const left = Math.min(index(start) || min, max),
    right = Math.max(index(end) || max, left);
  const pct = (i: number) => (100 * (i - min)) / Math.max(1, max - min) + "%";
  return (
    <div className="tmRange">
      <div className="tmBar">
        <strong>Rating 时间范围</strong>
        <small>
          {dateAt(left)} 至 {dateAt(right)}
        </small>
        <button className="link" onClick={reset}>
          重置范围
        </button>
      </div>
      <div className="tmTrack">
        <span
          style={{ left: pct(left), right: "calc(100% - " + pct(right) + ")" }}
        />
        <input
          type="range"
          aria-label="Rating 开始日期"
          aria-valuetext={dateAt(left)}
          min={min}
          max={max}
          value={left}
          style={{ zIndex: left === max ? 3 : 1 }}
          onChange={(e) =>
            change(dateAt(Math.min(+e.target.value, right)), dateAt(right))
          }
        />
        <input
          type="range"
          aria-label="Rating 结束日期"
          aria-valuetext={dateAt(right)}
          min={min}
          max={max}
          value={right}
          onChange={(e) =>
            change(dateAt(left), dateAt(Math.max(+e.target.value, left)))
          }
        />
      </div>
      <div className="tmEnds">
        <small>{dateAt(min)}</small>
        <small>{dateAt(max)}</small>
      </div>
    </div>
  );
}
function MatchDetail({ c, close }) {
  const [rows, A] = state<any>(null),
    [limit, L] = state(30);
  const box = useRef<HTMLDivElement>(null);
  effect(() => {
    let live = true;
    box.current?.scrollIntoView({ block: "nearest" });
    hub.teamDetails(c.m.id, c.p).then((r) => {
      if (live) A(r.map((x) => ({ ...x, p: c.p })));
    });
    return () => {
      live = false;
    };
  }, [c]);
  const attempts = !rows
    ? []
    : rows.filter((r) => {
        if (c.p === "CF") return String(r.contest) === String(c.id);
        if (!c.start || !c.end || r.at < c.start || r.at >= c.end) return false;
        return c.p === "NC"
          ? String(r.contest) === String(c.id)
          : String(r.link || "").split("/")[0] ===
              String(c.id).replace(/\.contest\.atcoder\.jp$/i, "");
      });
  const ac = new Map<string, any>();
  for (const r of attempts) if (r.verdict === "AC") ac.set(r.problem, r);
  const link = (r) => (
    <button
      className="link"
      onClick={() => hub.problem(c.p, r.link || r.problem)}
    >
      {r.name || r.problem}
    </button>
  );
  return (
    <div ref={box} className="tmDetail">
      <div className="tmBar">
        <h3>
          {c.m.name} · {c.name}
        </h3>
        <button onClick={close}>收起</button>
      </div>
      <p>
        {names[c.p]} · {stamp(c.start || c.at)} · 排名 {c.rank ?? "—"} · 通过{" "}
        {passed(c)} · Rating {c.old ?? "—"} → {c.rating ?? "—"}　{plus(c.old != null && c.rating != null ? c.rating-c.old : null)}
      </p>
      {!rows ? (
        "读取中…"
      ) : attempts.length ? (
        <>
          <div className="tmBar">
            通过题目{" "}
            {ac.size
              ? [...ac.values()].map((r) => (
                  <span key={r.problem}>{link(r)}</span>
                ))
              : "暂无可确认通过的题目"}
          </div>
          {table(
            ["提交时间", "题目", "结果"],
            attempts
              .slice(0, limit)
              .map((r) => [stamp(r.at), link(r), verdict(r)]),
          )}
          {attempts.length > limit && (
            <button onClick={() => L(limit + 50)}>更多提交</button>
          )}
        </>
      ) : (
        <small>暂无可确认的赛时提交</small>
      )}
    </div>
  );
}
function Comparison({ platform, series, onPick, bands }) {
  const [showBands, setShowBands] = state(true);
  const [hidden, hide] = state<string[]>([]),
    [hover, point] = state<any>(null);
  const lines = series.map((s, i) => ({
    ...s,
    color: "hsl(" + ((221 + i * 137.508) % 360) + " 68% 53%)",
  }));
  const visible = lines.filter(
    (s) => s.points.length && !hidden.includes(s.id),
  );
  let lo = Infinity,
    hi = -Infinity,
    start = Infinity,
    end = -Infinity;
  for (const l of visible)
    for (const c of l.points) {
      lo = Math.min(lo, c.rating);
      hi = Math.max(hi, c.rating);
      start = Math.min(start, c.at);
      end = Math.max(end, c.at);
    }
  const pad = Math.max(30, (hi - lo) * 0.09);
  const bottom = lo >= 0 ? Math.max(0, Math.floor((lo - pad) / 10) * 10) : Math.floor((lo - pad) / 10) * 10,
    top = Math.ceil((hi + pad) / 10) * 10;
  const x = (c) =>
    start === end ? 480 : 64 + (832 * (c.at - start)) / (end - start);
  const y = (v) => 236 - (212 * (v - bottom)) / (top - bottom);
  const selected = visible.find((l) => l.id === hover?.id);
  const active = selected?.points.find(
    (c) => c.at === hover.at && c.id === hover.contest,
  );
  return (
    <section className="tmComparison">
      <div className="tmBar"><h2>{platform} · 全队 Rating 对比</h2>{visible.length > 0 && <button type="button" aria-expanded={showBands} onClick={() => setShowBands(v => !v)}>
          {showBands ? "收起分段" : "展开分段"}
        </button>}</div>
      <div className="tmBar">
        {lines.map((l) => (
          <button
            key={l.id}
            title={l.handle || "未配置账号"}
            disabled={!l.points.length}
            aria-pressed={!hidden.includes(l.id) && !!l.points.length}
            onClick={() => {
              point(null);
              hide(
                hidden.includes(l.id)
                  ? hidden.filter((id) => id !== l.id)
                  : [...hidden, l.id],
              );
            }}
          >
            <span style={{ background: l.color }} />
            {l.name} ·{" "}
            {l.points.at(-1)?.rating ?? (l.handle ? "区间暂无评分" : "未配置")}
          </button>
        ))}
        {hidden.length > 0 && (
          <button onClick={() => hide([])}>全部显示</button>
        )}
      </div>
      {visible.length ? (
        <>
          <div className="ratingPlot" data-collapsed={!showBands || undefined}>
            <div className="ratingKey">
              {bands.map(([v,name,color],i) => {
                const next = bands[i+1]?.[0] ?? Infinity;
                return <div key={v} style={{"--tier":color} as any}
                  className={active && active.rating < next && (!i || active.rating >= v) ? "currentBand" : ""}>
                  <i style={{background:color}}/><span>{name}</span>
                  <span>{!i ? "< " + next : next === Infinity ? v + "+" : v + "–" + (next-1)}</span>
                </div>;
              }).reverse()}
            </div>
            <div className="ratingCanvas">
          <svg
            viewBox="0 0 944 274"
            role="img"
            aria-label={platform + " 团队 Rating 历史曲线"}
            onMouseLeave={() => point(null)}
          >
            {bands.map(([v,,color],i) => {
              const low = i ? Math.max(bottom,v) : bottom;
              const high = Math.min(top,bands[i+1]?.[0] ?? top);
              return high > low && <rect key={v} x={64} width={832} y={y(high)}
                height={y(low)-y(high)} fill={color} opacity={0.09}/>;
            })}
            {[0, 1, 2, 3, 4].map((i) => {
              const value = Math.round(bottom + ((top - bottom) * i) / 4);
              return (
                <g key={i}>
                  <line
                    x1="64"
                    x2="896"
                    y1={y(value)}
                    y2={y(value)}
                    stroke="var(--line)"
                    strokeDasharray="4 4"
                  />
                  <text x="52" y={y(value) + 5} textAnchor="end">
                    {value}
                  </text>
                </g>
              );
            })}
            {(day(start) === day(end)
              ? [0.5]
              : Array.from(
                  {
                    length: Math.min(
                      6,
                      1 + Math.max(1, Math.floor((end - start) / 86400000)),
                    ),
                  },
                  (_, i) =>
                    i /
                    Math.min(
                      5,
                      Math.max(1, Math.floor((end - start) / 86400000)),
                    ),
                )
            ).map((v) => (
              <text key={v} x={64 + 832 * v} textAnchor="middle" y="262">
                {day(start + (end - start) * v)}
              </text>
            ))}
            {visible.map((l) => (
              <g key={l.id} opacity={active && selected.id !== l.id ? 0.32 : 1}>
                <polyline
                  points={l.points
                    .map((c) => x(c) + "," + y(c.rating))
                    .join(" ")}
                  stroke={l.color}
                  fill="none"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                {l.points.map((c, i) => (
                  <circle
                    key={i}
                    cx={x(c)}
                    cy={y(c.rating)}
                    r={active === c ? 6 : 3.7}
                    stroke="transparent"
                    strokeWidth="6"
                    fill={l.color}
                    onMouseEnter={() =>
                      point({ id: l.id, at: c.at, contest: c.id })
                    }
                    onMouseLeave={() => point(null)}
                    onClick={() => onPick(l.id)}
                  />
                ))}
              </g>
            ))}
          </svg>
          {active && <RatingTip c={active} label={selected.name + " · "}
            x={100*x(active)/944} y={100*y(active.rating)/274}/>}
            </div>
          </div>
        </>
      ) : (
        <p>当前没有可显示的评分点。</p>
      )}
    </section>
  );
}
function Ledger({ id, mid, platform, since, until, model, result, setResult, reset }) {
  const [page, setPage] = state(0),
    [retry, setRetry] = state(0),
    [data, setData] = state<any>(null),
    [error, setError] = state("");
  const invalid =
    !Number.isFinite(since) || Number.isNaN(until) || since > until;
  effect(() => {
    let live = true;
    setData(null);
    setError("");
    if (invalid) return;
    hub
      .teamLedger(
        id,
        mid || "",
        platform,
        since,
        until === Infinity ? Number.MAX_SAFE_INTEGER : until,
        result,
        page,
      )
      .then((value) => {
        if (!live) return;
        if (page && page * 50 >= value.total) setPage(0);
        else setData(value);
      })
      .catch((err) => {
        if (!live) return;
        const detail = String(err?.message || err);
        setError(detail.startsWith("团队") ? detail : "无法读取刷题流水，请重试。错误详情已记录到日志。");
      });
    return () => {
      live = false;
    };
  }, [id, mid, platform, since, until, result, page, model, retry]);

  const pages = Math.max(1, Math.ceil((data?.total || 0) / 50));
  return (
    <section>
      <div className="tmBar">
        <h2>团队刷题流水</h2>
        <select
          aria-label="判题结果"
          value={result}
          onChange={(e) => {
            setResult(e.target.value);
            setPage(0);
          }}
        >
          <option value="all">全部结果</option>
          <option value="ac">通过</option>
          <option value="other">非 AC</option>
        </select>
        <button onClick={() => {
          reset();
          setPage(0);
          setRetry((n) => n + 1);
        }}>重置筛选</button>
        {data && !invalid && <small>{data.total} 条提交</small>}
      </div>
      {invalid ? null : error ? (
        <div className="tmBar" role="alert">
          <span>{error}</span>
          <button onClick={() => setRetry((n) => n + 1)}>重试</button>
        </div>
      ) : !data ? (
        <p>正在读取本地记录…</p>
      ) : !data.total ? (
        <p>暂无匹配的提交。</p>
      ) : (
        <>
          {table(
            ["提交时间", "平台 · 队员", "题目", "结果", "难度"],
            data.rows.map((r) => [
              stamp(r.at),
              <span><b className="tmSite" data-site={r.p}>{names[r.p]}</b> · {r.name}</span>,
              <button
                className="link"
                title={r.problem}
                onClick={() => hub.problem(r.p, r.link)}
              >
                {r.title}
              </button>,
              verdict(r),
              r.rating,
            ]),
          )}
          <div className="tmBar">
            <button disabled={!page} onClick={() => setPage(0)}>
              首页
            </button>
            <button disabled={!page} onClick={() => setPage(page - 1)}>
              上一页
            </button>
            <small>
              第 {page + 1} / {pages} 页
            </small>
            <button
              disabled={page + 1 >= pages}
              onClick={() => setPage(page + 1)}
            >
              下一页
            </button>
          </div>
        </>
      )}
    </section>
  );
}
