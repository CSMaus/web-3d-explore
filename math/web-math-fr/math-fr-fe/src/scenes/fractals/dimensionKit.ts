import { sLine } from "@/scenes/kit";
import { TEXT_SIZES, frameBox, unitsOf } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { decimalOf } from "@/scenes/stage/plain";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import type { Box, Sheet } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { KOCH_MAPS, applySimilarity } from "@/systems/similar";

/**
 * the parts of the page on dimension that the shared builder does not know: a line of points drawn in a box (a coast, the Koch curve), the four copies the Koch curve is made of,
 * and the segment, the square and the cube with their enlargement divided into copies. each declares the lines it draws, so the checks of layout see them. every text on these
 * pictures is made by the sheet, not by an item
 */

/** the width of a glyph of a label or a number in heights of its text, as the shared builder measures a label */
const GLYPH = 0.6;
// the gap between a text and the thing it names, in pixels
const NAME_GAP_PX = 10;

type Where = { wide: Frame; narrow: Frame };
export type { Where };

/** the box of a place of the field on this sheet's stage */
export const boxOf = (s: Sheet, where: Where): Box => frameBox(s.narrow, s.narrow ? where.narrow : where.wide);

/** the height of a text of this kind in stage units on this sheet's stage */
export const heightOf = (s: Sheet, kind: keyof typeof TEXT_SIZES): number => unitsOf(s.narrow, TEXT_SIZES[kind]);
/** about how wide a text is, in stage units on this sheet's stage */
export const widthOf = (s: Sheet, text: string, kind: keyof typeof TEXT_SIZES): number => text.length * GLYPH * heightOf(s, kind);
/** the gap between a thing and the text that names it, in stage units on this sheet's stage */
export const nameGap = (s: Sheet): number => unitsOf(s.narrow, NAME_GAP_PX);

/** a number written with exactly this many digits after the decimal sign of the language of the page: 3,00 and not 3 */
export const fixedOf =
  (digits: number) =>
  (value: number): string =>
    value.toFixed(digits).replace(".", decimalOf());

/** the tex of a number with this many digits after its point, set by the formula in the sign of the page's language */
export const texFixed = (value: number, digits: number): string => value.toFixed(digits);

/** a part of a formula in the colour of a role: the colour is read when the formula is made, so it follows the theme */
export const inRole = (tone: Tone, tex: string): string => `\\textcolor{${ROLE_TONES[tone]()}}{${tex}}`;

// the length of the mark of a number on a line of numbers, either side of the line, in pixels
const TICK_PX = 5;

export type NumberLine = { axis: string; y: number; x0: number; x1: number; at: (value: number) => number };

/**
 * a line of numbers from `from` to `to` over the stage from x0 to x1 at the height y, each tick with its number under it (the digits after the point are what the number needs, up
 * to two); a tick named in `ink` has its number in the colour of the answer. `named` is the id of the word that names the line, set under the numbers at its right end. a
 * graph is not used for it: the vertical axis of a graph stands at 0, and these lines do not start there
 */
export function numberLine(s: Sheet, from: number, to: number, x0: number, x1: number, y: number, ticks: readonly number[], o: { ink?: readonly number[]; named?: string } = {}): NumberLine {
  const at = (value: number): number => x0 + ((value - from) / (to - from)) * (x1 - x0);
  const [num, gap, lab] = [heightOf(s, "number"), nameGap(s), heightOf(s, "label")];
  const tick = unitsOf(s.narrow, TICK_PX);
  const axis = s.seg(x0, y, x1, y, { tone: "ink" });
  for (const value of ticks) {
    s.seg(at(value), y - tick, at(value), y + tick, { tone: "ink" });
    s.num(at(value), y - tick - gap - num / 2, value, { digits: 2, tone: o.ink?.includes(value) ? "ink" : "muted" });
  }
  if (o.named) s.label(o.named, x1, y - tick - 2 * gap - num - lab / 2, { align: "right", tone: "muted" });
  return { axis, y, x0, x1, at };
}

/** the box that a figure of this height over width takes, as large as it can be in an area and centred in it */
export function fitFigure(area: Box, aspect: number): Box {
  const [w, h] = [area.x1 - area.x0, area.y1 - area.y0];
  const [fw, fh] = h / w < aspect ? [h / aspect, h] : [w, w * aspect];
  const [cx, cy] = [(area.x0 + area.x1) / 2, (area.y0 + area.y1) / 2];
  return { x0: cx - fw / 2, y0: cy - fh / 2, x1: cx + fw / 2, y1: cy + fh / 2 };
}

// the points that stand for a long line in its marks: at most this many, taken at an even stride, so a deep line keeps the check of its lines cheap
const MOST_MARKS = 2100;
const strided = (pts: Point[]): Point[] => {
  const stride = Math.max(1, Math.ceil(pts.length / MOST_MARKS));
  return pts.filter((_, i) => i % stride === 0 || i === pts.length - 1);
};

// --- a line of points in a box ---

export type LineProps = "x0" | "y0" | "x1";

/** a line of points in the unit of its figure, drawn from (`x0`, `y0`) and `x1 - x0` wide: the unit of the figure is the width of the box */
export const lineOf = (all: readonly Point[], colour: () => string, weight: number): CustomItem<LineProps> => {
  const pointsOf = (p: Record<LineProps, number>): Point[] => all.map(([u, v]): Point => [p.x0 + u * (p.x1 - p.x0), p.y0 + v * (p.x1 - p.x0)]);
  return {
    kind: "custom",
    props: ["x0", "y0", "x1"],
    draw: ({ pen, st }: Ctx, p: Record<LineProps, number>) => sLine(pen, st, pointsOf(p), colour(), weight),
    marks: ({ st }: Ctx, p: Record<LineProps, number>): Mark[] => [{ pts: strided(pointsOf(p)), r: half(st, weight) }],
  };
};

/** the enlargement of a figure in the unit of its width made of the maps of its copies: each copy is the figure put by its own map */
export const copiesLineOf = (all: readonly Point[], colour: () => string, weight: number): CustomItem<LineProps> => {
  const runsOf = (p: Record<LineProps, number>): Point[][] =>
    KOCH_MAPS.map((map) => all.map((q): Point => {
      const [u, v] = applySimilarity(map, q);
      return [p.x0 + u * (p.x1 - p.x0), p.y0 + v * (p.x1 - p.x0)];
    }));
  return {
    kind: "custom",
    props: ["x0", "y0", "x1"],
    draw: ({ pen, st }: Ctx, p: Record<LineProps, number>) => {
      for (const run of runsOf(p)) sLine(pen, st, run, colour(), weight);
    },
    marks: ({ st }: Ctx, p: Record<LineProps, number>): Mark[] => runsOf(p).map((pts): Mark => ({ pts: strided(pts), r: half(st, weight) })),
  };
};

// --- the segment, the square and the cube ---

export type ShapeProps = "x0" | "y0" | "size" | "n";
export type ShapeKind = "rule" | "square" | "cube";

/** how far the cube goes back, in edges of its front: it is drawn along the diagonal up and to the right */
export const DEPTH = 0.4;
const OUTLINE = 2;
const DIVIDE = 1;
// the length of the marks that cut a segment into its copies, in edges, and of the caps at its ends
const CUT = 0.14;
const CAP = 0.1;

type Stroke = { pts: Point[]; tone: Tone; weight: number };

/** the width and the height a figure takes for an edge of 1, so a layout can fit it */
export const extentOf = (kind: ShapeKind): { w: number; h: number } => (kind === "rule" ? { w: 1, h: CUT } : kind === "square" ? { w: 1, h: 1 } : { w: 1 + DEPTH, h: 1 + DEPTH });

/**
 * the strokes of a figure of this kind whose front edge is `size` and whose lower left corner is (`x0`, `y0`): the outline in the role of the figure, and, when it is cut in `n`
 * parts along each edge, the lines of the cuts in the role of a copy. a segment lies along y0 with its cuts across it
 */
function strokesOf(kind: ShapeKind, p: Record<ShapeProps, number>): Stroke[] {
  const [x0, y0, size] = [p.x0, p.y0, p.size];
  const n = Math.max(1, Math.round(p.n));
  const out: Stroke[] = [];
  const cut = (i: number): number => (size * i) / n;
  if (kind === "rule") {
    out.push({ pts: [[x0, y0], [x0 + size, y0]], tone: "one", weight: OUTLINE });
    for (const x of [0, size]) out.push({ pts: [[x0 + x, y0 - CAP * size], [x0 + x, y0 + CAP * size]], tone: "one", weight: OUTLINE });
    for (let i = 1; i < n; i += 1) out.push({ pts: [[x0 + cut(i), y0 - CUT * size], [x0 + cut(i), y0 + CUT * size]], tone: "two", weight: OUTLINE });
    return out;
  }
  if (kind === "square") {
    for (let i = 1; i < n; i += 1) {
      out.push({ pts: [[x0 + cut(i), y0], [x0 + cut(i), y0 + size]], tone: "two", weight: DIVIDE });
      out.push({ pts: [[x0, y0 + cut(i)], [x0 + size, y0 + cut(i)]], tone: "two", weight: DIVIDE });
    }
    out.push({ pts: [[x0, y0], [x0 + size, y0], [x0 + size, y0 + size], [x0, y0 + size], [x0, y0]], tone: "one", weight: OUTLINE });
    return out;
  }
  const d = DEPTH * size;
  const [top, right] = [y0 + size, x0 + size];
  // the cuts on the three faces that show: the front, the top and the right
  for (let i = 1; i < n; i += 1) {
    const t = cut(i);
    const back = (d * i) / n;
    out.push({ pts: [[x0 + t, y0], [x0 + t, top]], tone: "two", weight: DIVIDE });
    out.push({ pts: [[x0, y0 + t], [right, y0 + t]], tone: "two", weight: DIVIDE });
    out.push({ pts: [[x0 + t, top], [x0 + t + d, top + d]], tone: "two", weight: DIVIDE });
    out.push({ pts: [[x0 + back, top + back], [right + back, top + back]], tone: "two", weight: DIVIDE });
    out.push({ pts: [[right, y0 + t], [right + d, y0 + t + d]], tone: "two", weight: DIVIDE });
    out.push({ pts: [[right + back, y0 + back], [right + back, top + back]], tone: "two", weight: DIVIDE });
  }
  out.push({ pts: [[x0, y0], [right, y0], [right, top], [x0, top], [x0, y0]], tone: "one", weight: OUTLINE });
  out.push({ pts: [[x0, top], [x0 + d, top + d], [right + d, top + d], [right, top]], tone: "one", weight: OUTLINE });
  out.push({ pts: [[right, y0], [right + d, y0 + d], [right + d, top + d]], tone: "one", weight: OUTLINE });
  return out;
}

/** the segment, the square or the cube as an item; the cuts show when `n` is more than 1 */
export const shapeOf = (kind: ShapeKind): CustomItem<ShapeProps> => ({
  kind: "custom",
  props: ["x0", "y0", "size", "n"],
  defaults: { n: 1 },
  draw: ({ pen, st }: Ctx, p: Record<ShapeProps, number>) => {
    for (const stroke of strokesOf(kind, p)) sLine(pen, st, stroke.pts, ROLE_TONES[stroke.tone](), stroke.weight);
  },
  marks: ({ st }: Ctx, p: Record<ShapeProps, number>): Mark[] => strokesOf(kind, p).map((stroke): Mark => ({ pts: stroke.pts, r: half(st, stroke.weight) })),
});

export const SHAPES: Record<ShapeKind, CustomItem<ShapeProps>> = { rule: shapeOf("rule"), square: shapeOf("square"), cube: shapeOf("cube") };
