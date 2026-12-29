const {
  app,
  BrowserWindow,
  screen,
  ipcMain,
  Tray,
  Menu,
  nativeImage,
  shell,
  dialog,
  nativeTheme,
} = require("electron");
const path = require("path"),
  fs = require("fs");
const { store, logger } = require("./store.cjs");
const location = require("./location.cjs");
const appId = "XCPC.Hub.Desktop";
app.setAppUserModelId(appId);
if (!app.requestSingleInstanceLock()) app.exit();
else {
  let storage;
  try {
    storage = location.boot();
  } catch (e) {
    dialog.showErrorBox("无法打开用户数据", e.message);
    app.exit(1);
    return;
  }
  const root = storage.root,
    data = path.join(root, "app-data"),
    plugin = path.join(root, "plugins", "cf-random-picker");
  app.setPath("userData", path.join(data, "profile"));
  let win,
    tray,
    dirty = false,
    exiting = false,
    quitting = null,
    core,
    pick;
  function show() {
    win?.restore();
    win?.show();
    win?.focus();
  }
  app.on("second-instance", show);
  app
    .whenReady()
    .then(async () => {
      fs.mkdirSync(plugin, { recursive: true });
      const s = store(data),
        ps = store(plugin),
        log = logger(path.join(plugin, "logs"));
      if (storage.initial) location.initialize(root);
      const config = s.config;
      nativeTheme.themeSource = config.theme || "system";
      const iconPath = path.join(__dirname, "assets", "icon.ico");
      win = new BrowserWindow({
        width: 1250,
        height: 830,
        minWidth: 790,
        minHeight: 560,
        autoHideMenuBar: true,
        backgroundColor: "#f5f7fb",
        icon: iconPath,
        webPreferences: {
          sandbox: true,
          contextIsolation: true,
          nodeIntegration: false,
          preload: path.join(__dirname, "preload.cjs"),
        },
      });
      const web = win.webContents;
      web.setWindowOpenHandler(() => ({ action: "deny" }));
      web.on("will-navigate", (e) => e.preventDefault());
      web.session.setPermissionRequestHandler((a, b, cb) => cb(false));
      let floating;
      function openFloat() {
        if (quitting) return;
        if (floating) {
          floating.show();
          floating.focus();
          return;
        }
        const area = screen.getDisplayNearestPoint(
          screen.getCursorScreenPoint(),
        ).workArea;
        const panel = (floating = new BrowserWindow({
          title: "CF 抽题",
          width: 348,
          height: 238,
          x: area.x + area.width - 368,
          y: area.y + 48,
          show: false,
          frame: false,
          alwaysOnTop: true,
          skipTaskbar: true,
          resizable: false,
          maximizable: false,
          fullscreenable: false,
          icon: iconPath,
          webPreferences: {
            sandbox: true,
            contextIsolation: true,
            nodeIntegration: false,
            preload: path.join(__dirname, "preload.cjs"),
          },
        }));
        panel.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
        panel.webContents.on("will-navigate", (e) => e.preventDefault());
        panel.on("closed", () => {
          floating = null;
        });
        panel.once("ready-to-show", () => panel.show());
        panel.loadFile(path.join(__dirname, "index.html"), { hash: "float" });
      }
      const emit = (...args) => {
        if (!exiting && floating && ["picker", "theme"].includes(args[0]))
          floating.webContents.send("update", ...args);
        if (!exiting && !web.isDestroyed()) web.send("update", ...args);
      };
      const logs = path.join(plugin, "logs");
      const startupLink = path.join(
        process.env.APPDATA || app.getPath("appData"),
        "Microsoft/Windows/Start Menu/Programs/Startup/XCPC Hub.lnk",
      );
      function startupEnabled() {
        if (!fs.existsSync(startupLink)) return false;
        try {
          return (
            path
              .resolve(shell.readShortcutLink(startupLink).target)
              .toLowerCase() === process.execPath.toLowerCase()
          );
        } catch {
          return false;
        }
      }
      const updater = require("./updater.cjs").create({
        win, emit, show, quit, log, startupEnabled: () => config.updateOnStart !== false, blocked: () => dirty || !!quitting,
      });
      const methods = {
        ...updater.methods,
        openFloat,
        closeFloat: () => floating?.close(),
        pickerSettings: () => {
          show();
          emit("pickerSettings");
        },
        floatHeight: (height) => {
          if (!floating || !Number.isFinite(height)) return;
          const bounds = floating.getBounds();
          const area = screen.getDisplayMatching(bounds).workArea;
          const h = Math.min(
            area.height,
            620,
            Math.max(160, Math.ceil(height)),
          );
          floating.setBounds({
            ...bounds,
            height: h,
            y: Math.max(area.y, Math.min(bounds.y, area.y + area.height - h)),
          });
        },
        dataLocation: () => location.registered() || location.fallback,
        migrateData: (restore = false) => {
          if (dirty || quitting)
            throw Error("请先保存模板草稿并等待当前操作结束");
          try {
            if (
              location.plan(
                app,
                dialog,
                win,
                root,
                config.repo,
                restore === true,
              )
            ) {
              win.hide();
              void quit();
            }
          } catch (e) {
            dialog.showMessageBoxSync(win, {
              type: "warning",
              message: "暂时无法迁移",
              detail: e.message,
            });
          }
        },
        preferences: () => ({
          ...config,
          startup: startupEnabled(),
          version: app.getVersion(),
          date: fs.statSync(__filename).mtime.toLocaleDateString(),
        }),
        option: (k, v) => {
          if (k === "startup") {
            if (typeof v !== "boolean") throw Error("启动选项无效");
            if (v) {
              fs.mkdirSync(path.dirname(startupLink), { recursive: true });
              if (
                !shell.writeShortcutLink(startupLink, "create", {
                  target: process.execPath,
                  cwd: path.dirname(process.execPath),
                  icon: path.join(process.resourcesPath, "icon.ico"),
                  iconIndex: 0,
                })
              )
                throw Error("无法创建开机启动快捷方式");
            } else if (startupEnabled()) {
              fs.unlinkSync(startupLink);
            }
            if (startupEnabled() !== v) throw Error("开机启动设置未生效");
            return;
          }
          if (
            !Object.hasOwn(
              {
                updateOnStart: 1,
                theme: 1,
                pin: 1,
                cards: 1,
                flow: 1,
                group: 1,
                home: 1,
                fold: 1,
                syncAllHistory: 1, syncDays: 1, syncCount: 1,
                CFauto: 1,
                ATauto: 1,
                NCauto: 1,
                CFhours: 1, AThours: 1, NChours: 1,
                CFstart: 1,
                ATstart: 1,
                NCstart: 1,
                CFlimit: 1,
                ATlimit: 1,
                NClimit: 1,
              },
              k,
            )
          )
            throw Error("设置无效");
          if (
            k === "cards" &&
            (!Array.isArray(v) ||
              v.length > 10 ||
              v.some(
                (k) =>
                  !/^(CF|AT|NC)\.(rating|attempted|solved|peak|total)$/.test(k),
              ))
          )
            throw Error("指标无效");
          if (k.endsWith("hours") && ![0, 1, 2, 3].includes(v)) throw Error("刷新周期无效");
          if (k === "syncDays" && (!Number.isInteger(v) || v < 30 || v > 180))
            throw Error("回查时间应为 30 至 180 天");
          if (k === "syncCount" && (!Number.isInteger(v) || v < 300 || v > 5000))
            throw Error("回查条数应为 300 至 5000 条");
          if (
            !["theme", "cards", "group", "flow", "home", "syncDays", "syncCount"].includes(k) &&
            !k.endsWith("limit") && !k.endsWith("hours") &&
            typeof v !== "boolean"
          )
            throw Error("选项类型错误");
          if (k === "theme" && !["light", "dark", "system"].includes(v))
            throw Error("主题无效");
          if (
            k.endsWith("limit") &&
            (!Number.isInteger(v) || v < 1 || v > 50000)
          )
            throw Error("保留范围 1 至 50000");
          if (
            ["group", "home", "flow"].includes(k) &&
            ![20, 50, 100, 200].includes(v)
          )
            throw Error("分页无效");
          if (
            k === "cards" &&
            (!v.includes("CF.rating") ||
              !v.includes("CF.solved") ||
              new Set(v).size !== v.length)
          )
            throw Error("请保留基础指标");
          s.set({ [k]: v });
          if (k === "theme") {
            nativeTheme.themeSource = v;
            emit("theme", v);
          }
          if (k.endsWith("limit")) core?.refresh(k.slice(0, 2), true);
        },
        draft: (v) => {
          dirty = !!v;
        },
        quit: () => quit(),
        logs: () => log.view(),
        openLogs: () => shell.openPath(logs),
        clearLogs: () => {
          if (confirmAction("清空最近七天日志？")) log.clear();
        },
        problem: (p, id) => {
          if (typeof id !== "string") throw Error("题号无效");
          if (p === "NC" && /^[1-9][0-9]*$/.test(id))
            return shell.openExternal("https://ac.nowcoder.com/acm/problem/" + id);
          if (p === "CF" && /^\d+\/[A-Za-z0-9]+$/.test(id))
            return shell.openExternal(
              "https://codeforces.com/problemset/problem/" + id,
            );
          if (p === "AT" && /^[\w-]+\/[\w-]+$/.test(id)) {
            const [c, t] = id.split("/");
            return shell.openExternal(
              "https://atcoder.jp/contests/" + c + "/tasks/" + t,
            );
          }
          throw Error("无法打开该题号");
        },
      };
      function confirmAction(message) {
        return (
          dialog.showMessageBoxSync(win, {
            message,
            buttons: ["取消", "确定"],
            defaultId: 0,
            cancelId: 0,
          }) === 1
        );
      }
      const query = require("./api.cjs").scheduler((url, init) =>
        require("electron").net.fetch(url, init),
      );
      core = require("./core.cjs").coreService({ s, emit, query, log });
      const teams = require("./team.cjs").create({s,emit,query,log,confirmAction});
      Object.assign(methods, core.methods, teams.methods);
      const schedule = require("./contest-feed.cjs");
      const shortcut = path.join(app.getPath("appData"),"Microsoft","Windows","Start Menu","Programs","XCPC Hub.lnk");
      try {
        if (fs.existsSync(shortcut)) {
          const info = shell.readShortcutLink(shortcut);
          if (info.appUserModelId !== appId && path.resolve(info.target).toLowerCase() === process.execPath.toLowerCase())
            shell.writeShortcutLink(shortcut,"update",{target:process.execPath,appUserModelId:appId});
        }
      } catch(e) { log.add("notification shortcut: "+e.message); }
      const feed = schedule.createContestFeed({s, emit, query, log, icon:iconPath});
      Object.assign(methods, {
        contestFeed: feed.snapshot,
        contestReminder: feed.reminder,
        contestFeedRefresh: feed.refresh,
        contestLink: (p,id) => shell.openExternal(schedule.link(p,id)),
      });
      Object.assign(
        methods,
        require("./repo.cjs").repoService({
          s,
          win,
          dialog,
          shell,
          blocked: [
            root,
            path.dirname(process.execPath),
            app.getPath("userData"),
            path.join(process.env.LOCALAPPDATA, "Programs", "XCPC Hub"),
          ],
          confirmAction,
        }),
      );
      pick = require("./picker.cjs").pickerService({
        ps,
        plugin,
        base: fs.existsSync(
          path.join(process.resourcesPath, "python", "python.exe"),
        )
          ? process.resourcesPath
          : path.join(app.getAppPath(), "runtime"),
        emit,
        log,
        query,
        dialog,
        win,
      });
      Object.assign(methods, pick.methods);
      ipcMain.handle("hub", async (e, key, ...args) => {
        if (
          (e.sender !== web &&
            (e.sender !== floating?.webContents ||
              ![
                "picker",
                "problem",
                "draw",
                "remove",
                "undo",
                "clear",
                "pickerSettings",
                "closeFloat",
                "floatHeight",
                "preferences",
              ].includes(key) ||
              (key === "draw" && args[0] !== "draw"))) ||
          e.senderFrame !== e.sender.mainFrame ||
          !Object.hasOwn(methods, key)
        )
          throw Error("拒绝调用");
        try {
          if (quitting || updater.installing()) throw Error("程序正在退出");
          const result = await methods[key](...args);
          if (["remove", "undo", "clear", "parameters"].includes(key))
            emit("picker");
          return result;
        } catch (err) {
          log.add(key + " failed");
          throw err;
        }
      });
      function quit() {
        if (quitting) return quitting;
        if (dirty) {
          show();
          emit("quit");
          return Promise.resolve();
        }
        quitting = (async () => {
          log.add("quit requested");
          // Stop accepting new work and wait for both services to release
          // their transports and child processes before closing SQLite.
          const waiting = [Promise.resolve(feed.stop()), updater.stop(), teams.stop()];
          try {
            waiting.push(Promise.resolve(core?.stop()));
          } catch (e) {
            log.add("core stop failed: " + e.message);
          }
          try {
            waiting.push(Promise.resolve(pick?.stop()));
          } catch (e) {
            log.add("picker stop failed: " + e.message);
          }
          const settled = await Promise.allSettled(waiting);
          for (const item of settled)
            if (item.status === "rejected")
              log.add(
                "stop failed: " + String(item.reason?.message || item.reason),
              );
          try {
            s.close();
          } catch (e) {
            log.add("store close failed: " + e.message);
          }
          try {
            ps.close();
          } catch (e) {
            log.add("plugin store close failed: " + e.message);
          }
          exiting = true;
          try {
            tray?.destroy();
          } catch {}
          app.exit();
        })();
        return quitting;
      }
      app.on("before-quit", (e) => {
        if (!exiting) {
          e.preventDefault();
          quit();
        }
      });
      win.on("close", (e) => {
        if (!exiting) {
          e.preventDefault();
          win.hide();
        }
      });
      let icon = nativeImage.createFromPath(iconPath);
      if (icon.isEmpty()) icon = await app.getFileIcon(process.execPath);
      tray = new Tray(icon);
      tray.setToolTip("XCPC Hub");
      tray.on("click", show);
      tray.setContextMenu(
        Menu.buildFromTemplate([
          { label: "打开", click: show },
          { label: "CF 抽题浮窗", click: openFloat },
          { label: "刷新全部", click: () => core?.refresh("ALL") },
          {
            label: "设置",
            click() {
              show();
              emit("settings");
            },
          },
          { label: "退出", click: quit },
        ]),
      );
      log.add("startup");
      await win.loadFile(path.join(__dirname, "index.html"));
      if (storage.notice)
        dialog.showMessageBoxSync(win, { message: storage.notice });
      core?.start();
      pick.start();
      feed.start();
      updater.start();
    })
    .catch((e) => {
      dialog.showErrorBox("启动失败，原始数据已保留", String(e));
      app.exit(1);
    });
}
