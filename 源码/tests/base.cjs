const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("fs"),
  { store, logger } = require("../src/store.cjs");
test("迁移、重启、写入失败与日志", () => {
  const dir = fs.mkdtempSync(
    require("path").join(require("os").tmpdir(), "测试 hub "),
  );
  let s = store(dir);
  s.save("x", [1]);
  s.set({ theme: "dark" });
  s.close();
  s = store(dir);
  assert.equal(s.config.theme, "dark");
  s.db.exec("pragma query_only=on");
  assert.throws(() => s.save("x", []));
  assert.deepEqual(s.read("x"), [1]);
  s.close();
  const log = logger(dir);
  log.add("ok");
  assert.match(log.view(), /ok/);
  log.clear();
  assert.equal(log.view(), "");
  fs.rmSync(dir, { recursive: true });
});
