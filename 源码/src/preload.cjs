const { contextBridge, ipcRenderer } = require("electron");
const names =
  "updateCheck updateStatus updateDownload updateCancel updateDiscard updateOpenRelease updateInstall contestReminder contestFeed contestFeedRefresh contestLink openFloat closeFloat floatHeight pickerSettings dataLocation migrateData preferences option draft quit logs openLogs clearLogs problem snapshot sync cancel unbind resolve history records choose tree read save manage exportZip picker parameters draw member remove undo clear python migrate".split(
    " ",
  );
const bridge = Object.fromEntries(
  names.map((name) => [
    name,
    (...args) => ipcRenderer.invoke("hub", name, ...args),
  ]),
);
bridge.subscribe = (fn) => {
  const listener = (_, ...args) => fn(...args);
  ipcRenderer.on("update", listener);
  return () => ipcRenderer.removeListener("update", listener);
};
contextBridge.exposeInMainWorld("hub", bridge);
