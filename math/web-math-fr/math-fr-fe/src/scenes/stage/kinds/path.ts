import { sLine } from "@/scenes/kit";
import { partOf } from "@/scenes/stage/geometry";
import type { Point } from "@/scenes/stage/geometry";
import { half } from "@/scenes/stage/place";
import type { Drawer, PathItem, Props } from "@/scenes/stage/types";

/** the drawn part of the path, moved by its offset */
const drawnOf = (def: PathItem, p: Props): Point[] => {
  if (p.draw <= 0) return [];
  const pts = typeof def.pts === "function" ? def.pts() : def.pts;
  return pts.length < 2 ? [] : partOf(pts, p.draw).map(([x, y]): Point => [x + p.x, y + p.y]);
};

export const path: Drawer<PathItem> = {
  start: () => ({ x: 0, y: 0, draw: 1 }),
  draw: ({ pen, st }, def, p) => {
    const pts = drawnOf(def, p);
    if (pts.length > 1) sLine(pen, st, pts, def.colour, def.weight);
  },
  marks: ({ st }, def, p) => {
    const pts = drawnOf(def, p);
    return pts.length > 1 ? [{ pts, r: half(st, def.weight) }] : [];
  },
  anchor: (def, p) => drawnOf(def, p).at(-1) ?? [p.x, p.y],
};
