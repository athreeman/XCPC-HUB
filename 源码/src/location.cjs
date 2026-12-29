const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");
const fallback = path.join(process.env.LOCALAPPDATA, "XCPC Hub");
const key = "Software\\XCPC Hub",
  marker = ".xcpchub-data",
  signature = "XCPC-HUB-DATA-1";
const parts = ["app-data", path.join("plugins", "cf-random-picker")];
const sys = path.join(process.env.SystemRoot, "System32");
function registered() {
  const cmd =
    "[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false);$ErrorActionPreference='Stop';$k=[Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Software\\XCPC Hub');if($k){[Console]::Write($k.GetValue('DataLocation',''))}";
  return execFileSync(
    path.join(sys, "WindowsPowerShell/v1.0/powershell.exe"),
    ["-NoProfile", "-NonInteractive", "-Command", cmd],
    { encoding: "utf8", windowsHide: true, timeout: 15000 },
  );
}
function register(dir) {
  execFileSync(
    path.join(sys, "reg.exe"),
    [
      "add",
      "HKCU\\" + key,
      "/v",
      "DataLocation",
      "/t",
      "REG_SZ",
      "/d",
      dir,
      "/f",
    ],
    { windowsHide: true },
  );
}
const same = (a, b) =>
  path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
function normal(dir) {
  return (
    fs.existsSync(dir) &&
    !fs.lstatSync(dir).isSymbolicLink() &&
    same(fs.realpathSync.native(dir), dir)
  );
}
function check(dir) {
  try {
    if (
      !path.isAbsolute(dir) ||
      !normal(dir) ||
      fs.readFileSync(path.join(dir, marker), "utf8") !== signature
    )
      throw Error();
    for (const part of parts) {
      const db = path.join(dir, part, "database.db");
      if (!normal(db) || !fs.statSync(db).isFile()) throw Error();
    }
  } catch {
    throw Error(
      "注册目录缺失、被重定向或数据不完整。请先退出程序，将原数据完整移回以下注册目录，再重新启动并迁移。\n" +
        dir,
    );
  }
}
function occupied(dir, stage) {
  return fs
    .readdirSync(dir)
    .some(
      (name) =>
        name !== stage &&
        (!same(dir, fallback) ||
          ["app-data", "plugins", marker].includes(name.toLowerCase())),
    );
}
function target(parent, source, repo) {
  const base = fs.realpathSync.native(parent);
  const dest =
    path.basename(base).toLowerCase() === "xcpc hub"
      ? base
      : path.join(base, "XCPC Hub");
  if (!/^[a-z]:\\/i.test(dest) || dest.length > 180)
    throw Error("请选择较短的本地磁盘路径");
  const inside = (a, b) =>
    same(a, b) ||
    path
      .resolve(b)
      .toLowerCase()
      .startsWith(path.resolve(a).toLowerCase() + path.sep);
  for (const block of [
    source,
    repo,
    path.dirname(process.execPath),
    process.env.SystemRoot,
    process.env.ProgramFiles,
    process.env["ProgramFiles(x86)"],
  ].filter(Boolean)) {
    if (inside(block, dest) || inside(dest, block))
      throw Error("请避开原数据、模板仓库、系统及程序安装目录");
  }
  if (fs.existsSync(dest) && (!normal(dest) || occupied(dest)))
    throw Error("目标目录已被占用，请选择其他位置。\n" + dest);
  return dest;
}
function scan(dir) {
  const result = [];
  function visit(rel) {
    const file = path.join(dir, rel),
      st = fs.lstatSync(file);
    if (st.isSymbolicLink()) throw Error("数据目录包含链接，请先检查：" + file);
    if (st.isDirectory()) {
      result.push([rel, null]);
      for (const name of fs.readdirSync(file).sort())
        visit(path.join(rel, name));
    } else if (st.isFile()) {
      const hash = crypto.createHash("sha256"),
        buf = Buffer.alloc(256 * 1024);
      const fd = fs.openSync(file, "r");
      try {
        let n;
        while ((n = fs.readSync(fd, buf, 0, buf.length, null)))
          hash.update(buf.subarray(0, n));
      } finally {
        fs.closeSync(fd);
      }
      result.push([rel, hash.digest("hex")]);
    } else throw Error("文件类型不支持：" + file);
  }
  parts.forEach(visit);
  return result;
}
function migrate(source, request) {
  check(source);
  const { parent, dest } = request;
  const config = path.join(source, "app-data", "config.json");
  const repo = fs.existsSync(config)
    ? JSON.parse(fs.readFileSync(config, "utf8")).repo
    : null;
  if (!same(target(parent, source, repo), dest))
    throw Error("目标位置发生变化");
  const files = scan(source);
  if (!fs.existsSync(dest)) fs.mkdirSync(dest);
  const stage = fs.mkdtempSync(path.join(dest, ".migration-"));
  try {
    for (const [rel, hash] of files) {
      const out = path.join(stage, rel);
      if (hash === null) fs.mkdirSync(out, { recursive: true });
      else
        fs.copyFileSync(
          path.join(source, rel),
          out,
          fs.constants.COPYFILE_EXCL,
        );
    }
    const expected = JSON.stringify(files);
    if (
      JSON.stringify(scan(stage)) !== expected ||
      JSON.stringify(scan(source)) !== expected
    )
      throw Error("数据校验失败或源文件已改变");
    if (occupied(dest, path.basename(stage))) throw Error("目标目录已改变");
    for (const item of ["app-data", "plugins"])
      fs.renameSync(path.join(stage, item), path.join(dest, item));
    fs.writeFileSync(path.join(dest, marker), signature, { flag: "wx" });
    check(dest);
    register(dest);
  } finally {
    try {
      fs.rmSync(stage, { recursive: true, force: true });
    } catch {}
  }
  let warning = "";
  try {
    if (
      !same(registered(), dest) ||
      JSON.stringify(scan(source)) !== JSON.stringify(files)
    )
      throw Error();
    for (const [rel, hash] of files.reverse()) {
      const f = path.join(source, rel);
      if (hash === null) fs.rmdirSync(f);
      else fs.unlinkSync(f);
    }
    fs.unlinkSync(path.join(source, marker));
    for (const f of [path.join(source, "plugins"), source])
      try {
        fs.rmdirSync(f);
      } catch {}
  } catch {
    warning = "\n原位置仍有文件，请核对后处理：" + source;
  }
  return warning;
}
function boot() {
  const saved = registered(),
    source = saved || fallback;
  if (saved) check(source);
  else if (fs.existsSync(source) && !normal(source))
    throw Error("默认目录被重定向，请恢复原路径：" + source);
  if (!saved && fs.existsSync(source)) {
    for (const rel of ["app-data", "plugins", parts[1]]) {
      const dir = path.join(source, rel);
      if (fs.existsSync(dir) && !normal(dir))
        throw Error(
          "数据目录已重定向，请将原文件移回注册目录后再迁移。\n" + source,
        );
    }
    if (fs.existsSync(path.join(source, marker))) check(source);
  }
  const arg = process.argv.find((x) => /^--hub-move=[a-f0-9]{32}$/.test(x));
  if (arg && saved) {
    const file = path.join(source, ".move-" + arg.split("=")[1]);
    if (fs.existsSync(file)) {
      try {
        const request = JSON.parse(fs.readFileSync(file, "utf8"));
        fs.unlinkSync(file);
        const warning = migrate(source, request);
        return {
          root: request.dest,
          notice: "用户数据已迁移至\n" + request.dest + warning,
        };
      } catch (e) {
        const actual = registered();
        if (actual !== source) throw e;
        return {
          root: source,
          notice: "迁移未完成，继续使用原目录。\n" + source + "\n" + e.message,
        };
      }
    }
  }
  return { root: source, initial: !saved };
}
function initialize(root) {
  const file = path.join(root, marker);
  if (!fs.existsSync(file)) fs.writeFileSync(file, signature, { flag: "wx" });
  check(root);
  register(root);
}
function plan(app, dialog, win, root, repo, restore = false) {
  const active = registered();
  if (!active || !same(root, active))
    throw Error(
      "登记路径与运行目录不一致，请恢复后再迁移。\n注册目录：" +
        (active || fallback) +
        "\n运行目录：" +
        root,
    );
  check(root);
  for (const rel of [
    "app-data/config.json",
    "plugins/cf-random-picker/config.json",
  ]) {
    const file = path.join(root, rel);
    if (fs.existsSync(file) && !normal(file))
      throw Error("配置被重定向，请先移回注册目录。\n" + root);
  }
  if (restore && same(root, fallback)) {
    dialog.showMessageBoxSync(win, {
      message: "当前已使用默认数据目录",
      detail: fallback,
    });
    return false;
  }
  const parent = restore
    ? path.dirname(fallback)
    : dialog.showOpenDialogSync(win, {
        title: "选择迁移位置（使用 XCPC Hub 专用文件夹）",
        properties: ["openDirectory", "createDirectory"],
      })?.[0];
  if (!parent) return false;
  const dest = target(parent, root, repo);
  if (
    dialog.showMessageBoxSync(win, {
      type: "question",
      buttons: ["取消", "迁移并重启"],
      defaultId: 0,
      cancelId: 0,
      message: restore
        ? "将用户数据迁回默认目录并重启 XCPC Hub？"
        : "迁移用户数据并重启 XCPC Hub？",
      detail:
        "当前位置：" +
        root +
        "\n迁移至：" +
        dest +
        "\n账号、配置、缓存和插件数据将随之移动。模板仓库保持原位。请等待复制和校验完成。",
    }) !== 1
  )
    return false;
  const id = crypto.randomBytes(16).toString("hex");
  fs.writeFileSync(
    path.join(root, ".move-" + id),
    JSON.stringify({ parent, dest }),
    { flag: "wx" },
  );
  app.relaunch({
    args: [
      ...process.argv.slice(1).filter((a) => !a.startsWith("--hub-move=")),
      "--hub-move=" + id,
    ],
  });
  return true;
}
module.exports = { boot, initialize, plan, registered, fallback };
