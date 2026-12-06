import { GROUND } from "@/lib/draw";
import { toned } from "@/lib/panes";
import { lerp, sBox, sDot, sLine } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { half } from "@/scenes/stage/place";
import type { CustomItem } from "@/scenes/stage/types";
import { logistic } from "@/systems/maps";

/**
 * two drawings the bifurcation page needs and the engine has no kind for: a diagram of dots standing in columns,
 * drawn up to a column, and the run of one number under the rule, a line through a dot for each year. each is a
 * custom item: the scene gives its numbers, the drawing is here
 */
const DOT_PIXELS = 1.5;
const RUN_DOT = 2.2;
const RUN_LINE = 1.2;

/** the dots of a diagram: the share of the way across for each, its height as a share, and where each column ends */
export type Dots = { columns: number; across: Float32Array; level: Float32Array; ends: Uint32Array };

type Column = { values: ArrayLike<number> };

/**
 * the dots of columns of values, with the heights from `lo` to `hi` taken as 0 to 1; a value outside them is left out
 */
export function dotsOf(columns: Column[], lo: number, hi: number): Dots {
  const across: number[] = [];
  const level: number[] = [];
  const ends = new Uint32Array(columns.length);
  columns.forEach((col, c) => {
    for (let i = 0; i < col.values.length; i += 1) {
      const v = (col.values[i] - lo) / (hi - lo);
      if (v < 0 || v > 1 || !Number.isFinite(v)) continue;
      across.push(columns.length > 1 ? c / (columns.length - 1) : 0);
      level.push(v);
    }
    ends[c] = across.length;
  });
  return { columns: columns.length, across: Float32Array.from(across), level: Float32Array.from(level), ends };
}

/** the box a diagram stands in, and how many of its columns are drawn (a column past the last is not) */
export type Box = "x0" | "y0" | "x1" | "y1";
type Reach = Box | "reach";

export function diagramOf(dots: Dots, colour: () => string): CustomItem<Reach> {
  const countTo = (reach: number) => (reach < 0 ? 0 : dots.ends[Math.min(dots.columns - 1, Math.floor(reach))]);
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "reach"],
    draw: ({ pen, st }, p) => {
      const width = p.x1 - p.x0;
      const height = p.y1 - p.y0;
      if (width <= 0 || height <= 0) return;
      sBox(pen, st, p.x0, p.y0, p.x1, p.y1, GROUND);
      pen.ctx.fillStyle = toned(colour());
      const left = st.px(p.x0);
      const across = st.px(p.x1) - left;
      const bottom = st.py(p.y0);
      const up = bottom - st.py(p.y1);
      const n = countTo(p.reach);
      for (let i = 0; i < n; i += 1) pen.ctx.fillRect(left + dots.across[i] * across, bottom - dots.level[i] * up, DOT_PIXELS, DOT_PIXELS);
    },
    marks: (_ctx, p) => (p.x1 > p.x0 && p.y1 > p.y0 ? [{ box: { x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 } }] : []),
  };
}

/** the numbers x0 and the run of the rule at r: the value after each year up to `years` */
export function runOf(r: number, start: number, years: number): number[] {
  const f = logistic(r);
  const out = [start];
  for (let k = 1; k <= years; k += 1) out.push(f(out[k - 1]));
  return out;
}

type RunProps = Box | "r" | "n";

/** a line and dots through the values of the rule at the setting r, year by year, as many years as `n` says; the box is its chart */
export function runItem(colour: () => string, start: number, years: number): CustomItem<RunProps> {
  const pointsOf = (p: Record<RunProps, number>): Point[] => {
    const values = runOf(p.r, start, years);
    const shown = Math.min(years, Math.max(-1, Math.floor(p.n)));
    return values.slice(0, shown + 1).map((v, k): Point => [lerp(p.x0, p.x1, k / years), lerp(p.y0, p.y1, v)]);
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "r", "n"],
    draw: ({ pen, st }, p) => {
      const pts = pointsOf(p);
      if (pts.length > 1) sLine(pen, st, pts, colour(), RUN_LINE);
      for (const [x, y] of pts) sDot(pen, st, x, y, RUN_DOT, colour());
    },
    marks: ({ st }, p) => {
      const pts = pointsOf(p);
      return pts.length ? [{ pts, r: Math.max(half(st, RUN_LINE), RUN_DOT / st.unit) }] : [];
    },
  };
}
