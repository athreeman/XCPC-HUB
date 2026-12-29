const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  os = require("node:os");
const { pipeline } = require("node:stream/promises");
const repo = "https://github.com/athreeman/XCPC-HUB/releases";
const api = "https://api.github.com/repos/athreeman/XCPC-HUB/releases";
async function request(url, signal, asset = false) {
  for (let i = 0; i < 5; i++) {
    const r = await fetch(url, {
      signal,
      redirect: "manual",
      headers: {
        "User-Agent": "XCPC-Hub/" + __APP_VERSION__,
        "Accept-Encoding": "identity",
      },
    });
    if (r.status === 200) return r;
    await r.body?.cancel();
    if (
      asset &&
      [301, 302, 303, 307, 308].includes(r.status) &&
      r.headers.has("location")
    ) {
      const u = new URL(r.headers.get("location"), url);
      if (
        ![
          "https://release-assets.githubusercontent.com",
          "https://objects.githubusercontent.com",
          "https://github-releases.githubusercontent.com",
        ].includes(u.origin) ||
        u.username ||
        u.password
      )
        throw Error("下载重定向地址不受信任");
      url = u.href;
      continue;
    }
    throw Error(
      [403, 429].includes(r.status)
        ? "GitHub 限制访问，请稍后重试"
        : "GitHub 请求失败 (" + r.status + ")",
    );
  }
  throw Error("下载重定向次数过多");
}
async function read(url, signal, max, asset = false) {
  const r = await request(url, signal, asset);
  let size = 0,
    buf = [];
  for await (const b of r.body) {
    size += b.length;
    if (size > max) throw Error("响应过大");
    buf.push(b);
  }
  return Buffer.concat(buf).toString();
}
function checksum(txt, name) {
  const lines = txt.split(/\r?\n/).filter((l) => l.endsWith(name));
  if (
    lines.length !== 1 ||
    !/^[a-fA-F0-9]{64} [ *]/.test(lines[0]) ||
    lines[0].slice(66) !== name
  )
    throw Error("校验清单缺失、重复或格式错误");
  return lines[0].slice(0, 64).toLowerCase();
}
function assets(r) {
  const name = "XCPC-Hub-" + r.version + "-x64.exe";
  if (r.fromPage) {
    const base = repo + "/download/" + r.tag_name + "/";
    return { name, url: base + name, sum: base + "SHA256SUMS.txt" };
  }
  function get(n, max) {
    const matches = r.assets.filter((a) => a.name === n),
      a = matches[0];
    const url = repo + "/download/" + r.tag_name + "/" + n;
    if (
      matches.length !== 1 ||
      a.browser_download_url !== url ||
      a.state !== "uploaded" ||
      !Number.isSafeInteger(a.size) ||
      a.size < 1 ||
      a.size > max
    )
      throw Error("发行附件不完整或不符合规范，请查看发布页");
    return { url, size: a.size };
  }
  return {
    name,
    ...get(name, 1024 ** 3),
    sum: get("SHA256SUMS.txt", 65536).url,
  };
}
async function download(r, signal, progress) {
  const a = assets(r),
    hash = checksum(
      await read(
        a.sum,
        AbortSignal.any([signal, AbortSignal.timeout(15000)]),
        65536,
        true,
      ),
      a.name,
    );
  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), "XCPC-Hub-")),
    file = path.join(dir, a.name);
  try {
    const combined = AbortSignal.any([signal, AbortSignal.timeout(1800000)]);
    const res = await request(a.url, combined, true);
    if (r.fromPage) {
      a.size = Number(res.headers.get("content-length"));
      if (!Number.isSafeInteger(a.size) || a.size < 1 || a.size > 1024 ** 3) {
        await res.body.cancel();
        throw Error("无法确认安装包大小，请打开发布页");
      }
    }
    let size = 0,
      last = 0;
    const start = Date.now();
    await pipeline(
      res.body,
      async function* (source) {
        for await (const b of source) {
          size += b.length;
          if (size > a.size) throw Error("安装包超出预期大小");
          const now = Date.now();
          if (now - last > 200 || size === a.size) {
            last = now;
            progress(size, a.size, (size * 1000) / Math.max(now - start, 1));
          }
          yield b;
        }
      },
      fs.createWriteStream(file + ".part", { flags: "wx" }),
      { signal: combined },
    );
    if (size !== a.size) throw Error("安装包下载不完整");
    progress();
    const h = crypto.createHash("sha256");
    for await (const b of fs.createReadStream(file + ".part", { signal }))
      h.update(b);
    if (h.digest("hex") !== hash) throw Error("SHA-256 校验失败，已阻止安装");
    signal.throwIfAborted();
    await fs.promises.rename(file + ".part", file);
    return { dir, file, hash };
  } catch (e) {
    await clean(dir);
    throw e;
  }
}
async function clean(dir) {
  if (dir)
    await fs.promises
      .rm(dir, { recursive: true, force: true, maxRetries: 3 })
      .catch(() => {});
}
module.exports = { read, repo, api, download, clean, checksum, assets };
