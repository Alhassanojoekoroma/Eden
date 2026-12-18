export function quantities(text: string) {
  return (
    text
      .replace(/(?<=\d),(?=\d{3}\b)/g, "")
      .replace(/−\s*/g, "-")
      .match(/-?\d+(?:\.\d+)?/g) ?? []
  ).map(Number);
}
