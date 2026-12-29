const path = require("node:path");

// The Windows installer retains the name electron.exe, so isPackaged can be false.
function canInstall(app, runtime, production) {
  if (!production || runtime.defaultApp || !runtime.resourcesPath) return false;
  const expected = path.join(runtime.resourcesPath, "app");
  return path.relative(expected, app.getAppPath()) === "" &&
    path.relative(path.join(expected, "out"), __dirname) === "";
}
module.exports = { canInstall };
