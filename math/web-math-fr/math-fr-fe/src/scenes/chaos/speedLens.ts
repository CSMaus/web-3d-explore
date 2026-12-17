import { sDot, sLine } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { mapIn } from "@/scenes/stage/parts";
import type { AxesSpec } from "@/scenes/stage/parts";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { MOMENT } from "@/systems/derivative";

/**
 * the picture of the step squeeze: the second point on the curve at a gap after the moment or before it, the secant through the two points with its
 * triangle, and a lens beside them that shows the same neighbourhood of the moment magnified by the gap, so the triangle stays as large when the gap
 * is a hundredth of a second. the lens keeps the slope that the graph shows: the same pixels to a second and to a metre as the graph's
 */

type Props = "x0" | "y0" | "x1" | "y1" | "lx0" | "ly0" | "lx1" | "ly1" | "gap" | "before";
type Line = { pts: Point[]; tone: Tone; weight: number };
type Dot = { at: Point; tone: Tone; size: number };

// the side of a gap before the moment is a value above this
const BEFORE_FROM = 0.5;
// the secant on the graph reaches this many seconds each side of the middle of the gap
const SECANT_REACH = 1;
// the window of the lens is this many gaps wide on each side of the middle of the gap
const LENS_REACH = 0.75;
const LENS_SAMPLES = 24;
const MAIN_WEIGHT = 2;
const THIN_WEIGHT = 1;
const DOT_SIZE = 4;

/** the lines and dots of the picture for the values of its props */
function partsOf(spec: AxesSpec, fn: (t: number) => number, p: Record<Props, number>): { lines: Line[]; dots: Dot[] } {
  const box = { x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 };
  const at = (t: number, v: number): Point => mapIn(box, spec, t, v);
  const after = p.before < BEFORE_FROM;
  const g = p.gap;
  const here: Point = [MOMENT, fn(MOMENT)];
  const other: Point = [MOMENT + (after ? g : -g), fn(MOMENT + (after ? g : -g))];
  const [left, right] = after ? [here, other] : [other, here];
  const corner: Point = [right[0], left[1]];
  const slope = (right[1] - left[1]) / g;
  const middle = (left[0] + right[0]) / 2;
  const line = (t: number): Point => at(t, left[1] + slope * (t - left[0]));
  const lines: Line[] = [
    { pts: [line(middle - SECANT_REACH), line(middle + SECANT_REACH)], tone: "two", weight: MAIN_WEIGHT },
    { pts: [at(...left), at(...corner), at(...right)], tone: "muted", weight: THIN_WEIGHT },
  ];
  const dots: Dot[] = [
    { at: at(...here), tone: "one", size: DOT_SIZE },
    { at: at(...other), tone: "sky", size: DOT_SIZE },
  ];
  // the lens: its box, and the window of the neighbourhood it shows, in the pixels to a second and to a metre of the graph
  const w = LENS_REACH * g;
  const [lw, lh] = [p.lx1 - p.lx0, p.ly1 - p.ly0];
  const aspect = (p.y1 - p.y0) / (spec.yMax - spec.yMin) / ((p.x1 - p.x0) / (spec.xMax - (spec.xMin ?? 0)));
  const kx = lw / (2 * w);
  const ky = kx * aspect;
  const centre = (left[1] + right[1]) / 2;
  const lens = (t: number, v: number): Point => [p.lx0 + (t - (middle - w)) * kx, p.ly0 + lh / 2 + (v - centre) * ky];
  const inside = (pt: Point): boolean => pt[1] >= p.ly0 && pt[1] <= p.ly1;
  const along = (value: (t: number) => number): Point[] =>
    Array.from({ length: LENS_SAMPLES + 1 }, (_, i): Point => {
      const t = middle - w + (2 * w * i) / LENS_SAMPLES;
      return lens(t, value(t));
    }).filter(inside);
  lines.push(
    { pts: [[p.lx0, p.ly0], [p.lx1, p.ly0], [p.lx1, p.ly1], [p.lx0, p.ly1], [p.lx0, p.ly0]], tone: "muted", weight: THIN_WEIGHT },
    { pts: along(fn), tone: "one", weight: MAIN_WEIGHT },
    { pts: along((t) => left[1] + slope * (t - left[0])), tone: "two", weight: THIN_WEIGHT },
    { pts: [lens(...left), lens(...corner), lens(...right)], tone: "muted", weight: THIN_WEIGHT },
  );
  dots.push({ at: lens(...here), tone: "one", size: DOT_SIZE }, { at: lens(...other), tone: "sky", size: DOT_SIZE });
  return { lines: lines.filter((l) => l.pts.length > 1), dots };
}

/** the item of the step squeeze: the graph's box, the lens's box, the length of the gap and its side (0 after the moment, 1 before it) are its values */
export const squeezeOf = (spec: AxesSpec, fn: (t: number) => number): CustomItem<Props> => ({
  kind: "custom",
  props: ["x0", "y0", "x1", "y1", "lx0", "ly0", "lx1", "ly1", "gap", "before"],
  draw: ({ pen, st }: Ctx, p: Record<Props, number>) => {
    const { lines, dots } = partsOf(spec, fn, p);
    for (const l of lines) sLine(pen, st, l.pts, ROLE_TONES[l.tone](), l.weight);
    for (const d of dots) sDot(pen, st, d.at[0], d.at[1], d.size, ROLE_TONES[d.tone]());
  },
  marks: ({ st }: Ctx, p: Record<Props, number>): Mark[] => {
    const { lines, dots } = partsOf(spec, fn, p);
    return [...lines.map((l): Mark => ({ pts: l.pts, r: half(st, l.weight) })), ...dots.map((d): Mark => ({ pts: [d.at], r: d.size / st.unit }))];
  },
});

type Box4 = "x0" | "y0" | "x1" | "y1";

// the dashes of the outline of the area, in pixels: the dash and the gap
const DASH = [5, 4];

/** the outline of the area under a curve over its whole range, from the axis up to the curve and back along the axis, drawn dashed */
export const areaOf = (spec: AxesSpec, fn: (t: number) => number): CustomItem<Box4> => {
  const outline = (p: Record<Box4, number>): Point[] => {
    const box = { x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 };
    return [mapIn(box, spec, 0, 0), mapIn(box, spec, 0, fn(0)), mapIn(box, spec, spec.xMax, fn(spec.xMax)), mapIn(box, spec, spec.xMax, 0), mapIn(box, spec, 0, 0)];
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1"],
    draw: ({ pen, st }: Ctx, p: Record<Box4, number>) => {
      pen.ctx.setLineDash(DASH);
      sLine(pen, st, outline(p), ROLE_TONES.ink(), THIN_WEIGHT);
      pen.ctx.setLineDash([]);
    },
    marks: ({ st }: Ctx, p: Record<Box4, number>): Mark[] => [{ pts: outline(p), r: half(st, THIN_WEIGHT) }],
  };
};
