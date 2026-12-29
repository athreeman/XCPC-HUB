const { DatabaseSync } = require("node:sqlite");
const fs = require("fs"),
  path = require("path");
function store(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const db = new DatabaseSync(path.join(dir, "database.db"));
  if (db.prepare("pragma user_version").get().user_version > 1)
    throw Error("数据版本较新");
  db.exec(
    "BEGIN; CREATE TABLE IF NOT EXISTS snapshots(key TEXT PRIMARY KEY,value TEXT NOT NULL);PRAGMA user_version=1;COMMIT",
  );
  const file = path.join(dir, "config.json");
  const config = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, "utf8"))
    : {};
  return {
    config,
    db,
    set(patch) {
      const next = { ...config, ...patch },
        tmp = file + ".tmp";
      fs.writeFileSync(tmp, JSON.stringify(next));
      JSON.parse(fs.readFileSync(tmp, "utf8"));
      fs.renameSync(tmp, file);
      Object.assign(config, next);
    },
    read(key) {
      return JSON.parse(
        db.prepare("SELECT value FROM snapshots WHERE key=?").get(key)?.value ??
          "null",
      );
    },
    save(key, value) {
      db.prepare("INSERT OR REPLACE INTO snapshots VALUES(?,?)").run(
        key,
        JSON.stringify(value),
      );
    },
    close() {
      db.close();
    },
  };
}
function logger(dir) {
  fs.mkdirSync(dir, { recursive: true });
  function list() {
    return fs
      .readdirSync(dir)
      .filter((x) => /^\d{4}-\d\d-\d\d.log$/.test(x))
      .sort();
  }
  return {
    add(event) {
      try {
        const now = new Date().toISOString(),
          file = path.join(dir, now.slice(0, 10) + ".log");
        for (const f of list())
          if (
            Date.parse(f.slice(0, 10)) <=
            Date.parse(now.slice(0, 10)) - 604800000
          )
            fs.unlinkSync(path.join(dir, f));
        if (!fs.existsSync(file) || fs.statSync(file).size < 5242600)
          fs.appendFileSync(file, now + " " + event.slice(0, 60) + "\n");
      } catch {}
    },
    view: () =>
      list()
        .map((f) => fs.readFileSync(path.join(dir, f), "utf8").slice(-6000))
        .join(""),
    clear: () => list().forEach((f) => fs.unlinkSync(path.join(dir, f))),
  };
}
module.exports = { store, logger };
