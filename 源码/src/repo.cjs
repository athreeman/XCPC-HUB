const fs = require("fs"),
  path = require("path"),
  Zip = require("adm-zip");
const { execFile } = require("child_process");
const inside = (a, b) => {
  const rel = path.relative(a, b);
  return (
    !rel ||
    (!rel.startsWith(".." + path.sep) && rel !== ".." && !path.isAbsolute(rel))
  );
};
function rootPath(dir, blocked) {
  if (
    !dir ||
    !path.isAbsolute(dir) ||
    !fs.statSync(dir).isDirectory() ||
    fs.lstatSync(dir).isSymbolicLink()
  )
    throw Error("目录无效，请重新选择");
  const root = fs.realpathSync.native(dir);
  if (blocked.some((b) => inside(b, root) || inside(root, b)))
    throw Error("仓库不能与安装目录或应用数据重叠");
  return root;
}
function locate(root, rel, create = false) {
  if (typeof rel !== "string" || path.isAbsolute(rel))
    throw Error("无效相对路径");
  let p = root;
  for (const part of rel ? rel.split("/") : []) {
    if (
      !part ||
      /[\\:*?"<>|\x00-\x1f]|[ .]$/.test(part) ||
      /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(part)
    )
      throw Error("名称无效");
    p = path.join(p, part);
    try {
      const st = fs.lstatSync(p);
      if (
        st.isSymbolicLink() ||
        !inside(root, fs.realpathSync.native(p)) ||
        (st.isFile() && st.nlink > 1)
      )
        throw Error("不允许链接 " + rel);
    } catch (e) {
      if (create && e.code === "ENOENT" && p === path.join(root, rel)) return p;
      throw e;
    }
  }
  if (create) throw Error("同名对象已存在");
  return p;
}
function version(file) {
  const t = fs.statSync(file, { bigint: true });
  return [t.ino, t.size, t.mtimeNs, t.ctimeNs].join(":");
}
function read(root, rel) {
  const file = locate(root, rel);
  if (fs.statSync(file).size > 8388608)
    throw Error("文件超过 8 MiB，请使用打开方式");
  const stamp = version(file),
    buf = fs.readFileSync(file);
  if (stamp !== version(file)) throw Error("文件正在变化，请重载");
  const encoding = buf[0] === 255 && buf[1] === 254 ? "utf16le" : "utf8";
  const content = buf.toString(encoding);
  if (content.includes("\0") || !Buffer.from(content, encoding).equals(buf))
    return { content: buf.toString("utf8"), readonly: true };
  return {
    content: content.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n"),
    stamp,
    readonly:
      /\r(?!\n)/.test(content) ||
      (/\r\n/.test(content) && /(?<!\r)\n/.test(content)),
    encoding,
    bom: content.startsWith("\uFEFF"),
    eol: content.includes("\r\n") ? "\r\n" : "\n",
  };
}
function save(root, rel, text, stamp, as) {
  if (typeof text !== "string" || text.length > 8388608)
    throw Error("文件过大，单文件限制 8 MiB");
  const file = locate(root, rel),
    meta = read(root, rel);
  if (meta.readonly || typeof text !== "string") throw Error("只读文件");
  if (!as && meta.stamp !== stamp) throw Error("版本冲突，请重载、另存或取消");
  const bytes = Buffer.from(
    (meta.bom ? "\uFEFF" : "") + text.replace(/\r?\n/g, meta.eol),
    meta.encoding,
  );
  if (bytes.length > 8388608) throw Error("文件超过 8 MiB，无法安全回读");
  if (as) {
    fs.writeFileSync(locate(root, as, true), bytes, { flag: "wx" });
    return;
  }
  const tmp = file + "." + crypto.randomUUID() + ".tmp";
  fs.writeFileSync(tmp, bytes, { flag: "wx" });
  try {
    if (version(locate(root, rel)) !== stamp) throw Error("版本冲突");
    fs.renameSync(tmp, file);
  } finally {
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
  }
}
function tree(root, dir) {
  return fs
    .readdirSync(locate(root, dir), { withFileTypes: true })
    .map((x) => ({
      name: x.name,
      dir: x.isDirectory(),
      link: x.isSymbolicLink(),
      rel: [dir, x.name].filter(Boolean).join("/"),
    }))
    .sort(
      (a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name),
    );
}
function manifest(root, dir = "", list = []) {
  for (const node of tree(root, dir)) {
    const file = locate(root, node.rel);
    list.push({ ...node, stamp: version(file) });
    if (node.dir) manifest(root, node.rel, list);
  }
  return list;
}
async function zip(root, target, validate = () => {}) {
  const out = path.join(
    fs.realpathSync.native(path.dirname(target)),
    path.basename(target),
  );
  if (
    !out.toLowerCase().endsWith(".zip") ||
    inside(root, out) ||
    (fs.existsSync(out) && fs.lstatSync(out).isSymbolicLink())
  )
    throw Error("请选择仓库外 ZIP");
  const old = fs.existsSync(out) ? version(out) : null;
  const tmp = out + "." + crypto.randomUUID() + ".tmp";
  const list = manifest(root),
    z = new Zip();
  for (const n of list) {
    const file = locate(root, n.rel);
    z.addFile(
      n.rel + (n.dir ? "/" : ""),
      n.dir ? Buffer.alloc(0) : await fs.promises.readFile(file),
    );
  }
  const buf = await new Promise((ok, no) => z.toBuffer(ok, no));
  await fs.promises.writeFile(tmp, buf, { flag: "wx" });
  try {
    const result = new Zip(tmp);
    if (result.getEntries().length !== list.length || !result.test())
      throw Error("压缩校验失败");
    for (const n of list)
      if (
        !n.dir &&
        !result.readFile(n.rel).equals(fs.readFileSync(locate(root, n.rel)))
      )
        throw Error("校验失败 " + n.rel);
    if (JSON.stringify(manifest(root)) !== JSON.stringify(list))
      throw Error("文件树已改变");
    validate();
    if ((fs.existsSync(out) ? version(out) : null) !== old)
      throw Error("目标 ZIP 已变化");
    fs.renameSync(tmp, out);
  } finally {
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
  }
}
function repoService({ s, win, dialog, shell, blocked, confirmAction }) {
  let token = crypto.randomUUID();
  function current(id) {
    if (id !== token) throw Error("仓库已切换");
    return rootPath(s.config.repo, blocked);
  }
  return {
    choose(open) {
      if (open) {
        const folder = dialog.showOpenDialogSync(win, {
          properties: ["openDirectory", "createDirectory"],
        })?.[0];
        if (folder) {
          s.set({ repo: rootPath(folder, blocked) });
          token = crypto.randomUUID();
        }
      }
      return { token, path: s.config.repo };
    },
    tree: (id, dir, search) =>
      search
        ? manifest(current(id)).filter((x) =>
            x.rel.toLowerCase().includes(search.toLowerCase()),
          )
        : tree(current(id), dir),
    read: (id, rel) => read(current(id), rel),
    save: (id, ...args) => save(current(id), ...args),
    async manage(id, op, rel, to) {
      const root = current(id);
      if (!rel) throw Error("请选择对象");
      const file = locate(root, rel, ["file", "folder"].includes(op));
      if ((op === "delete" || op === "move") && fs.statSync(file).isDirectory())
        manifest(root, rel);
      if (op === "file") fs.writeFileSync(file, "", { flag: "wx" });
      else if (op === "folder") fs.mkdirSync(file);
      else if (op === "move") fs.renameSync(file, locate(root, to, true));
      else if (op === "delete" && confirmAction("移入回收站？\n" + rel))
        await shell.trashItem(file);
      else if (op === "open" && fs.statSync(file).isFile())
        execFile(
          path.join(process.env.SystemRoot, "System32", "rundll32.exe"),
          ["shell32.dll,OpenAs_RunDLL", file],
          { windowsHide: true },
          () => {},
        );
    },
    async exportZip(id) {
      const root = current(id),
        file = dialog.showSaveDialogSync(win, {
          defaultPath: "模板.zip",
          filters: [{ name: "ZIP", extensions: ["zip"] }],
          properties: ["showOverwriteConfirmation"],
        });
      if (!file) return false;
      if (
        blocked.some((d) =>
          inside(d, fs.realpathSync.native(path.dirname(file))),
        )
      )
        throw Error("不能导出到应用管理目录");
      await zip(root, file, () => current(id));
      return true;
    },
  };
}
module.exports = { repoService, rootPath, locate, read, save, zip };
