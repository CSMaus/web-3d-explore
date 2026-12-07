import { sDot } from "@/scenes/kit";
import type { DotItem, Drawer } from "@/scenes/stage/types";

// the radius of a dot in pixels before a pose gives it one
const RADIUS = 3;

export const dot: Drawer<DotItem> = {
  // trail 1 leaves the trail of the dot's way, 0 leaves none (the engine draws it, from the places the dot has been at)
  start: () => ({ x: 0, y: 0, size: RADIUS, trail: 1 }),
  draw: ({ pen, st }, def, p) => sDot(pen, st, p.x, p.y, p.size, def.colour),
  marks: ({ st }, _def, p) => [{ pts: [[p.x, p.y]], r: p.size / st.unit }],
  anchor: (_def, p) => [p.x, p.y],
};
