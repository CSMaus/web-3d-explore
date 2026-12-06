import { MUTED } from "@/lib/draw";
import { clamp01, ramp, sLine, withAlpha } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import type { Ctx, CustomItem } from "@/scenes/stage/types";

// the share of a cell a stroke fills, its weight, its opacity
const FILL = 0.6;
const WEIGHT = 1;
const ALPHA = 0.7;
// the strokes come in one after another: the latest starts this long after the earliest began, and each takes this long to grow
export const SPREAD = 1.4;
export const GROW = 0.3;
const MIN_LENGTH = 0.05;

/** a plane laid with a grid of cells: its centre and half side on the stage, the cells to a side, when each stroke comes in, and which way each points */
export type StrokesSpec = {
  cx: number;
  cy: number;
  half: number;
  grid: number;
  /** for each cell, row by row, how soon its stroke comes in: 0 first, 1 last */
  order: () => number[];
  /** the unit direction on the stage of the stroke at a place, given as its offset from the centre of the plane */
  dirAt: (mix: number, ext: number, at: Point) => Point;
};

const smooth = (v: number) => {
  const x = clamp01(v);
  return x * x * (3 - 2 * x);
};

type Own = "reveal" | "mix" | "ext";

/** the direction of the rule at every place of a plane as a short stroke; `reveal` brings the strokes in, `mix` picks the rule, `ext` is the state shown at the edge */
export const strokesOf = (spec: StrokesSpec): CustomItem<Own> => ({
  kind: "custom",
  props: ["reveal", "mix", "ext"],
  draw: ({ pen, st }: Ctx, p: Record<Own, number>) => {
    const cell = (2 * spec.half) / spec.grid;
    const order = spec.order();
    withAlpha(pen, ALPHA, () => {
      for (let i = 0; i < spec.grid; i += 1) {
        for (let j = 0; j < spec.grid; j += 1) {
          const at: Point = [-spec.half + cell * (i + 0.5), -spec.half + cell * (j + 0.5)];
          const from = order[i * spec.grid + j] * SPREAD;
          const len = cell * FILL * smooth(ramp(p.reveal, from, from + GROW));
          if (len < MIN_LENGTH) continue;
          const d = spec.dirAt(p.mix, p.ext, at);
          const [x, y] = [spec.cx + at[0], spec.cy + at[1]];
          sLine(pen, st, [[x - (d[0] * len) / 2, y - (d[1] * len) / 2], [x + (d[0] * len) / 2, y + (d[1] * len) / 2]], MUTED, WEIGHT);
        }
      }
    });
  },
});
