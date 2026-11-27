import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const dir = "public/brand";
await mkdir(dir, { recursive: true });
const purple = "#5B3FD6",
  ink = "#201D2C",
  paper = "#F5F3FA";
// Three rising strokes share one spine. The separate diamond completes the ascent.
const symbol = (colour) =>
  `<g fill="${colour}"><path d="M6 17 25 6l8 5-19 11v5l15-8 6 4-21 12v5l23-13v9L6 54Z"/><path d="m35 6 8-5 8 5-8 5Z"/></g>`;
// Outlined custom capitals keep the wordmark identical on devices without the application fonts.
const letters = (colour) =>
  `<g fill="${colour}" fill-rule="evenodd"><path d="M0 0h24v6H7v8h14v6H7v8h17v6H0Z"/><path d="M31 0h12c11 0 18 6 18 17s-7 17-18 17H31Zm7 6v22h5c7 0 11-4 11-11S50 6 43 6Z"/><path d="M68 0h24v6H75v8h14v6H75v8h17v6H68Z"/><path d="M99 0h7l16 22V0h7v34h-7l-16-22v22h-7Z"/></g>`;
const svg = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`;
const primary = (mark, type) =>
  svg(
    209,
    64,
    `<g transform="translate(2 4)">${symbol(mark)}</g><g transform="translate(70 15)">${letters(type)}</g>`,
  );
const save = (name, data) => writeFile(dir + "/" + name, data);
for (const [suffix, mark, type] of [
  ["", purple, ink],
  ["-dark", "#C6B9FF", "#FFFFFF"],
]) {
  await save(
    "eden-symbol" + suffix + ".svg",
    svg(60, 60, `<g transform="translate(2 2)">${symbol(mark)}</g>`),
  );
  await save("eden-wordmark" + suffix + ".svg", svg(129, 34, letters(type)));
  await save("eden-primary" + suffix + ".svg", primary(mark, type));
  await sharp(Buffer.from(primary(mark, type)))
    .resize(627, 192)
    .png()
    .toFile(dir + "/eden-primary" + suffix + ".png");
}
await sharp(dir + "/eden-symbol.svg")
  .resize(256, 256)
  .png()
  .toFile(dir + "/eden-symbol.png");
const appIcon = svg(
  100,
  100,
  `<rect width="100" height="100" rx="22" fill="${purple}"/><g transform="translate(19 19) scale(1.16)">${symbol("white")}</g>`,
);
await writeFile("src/app/icon.svg", appIcon);
for (const n of [32, 180, 192, 512])
  await sharp(Buffer.from(appIcon))
    .resize(n, n)
    .png()
    .toFile(dir + "/icon-" + n + ".png");
const maskable = svg(
  100,
  100,
  `<rect width="100" height="100" fill="${purple}"/><g transform="translate(27 26) scale(.86)">${symbol("white")}</g>`,
);
await sharp(Buffer.from(maskable))
  .resize(512)
  .png()
  .toFile(dir + "/maskable-512.png");
const social = svg(
  1200,
  630,
  `<rect width="1200" height="630" fill="${paper}"/><g transform="translate(72 68) scale(1.3)">${symbol(purple)}</g><g transform="translate(170 89)">${letters(ink)}</g><text x="76" y="306" fill="${ink}" font-size="80" font-family="Georgia,serif">Exam preparation</text><text x="76" y="402" fill="${purple}" font-size="80" font-style="italic" font-family="Georgia,serif">for Sierra Leone.</text><text x="80" y="536" fill="#514b5e" font-size="28" font-family="Arial,sans-serif">NPSE  ·  BECE  ·  WASSCE</text><g transform="translate(838 129) scale(5.5)">${symbol(purple)}</g>`,
);
await sharp(Buffer.from(social))
  .png()
  .toFile(dir + "/social.png");
