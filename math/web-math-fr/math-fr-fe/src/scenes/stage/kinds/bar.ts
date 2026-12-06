import { sBox } from "@/scenes/kit";
import type { Box } from "@/scenes/stage/place";
import type { BarItem, Drawer, Props } from "@/scenes/stage/types";

// the width of a bar in stage units before a pose gives it one
const WIDTH = 6;

const boxOf = (p: Props): Box => ({ x0: p.x - p.width / 2, y0: Math.min(p.base, p.base + p.height), x1: p.x + p.width / 2, y1: Math.max(p.base, p.base + p.height) });

export const bar: Drawer<BarItem> = {
  start: () => ({ x: 0, base: 0, height: 0, width: WIDTH }),
  draw: ({ pen, st }, def, p) => {
    const b = boxOf(p);
    sBox(pen, st, b.x0, b.y0, b.x1, b.y1, def.colour);
  },
  marks: (_ctx, _def, p) => [{ box: boxOf(p) }],
  anchor: (_def, p) => [p.x, p.base + p.height],
};
