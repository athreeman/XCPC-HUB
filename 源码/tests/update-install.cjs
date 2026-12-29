const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");

test("正式安装版 electron.exe 允许更新，开发版和不匹配的资源目录仍被拦截", t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "hub-layout-"));
  t.after(() => fs.rmSync(root, {recursive:true, force:true}));
  const dir = path.join(root, "app", "out");
  fs.mkdirSync(dir, {recursive:true});
  const file = path.join(dir, "update-install.cjs");
  fs.copyFileSync(require.resolve("../src/update-install.cjs"), file);
  const {canInstall} = require(file);
  const app = {isPackaged:false, getAppPath:()=>path.dirname(dir)};
  const runtime = {resourcesPath:root};
  assert.ok(canInstall(app,runtime,true));
  assert.ok(!canInstall(app,runtime,false));
  assert.ok(!canInstall(app,{...runtime,defaultApp:true},true));
  assert.ok(!canInstall({...app,getAppPath:()=>root},runtime,true));
  assert.ok(!require("../src/update-install.cjs").canInstall(app,runtime,true));
});
