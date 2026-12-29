const test = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
test(
  "move verified files with mock registry and restart, reject missing data",
  { skip: process.platform !== "win32" },
  (t) => {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), "hub-location-"));
    t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
    let record = "",
      restart;
    const fakeProcess = {
      env: { ...process.env, LOCALAPPDATA: temp },
      argv: ["test"],
      execPath: process.execPath,
    };
    const mod = { exports: {} };
    function imports(id) {
      if (id !== "node:child_process") return require(id);
      return {
        execFileSync(file, args) {
          if (file.endsWith("reg.exe")) record = args[args.indexOf("/d") + 1];
          else if (file.endsWith("powershell.exe")) return record;
          else throw Error("Unexpected process");
        },
      };
    }
    new Function(
      "require",
      "module",
      "process",
      fs.readFileSync(path.join(__dirname, "../src/location.cjs"), "utf8"),
    )(imports, mod, fakeProcess);
    const api = mod.exports,
      old = api.boot().root;
    assert.equal(old, path.join(temp, "XCPC Hub"));
    const files = [
      "app-data/database.db",
      "plugins/cf-random-picker/database.db",
      "app-data/profile/中文 示例.txt",
      "app-data/config.json",
    ];
    for (const name of files) {
      const f = path.join(old, name);
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, name.endsWith("json") ? "{}" : name);
    }
    fs.writeFileSync(path.join(old, "personal.txt"), "keep");
    api.initialize(old);
    let target = path.join(temp, "用户 资料");
    fs.mkdirSync(target);
    const app = { relaunch: ({ args }) => (restart = args) };
    const dialog = {
      showOpenDialogSync: () => [target],
      showMessageBoxSync: () => 1,
    };
    assert.throws(() => api.plan(app, dialog, null, old, target), /模板仓库/);
    assert.equal(api.plan(app, dialog, null, old), true);
    fakeProcess.argv = ["test", ...restart];
    const moved = api.boot();
    assert.equal(moved.root, path.join(target, "XCPC Hub"), moved.notice);
    assert.equal(record, moved.root);
    for (const name of files) {
      assert.equal(
        fs.readFileSync(path.join(record, name), "utf8"),
        name.endsWith("json") ? "{}" : name,
      );
      assert.equal(fs.existsSync(path.join(old, name)), false);
    }
    assert.equal(
      fs.readFileSync(path.join(old, "personal.txt"), "utf8"),
      "keep",
    );
    target = path.join(temp, "changed");
    fs.mkdirSync(target);
    api.plan(app, dialog, null, record);
    fs.mkdirSync(path.join(target, "XCPC Hub"));
    fs.writeFileSync(path.join(target, "XCPC Hub", "occupied"), "keep");
    fakeProcess.argv = ["test", ...restart];
    assert.match(api.boot().notice, /迁移未完成/);
    assert.equal(record, moved.root);
    fs.mkdirSync(path.join(old,"app-data"));
    assert.throws(()=>api.plan(app,dialog,null,record,null,true),/占用/);
    fs.rmdirSync(path.join(old,"app-data"));
    assert.equal(api.plan(app,dialog,null,record,null,true),true);
    fakeProcess.argv=["test",...restart];
    const restored=api.boot();
    assert.equal(restored.root,old,restored.notice);
    assert.equal(record,old);
    assert.equal(fs.readFileSync(path.join(old,"personal.txt"),"utf8"),"keep");
    for(const name of files) assert.ok(fs.existsSync(path.join(old,name)));
    assert.equal(api.plan(app,dialog,null,record,null,true),false);
    fs.renameSync(record, record + "-moved");
    assert.throws(() => api.boot(), /注册目录/);
  },
);
