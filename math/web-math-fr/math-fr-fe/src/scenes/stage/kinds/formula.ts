import type { Box } from "@/scenes/stage/place";
import type { Drawer, FormulaItem, Props } from "@/scenes/stage/types";

/** the box a formula takes on the stage */
export const formulaBox = (p: Props): Box => ({ x0: p.x - p.w / 2, y0: p.y - p.h / 2, x1: p.x + p.w / 2, y1: p.y + p.h / 2 });

/** a formula is set by the page over the canvas, so nothing is drawn here; its box is what labels and the layout checks see */
export const formula: Drawer<FormulaItem> = {
  start: () => ({ x: 0, y: 0, w: 0, h: 0, scale: 1, value: 0 }),
  draw: () => {},
  marks: (_ctx, _def, p) => [{ box: formulaBox(p) }],
  anchor: (_def, p) => [p.x, p.y],
};
