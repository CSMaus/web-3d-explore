import { sBox } from "@/scenes/kit";
import type { Box } from "@/scenes/stage/place";
import type { BarItem, Drawer, Props } from "@/scenes/stage/types";

// the width of a bar in stage units before a pose gives it one
const WIDTH = 6;

/** the height a bar is drawn at: its own, or the least one the bar asks for, on the side its own height lies */
const heightOf = (def: BarItem, p: Props): number => (def.least !== undefined && Math.abs(p.height) < def.least ? (p.height < 0 ? -def.least : def.least) : p.height);

const boxOf = (def: BarItem, p: Props): Box => {
  const h = heightOf(def, p);
  return { x0: p.x - p.width / 2, y0: Math.min(p.base, p.base + h), x1: p.x + p.width / 2, y1: Math.max(p.base, p.base + h) };
};

export const bar: Drawer<BarItem> = {
  start: () => ({ x: 0, base: 0, height: 0, width: WIDTH }),
  draw: ({ pen, st }, def, p) => {
    const b = boxOf(def, p);
    sBox(pen, st, b.x0, b.y0, b.x1, b.y1, def.colour);
  },
  marks: (_ctx, def, p) => [{ box: boxOf(def, p) }],
  anchor: (def, p) => [p.x, p.base + heightOf(def, p)],
};
