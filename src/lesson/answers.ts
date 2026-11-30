// School notation uses a decimal point and groups of three for thousands.
export function rational(input: string): [bigint, bigint] | null {
  const text = input.trim().replaceAll("−", "-");
  const fraction = /^([+-]?\d{1,16})\s*\/\s*(\d{1,16})$/.exec(text);
  if (fraction)
    return BigInt(fraction[2]) === 0n
      ? null
      : [BigInt(fraction[1]), BigInt(fraction[2])];
  if (!/^[+-]?(?:\d{1,16}|\d{1,3}(?:,\d{3}){1,4})(?:\.\d{1,12})?$/.test(text))
    return null;
  const [whole, decimal = ""] = text.replaceAll(",", "").split(".");
  return [BigInt(whole + decimal), 10n ** BigInt(decimal.length)];
}
function equalNumber(a: string, b: string) {
  const x = rational(a),
    y = rational(b);
  return !!x && !!y && x[0] * y[1] === y[0] * x[1];
}
export type AnswerRule =
  | "number"
  | "lowest_fraction"
  | "roots"
  | "pair"
  | "coefficients"
  | "punctuation";
function parts(input: string) {
  const trimmed = input.trim();
  const inner = /^\([^()]+\)$/.test(trimmed) ? trimmed.slice(1, -1) : trimmed;
  return inner.split(",").map((v) => v.trim());
}
export function wellFormed(rule: AnswerRule, value: string) {
  if (!value.trim() || value.length > 80) return false;
  if (rule === "punctuation") return true;
  if (rule === "number") return !!rational(value);
  if (rule === "lowest_fraction")
    return value.includes("/") && !!rational(value);
  const list = parts(value);
  if (rule === "coefficients")
    return (
      list.length >= 2 &&
      list.length <= 6 &&
      list.every((v) => /^[1-9]\d?$/.test(v))
    );
  return (
    list.length === 2 &&
    list.every((v) => /^[+−-]?\d+(?:\.\d+)?$/.test(v) && !!rational(v))
  );
}
export function matchesAnswer(rule: AnswerRule, value: string, key: string) {
  if (!wellFormed(rule, value)) return false;
  if (rule === "punctuation") return value.trim().replace(/\s+/g, " ") === key;
  if (rule === "lowest_fraction") {
    const [n, d] = rational(value)!;
    let a = n < 0n ? -n : n,
      b = d;
    while (b) [a, b] = [b, a % b];
    return a === 1n && equalNumber(value, key);
  }
  if (rule === "number") return equalNumber(value, key);
  const given = parts(value),
    expected = parts(key);
  if (given.length !== expected.length) return false;
  if (rule === "roots")
    return (
      !equalNumber(given[0], given[1]) &&
      expected.every((e) => given.some((g) => equalNumber(e, g)))
    );
  return given.every((v, i) => equalNumber(v, expected[i]));
}
