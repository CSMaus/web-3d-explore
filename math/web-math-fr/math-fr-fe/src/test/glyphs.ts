import { PLAIN_FONT } from "@/scenes/kit";
import table from "@/test/glyphWidths.json";

/** the width of each character at the size the table was measured at, from scripts/browser/glyph-widths.mjs: the site's font, for a scene with a camera */
const WIDTHS = new Map<string, number>(Object.entries(table.groups).flatMap(([width, chars]) => [...chars].map((ch): [string, number] => [ch, Number(width)])));
// every character of the older monospace font is this wide at the size the table was measured at: the font of a scene without a camera
export const PLAIN_WIDTH = 60.205;

/** the width in pixels of a text in a canvas font such as `13px ui-monospace, ...`: the measured widths of its characters of the font it names, scaled to its size */
export function widthOf(font: string, s: string): number {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? table.size);
  const plain = font.includes(PLAIN_FONT);
  let total = 0;
  for (const ch of s) total += plain ? PLAIN_WIDTH : (WIDTHS.get(ch) ?? table.fallback);
  return (total * size) / table.size;
}
