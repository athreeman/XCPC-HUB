const pattern =
  /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})(?:-(beta|rc)\.(0|[1-9]\d{0,8}))?$/;
function parts(v) {
  const m = typeof v === "string" && pattern.exec(v);
  if (!m) throw Error("不支持的版本号");
  return [
    +m[1],
    +m[2],
    +m[3],
    m[4] === "beta" ? 0 : m[4] === "rc" ? 1 : 2,
    +(m[5] || 0),
  ];
}
function compare(a, b) {
  const x = parts(a),
    y = parts(b);
  for (let i = 0; i < x.length; i++)
    if (x[i] !== y[i]) return Math.sign(x[i] - y[i]);
  return 0;
}
module.exports = { compare, parts, pattern };
