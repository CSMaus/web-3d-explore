import { lerp, sLine } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { drawnEnds } from "@/scenes/stage/kinds/segment";
import { half } from "@/scenes/stage/place";
import type { Drawer, Props, ScaleItem } from "@/scenes/stage/types";

// the length of a division mark in stage units, and the weight of the line and its marks in pixels
const MARK = 1.2;
const WEIGHT = 1;

/** the marks of the divisions the drawn part of the line has reached, each across the line */
function marksOf(def: ScaleItem, p: Props): [Point, Point][] {
  const dx = p.x1 - p.x0;
  const dy = p.y1 - p.y0;
  const len = Math.hypot(dx, dy) || 1;
  const across: Point = [(-dy / len) * MARK, (dx / len) * MARK];
  const out: [Point, Point][] = [];
  for (let i = 0; i <= def.divisions; i += 1) {
    if (i / def.divisions > p.draw + 1e-9) break;
    const at: Point = [lerp(p.x0, p.x1, i / def.divisions), lerp(p.y0, p.y1, i / def.divisions)];
    out.push([[at[0] - across[0] / 2, at[1] - across[1] / 2], [at[0] + across[0] / 2, at[1] + across[1] / 2]]);
  }
  return out;
}

export const scale: Drawer<ScaleItem> = {
  start: () => ({ x0: 0, y0: 0, x1: 0, y1: 0, draw: 1 }),
  draw: ({ pen, st }, def, p) => {
    sLine(pen, st, drawnEnds(p), def.colour, WEIGHT);
    for (const m of marksOf(def, p)) sLine(pen, st, m, def.colour, WEIGHT);
  },
  marks: ({ st }, _def, p) => [{ pts: drawnEnds(p), r: half(st, WEIGHT) + MARK / 2 }],
  anchor: (_def, p) => drawnEnds(p)[1],
};
