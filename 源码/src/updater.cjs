const { updateRequest } = require("./update-request.cjs");
const { app, dialog, shell } = require("electron"),
  crypto = require("node:crypto"),
  fs = require("node:fs");
const { compare, pattern } = require("./update-version.cjs");
const { read, repo, api, download, clean } = require("./update-download.cjs");
const current = __APP_VERSION__;
function candidate(r, beta) {
  const v = r?.tag_name?.replace?.(/^v/, "");
  if (
    r?.draft !== false ||
    r.prerelease !== beta ||
    !pattern.test(v) ||
    v.includes("-") !== beta ||
    !Number.isSafeInteger(r.id) ||
    r.html_url !== repo + "/tag/" + r.tag_name ||
    !Array.isArray(r.assets)
  )
    return;
  return { ...r, version: v };
}
async function lookup(beta, signal) {
  try {
    return await queryApi(beta,AbortSignal.any([signal,AbortSignal.timeout(10000)]));
  } catch(error) {
    if(beta || signal.aborted) throw error;
    // GitHub's public latest release redirect is independent of REST quota.
    const response=await updateRequest(repo+"/latest",signal);
    response.body?.destroy();
    const url=new URL(response.headers.get("location")||"",repo+"/latest");
    const tag=url.pathname.split("/").pop();
    const version=tag.replace(/^v/,"");
    if(![301,302,303,307,308].includes(response.status) ||
       url.href!==repo+"/tag/"+tag || !pattern.test(version)||version.includes("-"))
      throw Error("GitHub 正式版查询暂不可用，请稍后重试或打开发布页");
    return {version,tag_name:tag,id:tag,html_url:url.href,fromPage:true,prerelease:false,
      body:"已通过 GitHub 正式发布页获取版本。点击打开发布页查看更新说明。"};
  }
}
async function queryApi(beta, signal) {
  let best;
  for (let page = 1; page <= 10; page++) {
    const data = JSON.parse(
      await read(
        api + (beta ? "?per_page=30&page=" + page : "/latest"),
        signal,
        4194304,
      ),
    );
    const rows = beta ? data : [data];
    if (!Array.isArray(rows)) throw Error("发行数据格式异常");
    for (const row of rows) {
      const r = candidate(row, beta);
      if (r && (!best || compare(r.version, best.version) > 0)) best = r;
    }
    if (!beta || rows.length < 30) break;
  }
  if (!best && !beta) throw Error("正式版信息不符合发行规范");
  return best;
}
function create({ win, emit, show, blocked, quit, log, startupEnabled }) {
  let status = { stage: "idle" },
    release,
    controller,
    task,
    ready,
    first,
    interval,
    closed = false,
    handed = false;
  const notified = new Set();
  const set = (stage, extra = {}) => {
    status = { ...status, stage, ...extra };
    if (!closed) emit("updater", status);
  };
  const fail = (e) => {
    const network = e.message?.match(/net::(ERR_[A-Z0-9_]+)/)?.[1];
    const message =
      e.code === "ENOSPC"
        ? "磁盘空间不足"
        : e.name === "TimeoutError"
          ? "请求超时"
          : network || e.message === "fetch failed"
            ? "无法连接 GitHub，请检查网络和系统代理后重试"
            : e.message;
    log.add("update failed: " + (network || e.name));
    set("failed", { message });
  };
  function run(fn) {
    if (closed || task || handed) return;
    controller = new AbortController();
    task = Promise.resolve()
      .then(() => fn(controller.signal))
      .catch((e) => (controller.signal.aborted ? set("cancelled") : fail(e)))
      .finally(() => {
        task = null;
        controller = null;
      });
    return task;
  }
  async function check(channel, auto = false) {
    if (
      !["stable", "beta"].includes(channel) ||
      ready ||
      task ||
      closed ||
      handed
    )
      return;
    const beta = channel === "beta";
    await run(async (signal) => {
      release = null;
      status = { channel, time: Date.now() };
      set("checking");
      release = await lookup(
        beta,
        AbortSignal.any([signal, AbortSignal.timeout(20000)]),
      );
      if (!release) return set("empty");
      const diff = compare(release.version, current);
      set(diff > 0 ? "available" : diff === 0 ? "latest" : "older", {
        id: release.id,
        version: release.version,
        notes: String(release.body || "").slice(0, 65536),
        date: release.published_at,
      });
    });
    if (
      !auto ||
      closed ||
      status.stage !== "available" ||
      status.channel !== "stable" ||
      notified.has(status.version)
    )
      return;
    notified.add(status.version);
    const id = status.id;
    const { response } = await dialog.showMessageBox(win, {
      message: "发现正式版 v" + status.version,
      detail: "当前版本 v" + current + "\n点击「查看详情」阅读本次更新说明。",
      buttons: ["立即下载", "查看详情", "稍后提醒"],
      cancelId: 2,
      defaultId: 1,
    });
    if (closed || id !== status.id || response === 2) return;
    show();
    emit("showUpdate");
    if (response === 0) await start(id);
  }
  function start(id) {
    if (
      !release ||
      id !== release.id ||
      compare(release.version, current) <= 0 ||
      ready ||
      task
    )
      return;
    if (
      release.prerelease &&
      dialog.showMessageBoxSync(win, {
        type: "warning",
        message: "下载预览版 v" + release.version + "？",
        detail: "预览版可能存在稳定性和数据兼容问题，请提前备份。",
        buttons: ["取消", "下载"],
        cancelId: 0,
      }) !== 1
    )
      return;
    return run(async (signal) => {
      set("downloading", { size: 0, total: 0, speed: 0, message: "" });
      ready = await download(release, signal, (size, total, speed) =>
        size === undefined
          ? set("verifying")
          : set("downloading", { size, total, speed }),
      );
      set("ready");
    });
  }
  function install() {
    if (!ready || task || handed || closed) return;
    if (blocked())
      return set("ready", { message: "请先保存模板草稿并等待当前操作结束" });
    if (!app.isPackaged)
      return set("ready", { message: "开发环境不启动安装程序" });
    if (
      dialog.showMessageBoxSync(win, {
        message: "退出 XCPC Hub 并安装 v" + release.version + "？",
        detail: "将结束同步和抽题任务。建议在安装时选择保留用户数据。",
        buttons: ["稍后安装", "立即安装"],
        cancelId: 0,
      }) !== 1 ||
      blocked()
    )
      return;
    return run(async () => {
      try {
        set("installing");
        const hash = crypto.createHash("sha256");
        for await (const chunk of fs.createReadStream(ready.file)) hash.update(chunk);
        if (hash.digest("hex") !== ready.hash) {
          await clean(ready.dir);
          ready = null;
          set("failed", {message:"安装包已变化，请重新下载"});
          return;
        }
        if (closed || blocked()) return set("ready",{message:"请先保存草稿"});
        const child = require("node:child_process").spawn(
          ready.file,
          ["/HUBPID=" + process.pid],
          {
            cwd: ready.dir,
            detached: true,
            stdio: "ignore",
            windowsHide: true,
          },
        );
        await new Promise((ok, bad) => {
          child.once("spawn", ok);
          child.once("error", bad);
        });
        child.unref();
        handed = true;
        void quit();
      } catch (e) {
        set("ready", { message: "无法启动安装程序，请重试或打开发布页" });
      }
    });
  }
  const automatic = () =>
    check("stable", true).catch((e) => log.add("update: " + e.name));
  return {
    methods: {
      updateStatus: () => status,
      updateCheck: (c) => check(c),
      updateDownload: start,
      updateCancel: () => {
        if (["downloading", "verifying"].includes(status.stage))
          controller?.abort();
      },
      updateInstall: install,
      updateOpenRelease: (id) =>
        shell.openExternal(
          release && id === release.id ? release.html_url : repo,
        ),
      updateDiscard: () =>
        run(async () => {
          await clean(ready?.dir);
          ready = null;
          status = { stage: "idle" };
          set("idle");
        }),
    },
    start() {
      if (current.includes("-")) return;
      if (startupEnabled()) first = setTimeout(() => {
        if (startupEnabled()) automatic();
      }, 10000);
      interval = setInterval(automatic, 86400000);
    },
    installing: () => status.stage === "installing",
    async stop() {
      closed = true;
      clearTimeout(first);
      clearInterval(interval);
      controller?.abort();
      await task;
      if (!handed) await clean(ready?.dir);
    },
  };
}
module.exports = { create, candidate };
