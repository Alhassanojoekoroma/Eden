// Keys follow the catalogue's subject codes. Related courses can share artwork
// without adding a selectable subject to any exam track.
const artwork = new Map<string, [file: string, background: string]>([
  ["mathematics", ["mathematics", "#e4e0fa"]],
  ["english", ["english", "#ddd9fd"]],
  ["science", ["science", "#e1d3fc"]],
  ["integrated science", ["science", "#e1d3fc"]],
  ["general paper", ["general-paper", "#ddd7fb"]],
  ["chemistry", ["chemistry", "#e8e1fd"]],
  ["quantitative reasoning", ["quantitative-reasoning", "#e7e0fe"]],
  ["verbal reasoning", ["verbal-reasoning", "#e6dffa"]],
  ["further mathematics", ["further-mathematics", "#e7e2fd"]],
  ["physics", ["physics", "#d8d4fa"]],
]);

export function subjectIllustration(code: string) {
  const match = artwork.get(code.trim().toLowerCase().replaceAll("-", " "));
  return match && { src: `/images/subjects/${match[0]}.webp`, background: match[1] };
}
