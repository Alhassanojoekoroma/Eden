export const anchors = [
  "top-left",
  "top-center",
  "top-right",
  "mid-left",
  "center",
  "mid-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
] as const;
export type Anchor = (typeof anchors)[number];
type Box = { left: number; top: number; right: number; bottom: number };
export function safeAnchors(w: number, h: number, width: number, avoid: Box[], height = width) {
  return anchors.flatMap((anchor, i) => {
    const x = 12 + ((i % 3) * Math.max(0, w - width - 24)) / 2,
      y = 12 + (Math.floor(i / 3) * Math.max(0, h - height - 24)) / 2;
    if (
      width + 24 > w ||
      height + 24 > h ||
      avoid.some(
        (r) =>
          r.left < x + width + 5 &&
          r.right > x - 5 &&
          r.top < y + height + 5 &&
          r.bottom > y - 5,
      )
    )
      return [];
    return [{ anchor, x, y }];
  });
}
type Command =
  | { type: "guide"; target: string }
  | { type: "point"; target: string }
  | { type: "celebrate"; level: number }
  | { type: "oops" };
function emit(command: Command) {
  window.dispatchEvent(new CustomEvent("eden:character", { detail: command }));
}
export const character = {
  guideTo: (target: string) => emit({ type: "guide", target }),
  pointAt: (selector: string) => {
    const id =
      selector.match(/^\[data-eden-target=['"]([\w.-]+)['"]\]$/)?.[1] ??
      selector;
    if (/^[\w.-]+$/.test(id)) emit({ type: "point", target: id });
  },
  celebrate: (level: number) => emit({ type: "celebrate", level }),
  oops: () => emit({ type: "oops" }),
};
export type CharacterCommand = Command;
