const { test } = require("node:test"),
  a = require("node:assert/strict"),
  fs = require("fs"),
  path = require("path"),
  Zip = require("adm-zip"),
  { repoService, locate, read, save, zip } = require("../src/repo.cjs");
test("目录边界、冲突和 ZIP", async () => {
  const base = fs.mkdtempSync(path.join(require("os").tmpdir(), "模板 验收")),
    root = path.join(base, "代码"),
    target = base + "/out.zip";
  fs.mkdirSync(root + "/空 文件夹", { recursive: true });
  fs.mkdirSync(base + "/other");
  const name = "例 子.cpp";
  fs.writeFileSync(root + "/" + name, "abc\r\n");
  fs.writeFileSync(root + "/不可解码.txt", Buffer.from([255, 255, 0, 19]));
  a.equal(read(root, "不可解码.txt").readonly, true);
  a.throws(() => save(root, "不可解码.txt", "change", null));
  fs.writeFileSync(root + "/隐藏.md", "正文");
  require("child_process").execFileSync("attrib", [
    "+H",
    path.join(root, "隐藏.md"),
  ]);
  const old = read(root, name);
  a.equal(old.content, "abc\n");
  save(root, name, "b\n", old.stamp);
  a.equal(fs.readFileSync(root + "/" + name, "utf8"), "b\r\n");
  a.throws(() => save(root, name, "c", old.stamp));
  a.throws(() => locate(root, "../a"));
  a.throws(() => locate(root, name, true));
  await a.rejects(zip(root, root + "/a.zip"));
  fs.symlinkSync(base + "/other", root + "/link", "junction");
  await a.rejects(zip(root, target));
  fs.unlinkSync(root + "/link");
  const config = { repo: root },
    m = repoService({
      s: { config, set: (x) => Object.assign(config, x) },
      blocked: [],
      dialog: {
        showOpenDialogSync: () => [base + "/other"],
        showSaveDialogSync: () => null,
      },
    });
  const id = m.choose(false).token;
  a.equal(await m.exportZip(id), false);
  await a.rejects(
    zip(root, target, () => {
      throw Error("切换");
    }),
  );
  a.equal(fs.existsSync(target), false);
  await zip(root, target);
  const z = new Zip(target);
  a.equal(z.readFile("隐藏.md").toString(), "正文");
  a.ok(z.getEntry("空 文件夹/"));
  a.ok(z.readFile(name).equals(fs.readFileSync(root + "/" + name)));
  z.extractAllTo(base + "/解压");
  a.ok(
    fs
      .readFileSync(base + "/解压/" + name)
      .equals(fs.readFileSync(root + "/" + name)),
  );
  m.choose(true);
  a.throws(() => m.save(id, name, "x", old.stamp));
  a.equal(read(root, name).content, "b\n");
  fs.rmSync(base, { recursive: true });
});
