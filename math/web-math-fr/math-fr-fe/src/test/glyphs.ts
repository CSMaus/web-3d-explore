import table from "@/test/glyphWidths.json";

/** the width of each character at the size the table was measured at, from scripts/browser/glyph-widths.mjs */
const WIDTHS = new Map<string, number>(Object.entries(table.groups).flatMap(([width, chars]) => [...chars].map((ch): [string, number] => [ch, Number(width)])));

/** the width in pixels of a text in a canvas font such as `13px ui-monospace, ...`: the measured widths of its characters, scaled to its size */
export function widthOf(font: string, s: string): number {
  const size = Number(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? table.size);
  let total = 0;
  for (const ch of s) total += WIDTHS.get(ch) ?? table.fallback;
  return (total * size) / table.size;
}
