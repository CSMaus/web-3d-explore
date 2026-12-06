import { sFrame } from "@/scenes/kit";
import { half } from "@/scenes/stage/place";
import type { Drawer, FrameItem } from "@/scenes/stage/types";

export const frame: Drawer<FrameItem> = {
  start: () => ({ x0: 0, y0: 0, x1: 0, y1: 0 }),
  draw: ({ pen, st }, def, p) => sFrame(pen, st, p.x0, p.y0, p.x1, p.y1, def.colour, def.weight),
  marks: ({ st }, def, p) => [{ pts: [[p.x0, p.y0], [p.x1, p.y0], [p.x1, p.y1], [p.x0, p.y1], [p.x0, p.y0]], r: half(st, def.weight) }],
  anchor: (_def, p) => [p.x1, p.y1],
};
