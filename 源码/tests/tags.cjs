const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  labels = require("../src/tagLabels.json");

test("CF 官方标签全部提供唯一的中文显示名，规范名仍为英文键", () => {
  const official = [
    "*special",
    "2-sat",
    "binary search",
    "bitmasks",
    "brute force",
    "chinese remainder theorem",
    "combinatorics",
    "communication",
    "constructive algorithms",
    "data structures",
    "dfs and similar",
    "divide and conquer",
    "dp",
    "dsu",
    "expression parsing",
    "fft",
    "flows",
    "games",
    "geometry",
    "graph matchings",
    "graphs",
    "greedy",
    "hashing",
    "implementation",
    "interactive",
    "math",
    "matrices",
    "meet-in-the-middle",
    "number theory",
    "probabilities",
    "schedules",
    "shortest paths",
    "sortings",
    "string suffix structures",
    "strings",
    "ternary search",
    "trees",
    "two pointers",
  ];
  assert.deepEqual(Object.keys(labels).sort(), [...official].sort());
  const seen = new Set();
  for (const tag of official) {
    const text = labels[tag];
    assert.equal(typeof text, "string", tag);
    assert.ok(text.trim(), tag);
    assert.notEqual(text, tag, tag + " 应显示中文名");
    assert.ok(
      tag === "2-sat" ? text === "2-SAT" : /[\u4e00-\u9fff]/.test(text),
      tag,
    );
    assert.ok(!seen.has(text), "重复的中文名：" + text);
    seen.add(text);
  }
});
