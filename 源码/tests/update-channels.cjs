const test = require("node:test");
const assert = require("node:assert/strict");
const repo = "https://github.com/athreeman/XCPC-HUB/releases";
const api = "https://api.github.com/repos/athreeman/XCPC-HUB/releases";
global.__APP_VERSION__ = "1.3.2";
require.cache[require.resolve("electron")] = { loaded: true, exports: {} };
let version, pages;
async function read(url) {
  if (url === api + "/latest") return JSON.stringify({
    id: 22, draft: false, prerelease: false, tag_name: "v" + version,
    html_url: repo + "/tag/v" + version, assets: [],
  });
  if (url.startsWith(api)) throw Error("GitHub 限制访问");
  return pages[url];
}
require.cache[require.resolve("../src/update-download.cjs")] = { loaded: true, exports: { read, repo, api, clean: async () => {} } };
const { parseListings, previewListing } = require("../src/update-list.cjs");
const { create } = require("../src/updater.cjs");
function section(v, pre = true) {
  return '<section data-release-anchor="release-v'+v+'"><a href="/athreeman/XCPC-HUB/releases/tag/v'+v+'">Title</a>'+
    (pre ? '<span>Pre-release</span>' : '')+'<div data-test-selector="body-content"><p>Pre-release</p></div></section>';
}
test("API 限流后读取多页，排除正式版与正文中的伪标记", async () => {
  pages = { [repo]: section("1.4.0-beta.5")+section("1.6.0-rc.1",false)+'<a rel="next">',
    [repo+"?page=2"]: section("1.4.0-rc.1")+section("1.5.0",false) };
  const r = await previewListing(new AbortController().signal);
  assert.equal(r.version, "1.4.0-rc.1");
  assert.equal(r.html_url, repo + "/tag/v1.4.0-rc.1");
  assert.equal(r.fromPage,true);
  assert.equal(parseListings(section("1.3.1", false)).best, undefined);
  assert.throws(()=>parseListings("<html>access denied</html>"));
});
test("手动检查预览版不被后台检查覆盖，点击提醒后才显示正式版", async t => {
  const events = [];
  let first, daily;
  t.mock.method(global,"setTimeout",f=>{first=f;});
  t.mock.method(global,"setInterval",f=>{daily=f;});
  const make = enabled => create({startupEnabled:()=>enabled,emit:(...e)=>events.push(e),log:{add:assert.fail}});
  const off = make(false);
  off.start();
  assert.equal(first,undefined);
  await off.stop();
  const hub = make(true);
  hub.start();
  pages = {[repo]:section("1.4.0-beta.1")};
  const m = hub.methods;
  await m.updateCheck("beta");
  assert.equal(m.updateStatus().version,"1.4.0-beta.1");
  version="1.3.3";
  first();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(m.updateStatus().channel,"beta");
  assert.equal(m.updateStatus().noticeVersion,version);
  assert.equal(m.updateNotice(version,true),true);
  assert.equal(m.updateStatus().channel,"stable");
  await daily();
  assert.equal(m.updateStatus().noticeVersion,undefined);
  version="1.3.4";
  await daily();
  assert.ok(m.updateNotice(version,false));
  for(version of ["1.3.1","1.3.2"]) await daily();
  assert.deepEqual(events.filter(([k,v])=>k==="stableNotice"&&v).map(e=>e[1]),["1.3.3","1.3.4"]);
  await hub.stop();
});

