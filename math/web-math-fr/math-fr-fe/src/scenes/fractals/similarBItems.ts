import { sLine, withAlpha } from "@/scenes/kit";
import { PER_LEVEL, traceOf } from "@/scenes/fractals/similarKit";
import type { TraceProps } from "@/scenes/fractals/similarKit";
import { toned } from "@/lib/panes";
import type { Point } from "@/scenes/stage/geometry";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { dustIntervals, sieveTriangles, snowflakeAt } from "@/systems/similar";
import type { Triangle } from "@/systems/similar";

/**
 * the parts of the second half of the page on self-similarity that the shared builder does not know: the snowflake while a step is made, the Sierpinski triangle with the
 * middles cut out, and the rows of the Cantor dust. each takes a level in hundredths of a level times `PER_LEVEL`, like the Koch curve of the first half, so a step is
 * seen being made; each declares the box or the lines it draws, so the checks of layout see it
 */

// the centre of the starting triangle of the snowflake, which is the centre of the circle round it
const CENTRE: Point = [0.5, Math.sqrt(3) / 6];
// the share of the fill of the triangle that is solid: the numbers on it stay readable
const FILL_ALPHA = 0.5;
// the most points a long line keeps as a mark, taken at an even stride
const MOST_MARKS = 2100;
// the deepest level of the triangle that any picture draws, and how near to a whole level a value counts as it
const MOST_LEVEL = 6;
const SAME = 1e-6;

const strided = (pts: Point[]): Point[] => {
  const stride = Math.max(1, Math.ceil(pts.length / MOST_MARKS));
  return pts.filter((_, i) => i % stride === 0 || i === pts.length - 1);
};

// --- a copy of the Koch curve, to a level ---

export type CopyProps = TraceProps | "lvl";

/**
 * a copy of the Koch curve seen through a window: the first copy of it (from its left end) or the last (from its right end) when `lvl` is 1, and the copy of that copy when
 * `lvl` is 2, taken from the points of the curve. a copy is the part of the curve that is the curve's own shape at a third of its size; what the neighbouring copy
 * spills into the window is not in it, so it enlarged by the factor of its level lies on the whole curve and on nothing else. `lvl` is rounded to a level
 */
export const copyOf = (all: readonly Point[], fromEnd: boolean, colour: () => string, weight: number): CustomItem<CopyProps> => {
  const levels = [1, 2].map((level) => {
    const count = (all.length - 1) / 4 ** level + 1;
    return traceOf(fromEnd ? all.slice(all.length - count) : all.slice(0, count), colour, weight);
  });
  const traceFor = (p: Record<CopyProps, number>): CustomItem<TraceProps> => levels[Math.max(0, Math.min(levels.length - 1, Math.round(p.lvl) - 1))];
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "vx", "vy", "vw", "lvl"],
    draw: (ctx: Ctx, p: Record<CopyProps, number>) => traceFor(p).draw(ctx, p),
    marks: (ctx: Ctx, p: Record<CopyProps, number>): Mark[] => traceFor(p).marks?.(ctx, p) ?? [],
  };
};

// --- the snowflake ---

export type SnowProps = "cx" | "cy" | "w" | "lv";

/** the snowflake at the level `lv` / `PER_LEVEL`, drawn round the stage point (`cx`, `cy`), where the centre of its starting triangle stands; a unit of its figure is `w` stage units */
export const snowOf = (colour: () => string, weight: number): CustomItem<SnowProps> => {
  const pointsOf = (p: Record<SnowProps, number>): Point[] => snowflakeAt(Math.max(0, p.lv / PER_LEVEL)).map(([u, v]): Point => [p.cx + (u - CENTRE[0]) * p.w, p.cy + (v - CENTRE[1]) * p.w]);
  return {
    kind: "custom",
    props: ["cx", "cy", "w", "lv"],
    draw: ({ pen, st }: Ctx, p: Record<SnowProps, number>) => sLine(pen, st, pointsOf(p), colour(), weight),
    marks: ({ st }: Ctx, p: Record<SnowProps, number>): Mark[] => [{ pts: strided(pointsOf(p)), r: half(st, weight) }],
  };
};

// --- the Sierpinski triangle ---

export type SieveProps = "x0" | "y0" | "x1" | "lv";

const triangleCache = new Map<number, Triangle[]>();
const trianglesOf = (level: number): Triangle[] => {
  const known = triangleCache.get(level);
  if (known) return known;
  const made = sieveTriangles(level);
  triangleCache.set(level, made);
  return made;
};

/**
 * the Sierpinski triangle on the base from (`x0`, `y0`) to (`x1`, `y0`), at the level `lv` / `PER_LEVEL`: the triangles that stay, filled; a fraction of a level is the
 * middle of each being cut, a hole that grows from the middle of its triangle
 */
export const sieveOf = (colour: () => string): CustomItem<SieveProps> => ({
  kind: "custom",
  props: ["x0", "y0", "x1", "lv"],
  draw: ({ pen, st }: Ctx, p: Record<SieveProps, number>) => {
    const w = p.x1 - p.x0;
    const [level, share] = [Math.floor(Math.max(0, p.lv) / PER_LEVEL), (Math.max(0, p.lv) / PER_LEVEL) % 1];
    const at = ([u, v]: Point): Point => [st.px(p.x0 + u * w), st.py(p.y0 + v * w)];
    const { ctx } = pen;
    ctx.beginPath();
    for (const [a, b, c] of trianglesOf(level)) {
      for (const [k, corner] of [a, b, c].entries()) {
        const [x, y] = at(corner);
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      if (share > 0) {
        // the hole: the middle triangle of this one, shrunk toward its own centre by the share that is left
        const mids: Point[] = [[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], [(c[0] + a[0]) / 2, (c[1] + a[1]) / 2]];
        const centre: Point = [(mids[0][0] + mids[1][0] + mids[2][0]) / 3, (mids[0][1] + mids[1][1] + mids[2][1]) / 3];
        for (const [k, mid] of mids.entries()) {
          const [x, y] = at([centre[0] + share * (mid[0] - centre[0]), centre[1] + share * (mid[1] - centre[1])]);
          if (k === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
      }
    }
    withAlpha(pen, FILL_ALPHA, () => {
      ctx.fillStyle = toned(colour());
      ctx.fill("evenodd");
    });
  },
  // each triangle that stays (and, while the middles are being cut, each that is coming) is a mark of its own outline, so what is filled is declared
  marks: ({ st }: Ctx, p: Record<SieveProps, number>): Mark[] => {
    const w = p.x1 - p.x0;
    const level = Math.min(MOST_LEVEL, Math.ceil(Math.max(0, p.lv) / PER_LEVEL - SAME));
    return trianglesOf(level).map(([a, b, c]): Mark => ({ pts: [a, b, c, a].map(([u, v]): Point => [p.x0 + u * w, p.y0 + v * w]), r: half(st, 1) }));
  },
});

// --- the Cantor dust ---

export type DustProps = "x0" | "y0" | "x1" | "gap" | "lv";

/**
 * the rows of the Cantor dust: the segment from (`x0`, `y0`) to (`x1`, `y0`), and under it, a `gap` apart, a row for each step so far, each with the middle third of every
 * piece of the row above thrown out; a fraction of a level is the next row being made, each piece of the row above parting into its two ends
 */
export const dustOf = (colour: () => string, weight: number): CustomItem<DustProps> => {
  const rowsOf = (p: Record<DustProps, number>): Point[][] => {
    const w = p.x1 - p.x0;
    const [level, share] = [Math.floor(Math.max(0, p.lv) / PER_LEVEL), (Math.max(0, p.lv) / PER_LEVEL) % 1];
    const piece = (a: number, b: number, row: number): Point[] => [[p.x0 + a * w, p.y0 - row * p.gap], [p.x0 + b * w, p.y0 - row * p.gap]];
    const lines: Point[][] = [];
    for (let k = 0; k <= level; k += 1) for (const [a, b] of dustIntervals(k)) lines.push(piece(a, b, k));
    if (share > 0) {
      // each piece of the last row parts: its left end keeps its left third, its right end keeps its right third, the middle goes
      for (const [a, b] of dustIntervals(level)) {
        const cut = ((b - a) * 2 * share) / 3;
        lines.push(piece(a, b - cut, level + 1), piece(a + cut, b, level + 1));
      }
    }
    return lines;
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "gap", "lv"],
    draw: ({ pen, st }: Ctx, p: Record<DustProps, number>) => {
      for (const line of rowsOf(p)) sLine(pen, st, line, colour(), weight);
    },
    marks: ({ st }: Ctx, p: Record<DustProps, number>): Mark[] => rowsOf(p).map((pts): Mark => ({ pts, r: half(st, weight) })),
  };
};
