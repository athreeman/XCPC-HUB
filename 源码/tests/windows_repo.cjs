// Windows export service integration, with a deterministic destination dialog.
const { test } = require("node:test");
const a = require("node:assert/strict");
const path = require("node:path"),
  fs = require("node:fs"),
  Zip = require("adm-zip");
const { repoService } = require("../src/repo.cjs");
test("多层中文路径、隐藏文件、另存、切目录与导出回读", async () => {
  const work = fs.mkdtempSync(
    path.join(require("node:os").tmpdir(), "验收 repo "),
  );
  const dir = path.join(work, "例子"),
    alt = path.join(work, "空 仓库"),
    out = path.join(work, "代码 模板.zip");
  fs.mkdirSync(dir);
  fs.mkdirSync(alt);
  const config = { repo: dir };
  const m = repoService({
    s: {
      config,
      set(v) {
        Object.assign(config, v);
      },
    },
    blocked: [],
    dialog: { showOpenDialogSync: () => [alt], showSaveDialogSync: () => out },
  });
  const token = m.choose(false).token;
  try {
    await m.manage(token, "folder", "数组");
    await m.manage(token, "folder", "空 目录");
    await m.manage(token, "file", "数组/a.cpp");
    await m.manage(token, "move", "数组/a.cpp", "数组/模板.cpp");
    const name = "数组/模板.cpp";
    a.equal(m.read(token, name).content, "");
    const version = m.read(token, name).stamp;
    fs.writeFileSync(path.join(dir, name), "外部改动");
    a.throws(() => m.save(token, name, "旧", version));
    m.save(token, name, "另存", version, "新 模板.cpp");
    a.equal(m.read(token, name).content, "外部改动");
    a.ok(await m.exportZip(token));
    const z = new Zip(out);
    z.extractAllTo(alt);
    for (const p of [name, "新 模板.cpp"]) {
      const file = path.join(dir, p);
      a.ok(fs.readFileSync(file).equals(fs.readFileSync(path.join(alt, p))));
    }
    a.ok(fs.statSync(alt + "/空 目录").isDirectory());
    m.choose(true);
    a.throws(() => m.save(token, name, "x", version));
    a.ok(fs.statSync(out).isFile());
    console.log("archive verified bytes", fs.statSync(out).size);
  } finally {
    fs.rmSync(work, { force: true, recursive: true });
  }
});
