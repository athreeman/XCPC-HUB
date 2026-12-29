const { compare, pattern } = require("./update-version.cjs");
const { read, repo } = require("./update-download.cjs");

// Restrict matching to release headers. Never use a link in release notes as a download URL.
function parseListings(html) {
  const sections = html.split(/<section\b[^>]*\bdata-release-anchor="release-/i).slice(1);
  const invalid = () => new Error("无法确认 GitHub 预览版列表，请打开发布页查看");
  if (!sections.length) throw invalid();
  let best;
  for (const section of sections) {
    const tag = section.split('"', 1)[0];
    const header = section.split(/data-test-selector="body-content"|class="markdown-body|<include-fragment|<\/section>/i, 1)[0];
    const version = tag.replace(/^v/, "");
    if (!pattern.test(version) || !version.includes("-")) continue;
    if (!header.includes('href="' + new URL(repo).pathname + '/tag/' + tag + '"')) throw invalid();
    if (!/>\s*Pre-release\s*</i.test(header)) continue;
    if (!best || compare(version, best.version) > 0)
      best = { version, tag_name: tag, id: tag, html_url: repo + "/tag/" + tag,
        prerelease: true, fromPage: true,
        body: "已通过 GitHub 发布列表确认预览版。请打开发布页查看更新说明。" };
  }
  const next = /<a\b[^>]*(?:rel="next"|class="[^"]*next_page|aria-label="Next [Pp]age")[^>]*>/i.test(html);
  return { best, next };
}

async function previewListing(signal) {
  let best;
  for (let page = 1; page <= 10; page++) {
    const html = await read(repo + (page === 1 ? "" : "?page=" + page), signal, 4194304);
    const result = parseListings(html);
    if (result.best && (!best || compare(result.best.version, best.version) > 0))
      best = result.best;
    if (!result.next) return best;
  }
  throw Error("预览版列表过长，请打开发布页查看");
}
module.exports = { parseListings, previewListing };
