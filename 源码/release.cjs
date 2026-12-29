const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const { version } = require("./package.json"),
  lock = require("./package-lock.json");
require("./src/update-version.cjs").parts(version);
if (lock.version !== version || lock.packages[""].version !== version)
  throw Error("版本与锁文件不一致");
const run = (cmd, ...args) =>
  require("node:child_process").execFileSync(cmd, args, { stdio: "inherit" });
const names = ["", "Uninstaller-"].map(
  (p) => "XCPC-Hub-" + p + version + "-x64.exe",
);
function compile(mode, out) {
  run(
    path.join(
      process.env.SystemRoot,
      "Microsoft.NET",
      "Framework64",
      "v4.0.30319",
      "csc.exe",
    ),
    "/nologo",
    "/optimize+",
    "/platform:x64",
    "/codepage:65001",
    "/win32icon:assets\\icon.ico",
    "/target:" + (mode === "COMPARE" ? "exe" : "winexe"),
    "/define:" + mode,
    "/out:" + path.normalize(out),
    "scripts\\Tools.cs",
  );
}
exports.helpers = () => {
  compile("COMPARE", "runtime/compare.exe");
};
if (require.main === module) {
  const mode = process.argv[2];
  fs.mkdirSync("release", { recursive: true });
  if (mode === "all") {
    run(process.execPath, "build.cjs", "--production");
    run(process.execPath, "package.cjs");
  }
    run(
      "runtime/nsis/makensis.exe",
      "/V2",
      "/INPUTCHARSET",
      "UTF8",
      "/DAPP_VERSION=" + version,
      "uninstall-tool.nsi",
    );
  if (mode === "all") {
    fs.mkdirSync("../release", { recursive: true });
    const lines = names.map((name) => {
      const file = "../release/" + name;
      fs.copyFileSync("release/" + name, file);
      return (
        crypto
          .createHash("sha256")
          .update(fs.readFileSync(file))
          .digest("hex") +
        "  " +
        name
      );
    });
    fs.writeFileSync("../release/SHA256SUMS.txt", lines.join("\n") + "\n");
    console.log(lines.join("\n"));
  }
}
