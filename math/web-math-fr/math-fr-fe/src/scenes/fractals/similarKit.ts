import { sDot, sLine } from "@/scenes/kit";
import { TEXT_SIZES, unitsOf } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { mapIn } from "@/scenes/stage/parts";
import type { Range } from "@/scenes/stage/parts";
import { decimalOf } from "@/scenes/stage/plain";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import type { Box, Sheet } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { kochAt, polygonAt } from "@/systems/similar";

/**
 * the parts of the page on self-similarity that the shared builder does not know: a figure seen through a window (the whole figure, or a part of it
 * enlarged), the walk of a ruler, the Koch curve while a step is made, the polygon of a circle while its sides are doubled, and lines in the numbers of a graph.
 * each declares the box or the line it draws, so the checks of layout see it. every text on these pictures is made by the sheet, not by an item
 */

/**
 * a value that counts steps (a level of the Koch curve, a doubling of sides) is held in hundredths of a level times this much: the engine moves an item's own value
 * at a bounded rate, and a step that is a value of 50 takes about a second at that rate, so the rule is seen to be applied
 */
export const PER_LEVEL = 50;

/** the width of a glyph of a label or a number in heights of its text, as the shared builder measures a label */
const GLYPH = 0.6;
// the gap between a text and the thing it names, in pixels
const NAME_GAP_PX = 10;

/** the height of a text of this kind in stage units on this sheet's stage */
export const heightOf = (s: Sheet, kind: keyof typeof TEXT_SIZES): number => unitsOf(s.narrow, TEXT_SIZES[kind]);
/** about how wide a text is, in stage units on this sheet's stage */
export const widthOf = (s: Sheet, text: string, kind: keyof typeof TEXT_SIZES): number => text.length * GLYPH * heightOf(s, kind);
/** the gap between a thing and the text that names it, in stage units on this sheet's stage */
export const nameGap = (s: Sheet): number => unitsOf(s.narrow, NAME_GAP_PX);

/** the box of the model coast in an area: the area less the strip at its top that the note of the model coast takes, so the note stands in the area, clear of the lines from a frame of magnification to its enlargement under it */
export function modelFit(s: Sheet, area: Box, aspect: number): Box {
  return fitFigure({ ...area, y1: area.y1 - heightOf(s, "label") - 2 * nameGap(s) }, aspect);
}

/** the note that the coast of the pictures is the model coast and not a coast of the map, centred over the box of the coast, in the strip `modelFit` leaves */
export function modelNote(s: Sheet, box: Box): string {
  return s.label("model.note", (box.x0 + box.x1) / 2, box.y1 + nameGap(s) + heightOf(s, "label") / 2, { align: "center", tone: "ink" });
}

/**
 * the unit of length written after a number of kilometres on the picture: the approved text of a label gives it after its last comma ("Длина линейки, км"), in the
 * language of the page, and the label is asked for so the check of the labels sees it
 */
export function unitOf(s: Sheet): string {
  s.book.words.add(UNIT_LABEL);
  s.words.add(UNIT_LABEL);
  return (s.book.word(UNIT_LABEL).split(",").pop() ?? "").trim();
}
const UNIT_LABEL = "ruler.choice";

/** a number written with exactly this many digits after the decimal sign of the language of the page: 6,00 and not 6 */
export const fixedOf =
  (digits: number) =>
  (value: number): string =>
    value.toFixed(digits).replace(".", decimalOf());

/** the box that a figure of this height over width takes, as large as it can be in an area and centred in it */
export function fitFigure(area: Box, aspect: number): Box {
  const [w, h] = [area.x1 - area.x0, area.y1 - area.y0];
  const [fw, fh] = h / w < aspect ? [h / aspect, h] : [w, w * aspect];
  const [cx, cy] = [(area.x0 + area.x1) / 2, (area.y0 + area.y1) / 2];
  return { x0: cx - fw / 2, y0: cy - fh / 2, x1: cx + fw / 2, y1: cy + fh / 2 };
}

// --- a figure seen through a window ---

export type TraceProps = "x0" | "y0" | "x1" | "y1" | "vx" | "vy" | "vw";

// a figure of more points than this, seen through a window at least this wide, is drawn from every `COARSE_STRIDE`th of them
const LONG_FIGURE = 1500;
const COARSE_FROM = 0.5;
const COARSE_STRIDE = 4;

/** the part of a segment that lies in a window, by clipping it to the four sides */
function clipped(a: Point, b: Point, w: Box): [Point, Point] | null {
  let [lo, hi] = [0, 1];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  for (const [p, q] of [[-dx, a[0] - w.x0], [dx, w.x1 - a[0]], [-dy, a[1] - w.y0], [dy, w.y1 - a[1]]]) {
    if (p === 0) {
      if (q < 0) return null;
      continue;
    }
    const r = q / p;
    if (p < 0) lo = Math.max(lo, r);
    else hi = Math.min(hi, r);
    if (lo > hi) return null;
  }
  return [[a[0] + lo * dx, a[1] + lo * dy], [a[0] + hi * dx, a[1] + hi * dy]];
}

/**
 * a line of points in the unit of its figure, drawn in the box `x0..x1`, `y0..y1` as seen through a window: `vx`, `vy` is the centre of the window in the unit of the
 * figure and `vw` its width; the window has the shape of the box, so what shows is the part of the figure in it, enlarged to the box. with the window of the whole figure
 * (centre in the middle, width 1) the figure is drawn whole. the box is its mark
 */
export const traceOf = (all: readonly Point[], colour: () => string, weight: number): CustomItem<TraceProps> => {
  // a long figure seen whole is drawn from every few of its points: at the size of the picture they are a fraction of a pixel apart, and the layout checks keep the line as marks
  const coarse = all.length > LONG_FIGURE ? all.filter((_, i) => i % COARSE_STRIDE === 0 || i === all.length - 1) : all;
  const runsOf = (p: Record<TraceProps, number>): Point[][] => {
    const [w, h] = [p.x1 - p.x0, p.y1 - p.y0];
    if (!(p.vw > 0) || w === 0 || h === 0) return [];
    const pts = p.vw >= COARSE_FROM ? coarse : all;
    const high = (p.vw * h) / w;
    const window: Box = { x0: p.vx - p.vw / 2, y0: p.vy - high / 2, x1: p.vx + p.vw / 2, y1: p.vy + high / 2 };
    const at = ([u, v]: Point): Point => [p.x0 + ((u - window.x0) / p.vw) * w, p.y0 + ((v - window.y0) / high) * h];
    const runs: Point[][] = [];
    let run: Point[] = [];
    for (let i = 0; i + 1 < pts.length; i += 1) {
      const part = clipped(pts[i], pts[i + 1], window);
      if (!part) {
        if (run.length) runs.push(run);
        run = [];
        continue;
      }
      const [from, to] = [at(part[0]), at(part[1])];
      const last = run[run.length - 1];
      if (last && Math.hypot(last[0] - from[0], last[1] - from[1]) < 1e-9) run.push(to);
      else {
        if (run.length) runs.push(run);
        run = [from, to];
      }
      if (part[1][0] !== pts[i + 1][0] || part[1][1] !== pts[i + 1][1]) {
        runs.push(run);
        run = [];
      }
    }
    if (run.length) runs.push(run);
    return runs;
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "vx", "vy", "vw"],
    draw: ({ pen, st }: Ctx, p: Record<TraceProps, number>) => {
      for (const run of runsOf(p)) sLine(pen, st, run, colour(), weight);
    },
    marks: ({ st }: Ctx, p: Record<TraceProps, number>): Mark[] => runsOf(p).map((pts): Mark => ({ pts, r: half(st, weight) })),
  };
};

// --- the walk of a ruler ---

export type RulerProps = "x0" | "y0" | "x1" | "y1" | "shown";

/**
 * the ruler walking along a figure: its marks are in the unit of the figure and the figure is `x1 - x0` wide in the box; the first `shown` rulers are drawn, each
 * a straight line between two marks, and a dot on every mark reached. the box of the figure is its mark
 */
export const rulerOf = (marks: readonly Point[], colour: () => string, weight: number, radius: number): CustomItem<RulerProps> => {
  /** the rulers laid down so far: the line through the marks reached and the part of the next one, and how many marks are reached */
  const laid = (p: Record<RulerProps, number>): { line: Point[]; reached: number } => {
    const w = p.x1 - p.x0;
    const at = ([u, v]: Point): Point => [p.x0 + u * w, p.y0 + v * w];
    if (p.shown <= 0) return { line: [], reached: 0 };
    const whole = Math.min(marks.length - 1, Math.floor(p.shown));
    const part = Math.min(1, Math.max(0, p.shown - whole));
    const line: Point[] = marks.slice(0, whole + 1).map(at);
    if (part > 0 && whole + 1 < marks.length) {
      const [a, b] = [marks[whole], marks[whole + 1]];
      line.push(at([a[0] + part * (b[0] - a[0]), a[1] + part * (b[1] - a[1])]));
    }
    return { line, reached: whole + 1 };
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "shown"],
    draw: ({ pen, st }: Ctx, p: Record<RulerProps, number>) => {
      const { line, reached } = laid(p);
      if (line.length > 1) sLine(pen, st, line, colour(), weight);
      line.slice(0, reached).forEach(([x, y]) => sDot(pen, st, x, y, radius, colour()));
    },
    marks: ({ st }: Ctx, p: Record<RulerProps, number>): Mark[] => {
      const { line } = laid(p);
      return line.length > 1 ? [{ pts: line, r: half(st, weight) }] : [];
    },
  };
};

// --- the Koch curve and the polygon while a step is made ---

export type KochProps = "x0" | "y0" | "x1" | "lv";

/** the points that stand for a long line in its marks: at most this many, taken at an even stride, so a deep curve keeps the check of its lines cheap */
const MOST_MARKS = 2100;
const strided = (pts: Point[]): Point[] => {
  const stride = Math.max(1, Math.ceil(pts.length / MOST_MARKS));
  return pts.filter((_, i) => i % stride === 0 || i === pts.length - 1);
};

/**
 * the Koch curve drawn on the segment from (`x0`, `y0`) to (`x1`, `y0`), its teeth up, at the level `lv` / `PER_LEVEL`: a whole level is the curve of that many
 * steps, and a fraction is the step being made, its new teeth rising from the middles of the segments
 */
export const kochOf = (colour: () => string, weight: number): CustomItem<KochProps> => {
  const pointsOf = (p: Record<KochProps, number>): Point[] => {
    const w = p.x1 - p.x0;
    return kochAt(Math.max(0, p.lv / PER_LEVEL)).map(([u, v]): Point => [p.x0 + u * w, p.y0 + v * w]);
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "lv"],
    draw: ({ pen, st }: Ctx, p: Record<KochProps, number>) => sLine(pen, st, pointsOf(p), colour(), weight),
    marks: ({ st }: Ctx, p: Record<KochProps, number>): Mark[] => [{ pts: strided(pointsOf(p)), r: half(st, weight) }],
  };
};

export type PolygonProps = "x0" | "y0" | "x1" | "lv";

/**
 * the polygon inscribed in a circle whose square is the box with its left edge `x0`, its bottom `y0` and its width `x1 - x0`, at the doubling `lv` / `PER_LEVEL`: a whole
 * doubling is the polygon of that many times twice 6 sides, and a fraction is the sides being cut, their middles rising to the circle
 */
export const polygonOf = (colour: () => string, weight: number): CustomItem<PolygonProps> => {
  const pointsOf = (p: Record<PolygonProps, number>): Point[] => {
    const w = p.x1 - p.x0;
    return polygonAt(Math.max(0, p.lv / PER_LEVEL)).map(([u, v]): Point => [p.x0 + u * w, p.y0 + v * w]);
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "lv"],
    draw: ({ pen, st }: Ctx, p: Record<PolygonProps, number>) => sLine(pen, st, pointsOf(p), colour(), weight),
    marks: ({ st }: Ctx, p: Record<PolygonProps, number>): Mark[] => [{ pts: pointsOf(p), r: half(st, weight) }],
  };
};

// --- lines in the numbers of a graph ---

type BoxProps = "x0" | "y0" | "x1" | "y1";

/** lines given in the numbers of a graph (each a list of points), drawn over the graph box: the way to draw a solid line through measures or a dashed one */
export const linesOf = (spec: Range, lines: readonly (readonly Point[])[], colour: () => string, weight: number): CustomItem<BoxProps> => {
  const drawn = (p: Record<BoxProps, number>): Point[][] => lines.map((line) => line.map(([t, v]) => mapIn(p, spec, t, v)));
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1"],
    draw: ({ pen, st }: Ctx, p: Record<BoxProps, number>) => {
      for (const line of drawn(p)) sLine(pen, st, line, colour(), weight);
    },
    marks: ({ st }: Ctx, p: Record<BoxProps, number>): Mark[] => drawn(p).map((pts): Mark => ({ pts, r: half(st, weight) })),
  };
};
