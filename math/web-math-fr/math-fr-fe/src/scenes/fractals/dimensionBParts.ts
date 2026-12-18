import { sLine } from "@/scenes/kit";
import { SHAPES, heightOf, lineOf, nameGap, widthOf } from "@/scenes/fractals/dimensionKit";
import type { LineProps } from "@/scenes/fractals/dimensionKit";
import { COAST_LINES, KOCH_DRAWN, KOCH_HEIGHT } from "@/scenes/fractals/dimensionParts";
import { cellsOf, gridOf } from "@/scenes/stage/cells";
import type { Counter } from "@/scenes/stage/cells";
import { unitsOf } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import type { PlaneSpec } from "@/scenes/stage/planeAxes";
import { lazyOf } from "@/scenes/stage/prepare";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import type { Base, Box, Sheet } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { FIGURE_DIMS, REAL_COASTS, coastOfReal } from "@/systems/dimension";
import { dustIntervals, kochPoints, sieveTriangles } from "@/systems/similar";

/**
 * the pictures of the second half of the page on dimension that the shared builder does not know: the Sierpinski triangle and the Cantor dust as items, the small picture of each
 * figure of the chapter, and the axis of dimension with a mark, a number and a picture for each figure. every text on them is made by the sheet
 */

// --- the Sierpinski triangle ---

/** the steps of cutting out the middles that the triangle is drawn with: fine enough at the size of the picture */
export const SIEVE_DRAWN = 4;
/** the height of the Sierpinski triangle over its base */
export const SIEVE_HEIGHT = Math.sqrt(3) / 2;
const SIEVE = sieveTriangles(SIEVE_DRAWN);

/** the triangles that stay, each as a closed outline, in the unit of the base of the figure: the base runs from `x0` to `x1` along `y0` */
export const sieveOf = (colour: () => string, weight: number): CustomItem<LineProps> => {
  const runs = (p: Record<LineProps, number>): Point[][] => SIEVE.map(([a, b, c]) => [a, b, c, a].map(([u, v]): Point => [p.x0 + u * (p.x1 - p.x0), p.y0 + v * (p.x1 - p.x0)]));
  return {
    kind: "custom",
    props: ["x0", "y0", "x1"],
    draw: ({ pen, st }: Ctx, p: Record<LineProps, number>) => {
      for (const run of runs(p)) sLine(pen, st, run, colour(), weight);
    },
    marks: ({ st }: Ctx, p: Record<LineProps, number>): Mark[] => runs(p).map((pts): Mark => ({ pts, r: half(st, weight) })),
  };
};

// --- the Cantor dust ---

/** the rows of the dust: the segment, and each step of throwing out the middle thirds under it */
export const DUST_ROWS = 5;
// the distance between the rows in widths of the dust, and the thickness of its pieces
const DUST_PITCH = 0.1;
const DUST_WEIGHT = 3;
/** the height of the dust over its width */
export const DUST_HEIGHT = (DUST_ROWS - 1) * DUST_PITCH;
const DUST = Array.from({ length: DUST_ROWS }, (_, k) => dustIntervals(k));

/** the dust as rows of pieces, the segment on top: the rows are in the unit of the width of the figure, the lowest row along `y0` */
export const dustOf = (colour: () => string): CustomItem<LineProps> => {
  const runs = (p: Record<LineProps, number>): Point[][] => DUST.flatMap((row, k) => row.map(([a, b]): Point[] => [[p.x0 + a * (p.x1 - p.x0), p.y0 + (DUST_ROWS - 1 - k) * DUST_PITCH * (p.x1 - p.x0)], [p.x0 + b * (p.x1 - p.x0), p.y0 + (DUST_ROWS - 1 - k) * DUST_PITCH * (p.x1 - p.x0)]]));
  return {
    kind: "custom",
    props: ["x0", "y0", "x1"],
    draw: ({ pen, st }: Ctx, p: Record<LineProps, number>) => {
      for (const run of runs(p)) sLine(pen, st, run, colour(), DUST_WEIGHT);
    },
    marks: ({ st }: Ctx, p: Record<LineProps, number>): Mark[] => runs(p).map((pts): Mark => ({ pts, r: half(st, DUST_WEIGHT) })),
  };
};

export const SIEVE_ONE = sieveOf(ROLE_TONES.one, 1.5);
export const SIEVE_TWO = sieveOf(ROLE_TONES.two, 1.5);
export const DUST_ONE = dustOf(ROLE_TONES.one);
export const DUST_TWO = dustOf(ROLE_TONES.two);
export const KOCH_ONE = lineOf(kochPoints(KOCH_DRAWN), ROLE_TONES.one, 1.5);

// --- the grid of cells, with the whole plane as its mark ---

type CellProps = "x0" | "y0" | "x1" | "y1" | "size";

/**
 * the grid of `sheet.cells` of the shared builder, with one change: the shared item declares only the outline of its plane, so the check of layout finds the lines inside
 * the grid bare; here the whole plane is declared, which holds every line and every cell. a label still keeps out of the plane
 */
export function gridOn(s: Sheet, name: string, box: Box, range: PlaneSpec, counter: Counter, size: number, o: { sizes?: number[]; fill?: Tone } = {}): { grid: string; count: (size: number) => number } {
  const base = cellsOf(range, counter, ROLE_TONES[o.fill ?? "one"], ROLE_TONES.muted);
  const item: CustomItem<CellProps> = {
    ...base,
    marks: (_ctx: Ctx, p: Record<CellProps, number>): Mark[] => (gridOf(range, p.size) ? [{ box: { x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 } }] : []),
  } as CustomItem<CellProps>;
  const grid = s.use(name, item, { x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1, size });
  if (o.sizes) s.need(lazyOf(() => o.sizes?.forEach((side) => counter.cells(side))));
  return { grid, count: counter.count };
}

// --- a picture of each figure of the chapter, in a square of a given side ---

export type PictureKind = "point" | "dust" | "rule" | "koch" | "sieve" | "square" | "za" | "gb" | "no";

/** the height of each figure over its width, so a layout can fit it */
export const aspectOf = (kind: PictureKind): number => {
  switch (kind) {
    case "point":
      return 0;
    case "dust":
      return DUST_HEIGHT;
    case "rule":
      return 0;
    case "koch":
      return KOCH_HEIGHT;
    case "sieve":
      return SIEVE_HEIGHT;
    case "square":
      return 1;
    default:
      return coastOfReal(kind).aspect;
  }
};

/**
 * the picture of a figure centred on (cx, cy), `size` wide (the point is a dot, the square is a filled square of that side). `o` is the look of the item: `off` and `solo` for a picture an
 * act shows, `dot` the size in pixels of the dot of the point
 */
export function pictureOf(s: Sheet, kind: PictureKind, cx: number, cy: number, size: number, o: Base & { dot?: number } = {}): string {
  const { dot, ...base } = o;
  const [x0, x1] = [cx - size / 2, cx + size / 2];
  switch (kind) {
    case "point":
      return s.dot(cx, cy, { tone: "one", size: dot ?? 6, trail: 0, ...base });
    case "dust":
      return s.own("dust_one", DUST_ONE, { x0, y0: cy - (DUST_HEIGHT * size) / 2, x1 }, base);
    case "rule":
      return s.own("rule1", SHAPES.rule, { x0, y0: cy, size, n: 1 }, base);
    case "koch":
      return s.own("koch_one", KOCH_ONE, { x0, y0: cy - (KOCH_HEIGHT * size) / 2, x1 }, base);
    case "sieve":
      return s.own("sieve_one", SIEVE_ONE, { x0, y0: cy - (SIEVE_HEIGHT * size) / 2, x1 }, base);
    case "square":
      return s.bar(cx, cy - size / 2, size, size, { tone: "one", ...base });
    default:
      return s.own(`coast_${kind}`, COAST_LINES[kind], { x0, y0: cy - (coastOfReal(kind).aspect * size) / 2, x1 }, base);
  }
}

// --- the axis of dimension with its marks ---

/** a mark of the axis: the figure it stands for, and its dimension */
export type AxisMark = { kind: PictureKind; value: number };

/** the figures of the chapter on the axis of dimension: a point, the dust, the segment, the Koch curve, the Sierpinski triangle and the square */
export const FIGURE_MARKS: AxisMark[] = [
  { kind: "point", value: 0 },
  { kind: "dust", value: FIGURE_DIMS.dust },
  { kind: "rule", value: 1 },
  { kind: "koch", value: FIGURE_DIMS.koch },
  { kind: "sieve", value: FIGURE_DIMS.sieve },
  { kind: "square", value: 2 },
];

/** the three real coasts on the axis of dimension */
export const COAST_MARKS: AxisMark[] = REAL_COASTS.map((c): AxisMark => ({ kind: c.id, value: c.dimension }));

/** the line the axis lies on: from (x0, y0) to (x1, y1), horizontal on a wide stage and vertical (the value growing upward) on a phone */
export type AxisLine = { x0: number; y0: number; x1: number; y1: number };

export type PlacedMark = { mark: AxisMark; at: Point; number: string; picture: string };

// the length of the tick of a mark, in pixels, and the least gap a picture keeps from its number
const TICK_PX = 5;
// the digits of a number of the axis
const DIGITS = 2;

/** the point of the axis where a value stands */
export const pointAt = (line: AxisLine, from: number, to: number, value: number): Point => {
  const t = (value - from) / (to - from);
  return [line.x0 + t * (line.x1 - line.x0), line.y0 + t * (line.y1 - line.y0)];
};

/**
 * the axis of dimension from `from` to `to` with a mark for each figure: a tick, its number next to the tick, and the picture of the figure beyond the number. a mark on the side
 * +1 stands above a horizontal axis and right of a vertical one, on -1 below it and left of it. the pictures are `size` wide
 */
export function markedAxis(s: Sheet, line: AxisLine, range: { from: number; to: number }, marks: readonly { mark: AxisMark; side: 1 | -1 }[], size: number, o: Base = {}): { axis: string; placed: PlacedMark[] } {
  const axis = s.seg(line.x0, line.y0, line.x1, line.y1, { tone: "ink", ...o });
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  const tick = unitsOf(s.narrow, TICK_PX);
  const placed = marks.map(({ mark, side }): PlacedMark => {
    const [px, py] = pointAt(line, range.from, range.to, mark.value);
    const text = mark.value.toFixed(DIGITS).replace(/\.?0+$/, "");
    if (s.narrow) {
      // a vertical axis: the number beside the tick, the picture beyond the number
      const width = widthOf(s, text, "number");
      s.seg(px - tick, py, px + tick, py, { tone: "ink", ...o });
      const numberX = px + side * (tick + gap + width / 2);
      s.num(numberX, py, mark.value, { digits: DIGITS, tone: "muted", ...o });
      const picture = pictureOf(s, mark.kind, numberX + side * (width / 2 + gap + size / 2), py, size, o);
      return { mark, at: [px, py], number: text, picture };
    }
    // a horizontal axis: the number over or under the tick, the picture beyond the number
    s.seg(px, py - tick, px, py + tick, { tone: "ink", ...o });
    const numberY = py + side * (tick + gap + num / 2);
    s.num(px, numberY, mark.value, { digits: DIGITS, tone: "muted", ...o });
    const picture = pictureOf(s, mark.kind, px, numberY + side * (num / 2 + gap + size / 2), size, o);
    return { mark, at: [px, py], number: text, picture };
  });
  return { axis, placed };
}

/** the box of a figure's picture that fits `area` with a margin, as large as it can be */
export function pictureSize(area: Box, kind: PictureKind): number {
  const [w, h] = [area.x1 - area.x0, area.y1 - area.y0];
  const aspect = aspectOf(kind);
  return aspect > 0 ? Math.min(w, h / aspect) : w;
}
