const fs = require("fs"),
  path = require("path"),
  os = require("os"),
  assert = require("assert/strict");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "hub-float-"));
const src = fs.readFileSync("out/main.cjs", "utf8");
function replace(s, a, b) {
  assert.equal(s.split(a).length, 2, a);
  return s.replace(a, () => b);
}
let test = replace(src, "location.boot()", JSON.stringify({ root: temp }));
test = replace(test, "app.requestSingleInstanceLock()", "true");
test = replace(
  test,
  'require("electron").net.fetch(url, init)',
  'Promise.reject(Error("offline"))',
);
test = replace(
  test,
  "pick = require_picker().pickerService({",
  `
ps.set({params:{min:"800",max:"1600",count:"5",years:"1",tags:["math"],mode:"any"}});
ps.save("users",{demo:{name:"Demo",order:1}});
pick = require_picker().pickerService({`,
);
test = replace(test, "core?.start();", "");
test = test.replace(
  /(pick = require_picker\(\).pickerService\(\{[\s\S]*?)\bquery,/,
  '$1query:async url=>String(url).includes("problemset")?{problems:Array.from("ABCDE",index=>({type:"PROGRAMMING",contestId:123,index,name:"Sample "+index,rating:1200,tags:["math"]}))}:String(url).includes("contest.list")?[{id:123,startTimeSeconds:Math.floor(Date.now()/1000)-86400}]:[],',
);
async function verify() {
  const assert = require("assert/strict"),
    wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const ui = (w, s) => w.webContents.executeJavaScript(s);
  async function until(w, s) {
    for (let n = 0; n < 130; n++) {
      if (await ui(w, s)) return;
      await wait(100);
    }
    throw Error(s + " " + (await ui(w, "document.body.innerText")));
  }
  const click = async (w, label) =>
    ui(
      w,
      '[...document.querySelectorAll("button")].find(b=>b.innerText.includes(' +
        JSON.stringify(label) +
        ")||b.title===" +
        JSON.stringify(label) +
        ").click()",
    );
  await until(win, "hub.picker().then(x=>!!x.env)");
  await ui(win, "hub.openFloat()");
  await wait(450);
  const f = floating;
  assert(f.isAlwaysOnTop());
  await until(f, 'document.querySelector(".primary:enabled")!==null');
  await click(f, "一键抽题");
  await until(f, 'document.querySelectorAll(".cfItem").length===2');
  await click(f, "更多 (");
  await until(f, 'document.querySelectorAll(".cfItem").length===5');
  await wait(250);
  assert(await ui(f, "document.body.scrollHeight<=innerHeight+1"));
  await ui(
    f,
    'document.querySelector(".cfFloat").dispatchEvent(new MouseEvent("mouseout",{bubbles:true}))',
  );
  await until(f, 'document.querySelectorAll(".cfItem").length===2');
  await click(f, "更多设置选项");
  await until(win, 'document.body.innerText.includes("抽题条件")');
  await click(win, "打开抽题浮窗");
  assert(f === floating);
  await click(f, "删除此题");
  await until(win, 'document.body.innerText.includes("现有 4 题")');
  await click(f, "撤销删除");
  await until(win, 'document.body.innerText.includes("现有 5 题")');
  await click(f, "清空本批");
  await wait(100);
  await click(f, "确定清空");
  await until(win, '!document.body.innerText.includes("清空本批")');
  await click(f, "关闭浮窗");
  await wait(200);
  assert(!floating);
}
test = replace(
  test,
  "pick.start();",
  `pick.start();(${verify.toString()})().then(()=>{fs.writeFileSync(${JSON.stringify(path.join(temp, "result"))},"PASS");app.exit(0)},e=>{fs.writeFileSync(${JSON.stringify(path.join(temp, "result"))},String(e.stack));app.exit(1)});`,
);
fs.writeFileSync(
  path.join(temp, "package.json"),
  JSON.stringify({ name: "float-test", main: "main.cjs" }),
);
fs.cpSync("out", temp, { recursive: true });
fs.writeFileSync(
  path.join(temp, "main.cjs"),
  replace(
    test,
    'path.join(app.getAppPath(), "runtime")',
    JSON.stringify(path.resolve("runtime")),
  ),
);
require("child_process").spawnSync("runtime/dev/electron.exe", [temp], {
  timeout: 35000,
  stdio: "inherit",
});
const result = fs.readFileSync(path.join(temp, "result"), "utf8");
console.log(result);
assert.equal(result, "PASS");
