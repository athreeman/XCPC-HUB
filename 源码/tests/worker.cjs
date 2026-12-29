const { test } = require("node:test"),
  a = require("node:assert/strict"),
  { runWorker, validate } = require("../src/picker.cjs"),
  path = require("path");
const data = require("../fixtures/picker.json");
const exe = path.resolve("runtime/python/python.exe"),
  file = path.resolve("picker/worker.py");
test("内置 Python 握手与真实进程抽题", async () => {
  const signal = new AbortController().signal;
  a.equal(
    (await runWorker(exe, file, { type: "probe", task_id: "a" }, signal))
      .version,
    "3.12.10",
  );
  for (const c of data.cases) {
    const job = {
      v: 1,
      type: "draw",
      task_id: c.id,
      ...data,
      ...c,
      starts: { 90001: 1, 90002: 0 },
      lower: 1,
      upper: 2,
    };
    const msg = await runWorker(exe, file, job, signal, () => {});
    a.equal(msg.status, c.expected_status);
    a.equal(validate(job, msg).length, c.expected_count);
  }
});
test("运行中取消及失效解释器", async () => {
  const controller = new AbortController();
  const job = {
    v: 1,
    type: "draw",
    task_id: "cancel",
    ...data,
    ...data.cases[0],
    handles: Object.keys(data.solved),
    starts: { 90001: 1 },
    lower: 1,
    upper: 2,
  };
  await a.rejects(
    runWorker(exe, file, job, controller.signal, () => controller.abort()),
    /取消/,
  );
  a.throws(() => runWorker("node", file, job, new AbortController().signal));
});
test("进程崩溃、非法版本、拒绝响应取消及强制停止", async () => {
  const fs = require("fs"),
    temp = fs.mkdtempSync(path.join(require("os").tmpdir(), "隔离 Python ")),
    script = path.join(temp, "test.py");
  const job = { v: 1, type: "draw", task_id: "crash" };
  try {
    for (const scriptText of ["raise SystemExit(2)", 'print("{}")']) {
      fs.writeFileSync(script, scriptText);
      await a.rejects(
        runWorker(exe, script, job, new AbortController().signal, () => {}),
      );
    }
    fs.writeFileSync(
      script,
      'import sys,time,json\nprint(json.dumps({"v":1,"task_id":"crash","type":"started"}),flush=True)\ntime.sleep(120)\n',
    );
    const controller = new AbortController(),
      start = Date.now();
    await a.rejects(
      runWorker(exe, script, job, controller.signal, () => controller.abort()),
      /取消/,
    );
    a.ok(Date.now() - start >= 4900);
  } finally {
    fs.rmSync(temp, { recursive: true });
  }
});
