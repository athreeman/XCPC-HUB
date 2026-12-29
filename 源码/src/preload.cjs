const { contextBridge, ipcRenderer } = require("electron");
const names =
  "teamList teamRemember teamLedger teamView teamDetails teamChange teamSync teamCancel updateCheck updateNotice updateStatus updateDownload updateCancel updateDiscard updateOpenRelease updateInstall contestReminder contestFeed contestFeedRefresh contestLink openFloat closeFloat floatHeight pickerSettings dataLocation migrateData preferences option draft quit logs openLogs clearLogs problem snapshot sync cancel unbind resolve history records choose tree read save manage exportZip picker parameters draw member remove undo clear python migrate".split(
    " ",
  );
const bridge = Object.fromEntries(
  names.map((name) => [
    name,
    async (...args) => {
      try {
        return await ipcRenderer.invoke("hub", name, ...args);
      } catch (err) {
        const message = String(err?.message || err).replace(
          /^(?:(?:Error invoking remote method ['"]hub['"]|Error|TypeError|RangeError):\s*)+/i,
          "",
        );
        throw new Error(message || "操作未完成，请重试。");
      }
    },
  ]),
);
bridge.subscribe = (fn) => {
  const listener = (_, ...args) => fn(...args);
  ipcRenderer.on("update", listener);
  return () => ipcRenderer.removeListener("update", listener);
};
contextBridge.exposeInMainWorld("hub", bridge);
