const test = require("node:test");
const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { Readable } = require("node:stream");
const { read, repo } = require("../src/update-download.cjs");
const { updateRequest } = require("../src/update-request.cjs");
global.__APP_VERSION__ = require("../package.json").version;
const electron = require.resolve("electron");
let steps;
const net = {
  request(options) {
    assert.equal(options.redirect, "manual");
    const req = new EventEmitter();
    req.setHeader = () => {};
    req.abort = () => req.emit("abort");
    req.end = () => steps.shift()(req, options);
    return req;
  },
};
require.cache[electron] = { loaded: true, exports: { net } };
const redirect = url => req => req.emit("redirect", 302, "GET", url);
const ok = req => req.emit("response", Object.assign(
  Readable.from([Buffer.from("ok")]), { statusCode: 200, headers: {} }));
test("更新附件仅跟随允许的 HTTPS 跳转", async () => {
  const signal = new AbortController().signal;
  steps = [redirect("https://release-assets.githubusercontent.com/file"), ok];
  assert.equal(await read(repo, signal, 10, true), "ok");
  for (const url of ["https://example.org/file", "http://release-assets.githubusercontent.com/file", "https://user@release-assets.githubusercontent.com/file"]) {
    steps = [redirect(url)];
    await assert.rejects(read(repo, signal, 10, true), /不受信任/);
  }
});
test("更新请求被取消时终止底层连接", async () => {
  const c = new AbortController();
  let aborted = false;
  steps = [req => req.on("abort", () => { aborted = true; })];
  const pending = updateRequest(repo, c.signal);
  c.abort();
  await assert.rejects(pending, { name: "AbortError" });
  assert.ok(aborted);
});
test("临时错误仅重试一次", async () => {
  const reset = req => req.emit("error", Error("net::ERR_CONNECTION_RESET"));
  steps = [reset, reset, ok];
  await assert.rejects(read(repo, new AbortController().signal, 10), /CONNECTION_RESET/);
  assert.equal(steps.length, 1);
});
