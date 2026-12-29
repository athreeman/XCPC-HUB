const fs = require("fs"),
  es = require("esbuild");
fs.mkdirSync("out", { recursive: true });
for (const name of ["main", "preload", "ui"]) {
  const ui = name === "ui";
  es.buildSync({
    entryPoints: ["src/" + name + (ui ? ".tsx" : ".cjs")],
    bundle: true,
    define: {
      __PRODUCTION_BUILD__: JSON.stringify(process.argv.includes("--production")),
      __APP_VERSION__: JSON.stringify(require("./package.json").version),
      ...(ui && process.argv.includes("--production")
        ? { "process.env.NODE_ENV": '"production"' }
        : {}),
    },
    platform: ui ? "browser" : "node",
    external: ui ? [] : ["electron"],
    jsx: "automatic",
    outfile: "out/" + name + (ui ? ".js" : ".cjs"),
  });
}
fs.copyFileSync("src/index.html", "out/index.html");
fs.mkdirSync("out/assets", { recursive: true });
fs.copyFileSync("assets/icon.ico", "out/assets/icon.ico");
fs.copyFileSync("assets/icon.png", "out/assets/icon.png");
fs.cpSync("picker", "runtime/picker", { recursive: true });
