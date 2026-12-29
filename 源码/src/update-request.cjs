const { setTimeout: delay } = require("node:timers/promises");

// Chromium uses the system proxy. Inspect each redirect before following it.
function once(url, signal) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const req = require("electron").net.request({
      url, redirect: "manual", cache: "no-store", credentials: "omit",
    });
    req.setHeader("User-Agent", "XCPC-Hub/" + __APP_VERSION__);
    req.setHeader("Accept-Encoding", "identity");
    let body;
    const detach = () => signal.removeEventListener("abort", abort);
    function fail(error) {
      detach();
      if (body) body.destroy(error);
      else reject(error);
    }
    function abort() {
      fail(signal.reason);
      req.abort();
    }
    signal.addEventListener("abort", abort, { once: true });
    req.on("error", fail);
    req.once("redirect", (status, method, location) => {
      detach();
      resolve({ status, headers: new Headers({ location }) });
      req.abort();
    });
    req.once("response", (res) => {
      body = res;
      res.on("error", detach);
      res.once("end", detach);
      res.once("close", detach);
      resolve({ status: res.statusCode, headers: new Headers(res.headers), body: res });
    });
    req.end();
  });
}

async function updateRequest(url, signal) {
  try {
    return await once(url, signal);
  } catch (error) {
    if (signal.aborted || !/net::ERR_(CONNECTION_RESET|CONNECTION_CLOSED|NETWORK_CHANGED|TIMED_OUT)\b/.test(error.message))
      throw error;
    await delay(400, undefined, { signal });
    return once(url, signal);
  }
}
module.exports = { updateRequest };
