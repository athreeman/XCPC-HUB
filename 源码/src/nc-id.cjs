function uid(value) {
  if (typeof value !== "string") return "";
  const m = value.trim().match(/^(?:(?:https?:\/\/)?(?:ac\.nowcoder\.com\/acm\/contest\/profile\/|(?:www\.)?nowcoder\.com\/users\/))?0*([1-9]\d{0,15})\/?(?:[?#].*)?$/i);
  return m && Number.isSafeInteger(+m[1]) ? m[1] : "";
}
module.exports = { uid };
