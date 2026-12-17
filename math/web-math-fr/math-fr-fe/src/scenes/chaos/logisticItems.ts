import { lerp, sBox, sDot, sFrame, sLine, withAlpha } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { lerpPoint } from "@/scenes/stage/geometry";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { inkItem } from "@/scenes/chaos/lorenzDraw";
import type { Ink } from "@/scenes/chaos/lorenzDraw";
import { START, YEARS_CHAIN, YEARS_RUN, CHAIN, GAP_HIGH, GAP_LOW, GAP_STAIRS, cycleOf, gapPowerAt, seriesOf } from "@/scenes/chaos/logisticData";
import { cobweb, logistic } from "@/systems/maps";

/**
 * the parts of the page on the logistic map that no other chapter has: the pond of places that fill with fish, the strip of the share, the curve of the rule at a
 * setting, the staircase between the curve and the diagonal, a run of years and the levels a run settles on. each is drawn in its box, which its pose gives it, and
 * each declares the boxes and lines it draws. the sizes of text, the colours of the roles and the axes are the shared builder's
 */

type Box4 = "x0" | "y0" | "x1" | "y1";
type Frame = Record<Box4, number>;
const FR: Box4[] = ["x0", "y0", "x1", "y1"];

// the pond is this many places across and down, filled from the bottom; an empty place shows at this opacity; a place is this share of its cell wide
const COLS = 10;
const CENTRE = 0.5;
const EMPTY_ALPHA = 0.3;
const PLACE_SHARE = 0.32;
// the weights of lines in pixels and the radius of a dot of a run in pixels
const THIN = 1;
const CURVE_W = 2;
const RUNG_W = 1.5;
const LINE_W = 1.5;
const LEVEL_W = 1.5;
const DASH = [5, 4];
const SMALL_DOT = 3;
// the points of the curve of the rule
const CURVE_N = 40;

const bx = (p: Frame, v: number) => lerp(p.x0, p.x1, v);
const by = (p: Frame, v: number) => lerp(p.y0, p.y1, v);
const boxMark = (p: Frame): Mark => ({ box: { x0: p.x0, y0: p.y0, x1: p.x1, y1: p.y1 } });
const colourOf = (tone: Tone): string => ROLE_TONES[tone]();

/** the first part of a line through points: `n` segments, the last one part way */
export function headOf(pts: Point[], n: number): Point[] {
  const whole = Math.min(pts.length - 1, Math.max(0, Math.floor(n)));
  const out = pts.slice(0, whole + 1);
  if (whole < pts.length - 1) out.push(lerpPoint(pts[whole], pts[whole + 1], Math.min(1, Math.max(0, n - whole))));
  return out;
}

/** the pond: 100 places filled from the bottom up to the share `fill`; a filled place is the colour of a quantity */
export const pondItem: CustomItem<"fill" | Box4> = {
  kind: "custom",
  props: ["fill", ...FR],
  draw: ({ pen, st }: Ctx, p: Record<"fill" | Box4, number>) => {
    const [cw, ch] = [(p.x1 - p.x0) / COLS, (p.y1 - p.y0) / COLS];
    const radius = Math.min(cw, ch) * PLACE_SHARE * st.unit;
    for (let j = 0; j < COLS * COLS; j += 1) {
      const filled = Math.min(1, Math.max(0, p.fill * COLS * COLS - j));
      const [x, y] = [p.x0 + cw * ((j % COLS) + CENTRE), p.y0 + ch * (Math.floor(j / COLS) + CENTRE)];
      withAlpha(pen, EMPTY_ALPHA + (1 - EMPTY_ALPHA) * filled, () => sDot(pen, st, x, y, radius, filled > 0 ? colourOf("one") : colourOf("muted")));
    }
  },
  marks: (_: Ctx, p: Record<"fill" | Box4, number>): Mark[] => [boxMark(p)],
};

/** the share as a strip: its frame, and the part of its length that the share fills */
export const stripItem: CustomItem<"fill" | Box4> = {
  kind: "custom",
  props: ["fill", ...FR],
  draw: ({ pen, st }: Ctx, p: Record<"fill" | Box4, number>) => {
    sBox(pen, st, p.x0, p.y0, bx(p, Math.min(1, Math.max(0, p.fill))), p.y1, colourOf("one"));
    sFrame(pen, st, p.x0, p.y0, p.x1, p.y1, colourOf("muted"), THIN);
  },
  // the frame is a line, and the filled part a box
  marks: ({ st }: Ctx, p: Record<"fill" | Box4, number>): Mark[] => [
    { pts: [[p.x0, p.y0], [p.x1, p.y0], [p.x1, p.y1], [p.x0, p.y1], [p.x0, p.y0]], r: half(st, THIN) },
    { box: { x0: p.x0, y0: p.y0, x1: bx(p, Math.min(1, Math.max(0, p.fill))), y1: p.y1 } },
  ],
};

const curvePts = (r: number, p: Frame): Point[] => {
  const rule = logistic(r);
  return Array.from({ length: CURVE_N + 1 }, (_, i): Point => [bx(p, i / CURVE_N), by(p, rule(i / CURVE_N))]);
};

/** the curve of the rule at the setting `r`, in the box of a graph of the map */
export const ruleItem: CustomItem<"r" | Box4> = {
  kind: "custom",
  props: ["r", ...FR],
  draw: ({ pen, st }: Ctx, p: Record<"r" | Box4, number>) => sLine(pen, st, curvePts(p.r, p), colourOf("one"), CURVE_W),
  marks: ({ st }: Ctx, p: Record<"r" | Box4, number>) => [{ pts: curvePts(p.r, p), r: half(st, CURVE_W) }],
};

const stairPts = (r: number, p: Frame): Point[] => {
  const rungs = cobweb(logistic(r), START, YEARS_RUN);
  return [[bx(p, rungs[0].x0), by(p, rungs[0].y0)], ...rungs.map((g): Point => [bx(p, g.x1), by(p, g.y1)])];
};

/** the staircase between the curve and the diagonal, from the start of the page: `count` rungs, each of a segment up and a segment across; a half rung is the segment up */
export const stairsItem: CustomItem<"r" | "count" | Box4> = {
  kind: "custom",
  props: ["r", "count", ...FR],
  draw: ({ pen, st }: Ctx, p: Record<"r" | "count" | Box4, number>) => sLine(pen, st, headOf(stairPts(p.r, p), p.count * 2), colourOf("two"), RUNG_W),
  marks: ({ st }: Ctx, p: Record<"r" | "count" | Box4, number>): Mark[] => [{ pts: headOf(stairPts(p.r, p), p.count * 2), r: half(st, RUNG_W) }],
};

/** a run of years in a graph: the line to the point reached, a dot at every whole year reached, and the line dashed when asked */
function runDraw(pts: Point[], count: number, tone: Tone, dashed: boolean, { pen, st }: Ctx): void {
  const colour = colourOf(tone);
  if (dashed) pen.ctx.setLineDash(DASH);
  sLine(pen, st, headOf(pts, count), colour, LINE_W);
  pen.ctx.setLineDash([]);
  pts.forEach(([x, y], k) => {
    const shown = Math.min(1, Math.max(0, count - k + 1));
    if (shown > 0) withAlpha(pen, shown, () => sDot(pen, st, x, y, SMALL_DOT, colour));
  });
}

const runPts = (values: Float64Array, years: number, p: Frame): Point[] => Array.from(values, (v, k): Point => [bx(p, k / years), by(p, v)]);

/** the chain of the step repeat: the shares of the first years at the setting that settles */
export const chainItem: CustomItem<"count" | Box4> = {
  kind: "custom",
  props: ["count", ...FR],
  draw: (ctx: Ctx, p: Record<"count" | Box4, number>) => runDraw(runPts(CHAIN, YEARS_CHAIN, p), p.count, "one", false, ctx),
  marks: ({ st }: Ctx, p: Record<"count" | Box4, number>): Mark[] => [{ pts: headOf(runPts(CHAIN, YEARS_CHAIN, p), p.count), r: half(st, LINE_W) }],
};

/** the run of years at the setting `r` from the start `x0`, drawn in the tone given, dashed or solid */
export const runItem = (x0: number, tone: Tone, dashed: boolean): CustomItem<"r" | "count" | Box4> => ({
  kind: "custom",
  props: ["r", "count", ...FR],
  draw: (ctx: Ctx, p: Record<"r" | "count" | Box4, number>) => runDraw(runPts(seriesOf(p.r, x0), YEARS_RUN, p), p.count, tone, dashed, ctx),
  marks: ({ st }: Ctx, p: Record<"r" | "count" | Box4, number>): Mark[] => [{ pts: headOf(runPts(seriesOf(p.r, x0), YEARS_RUN, p), p.count), r: half(st, LINE_W) }],
});

// the years a small graph of the last step runs over
const MINI_YEARS = 16;

/** a small graph of the share over the first years at the setting `r`, in its two axes with no numbers */
export const miniItem = (r: number): CustomItem<Box4> => {
  const unit = Array.from(seriesOf(r, START, MINI_YEARS + 1), (v, k): Point => [k / MINI_YEARS, v]);
  const onBox = (p: Frame): Point[] => unit.map(([x, y]): Point => [bx(p, x), by(p, y)]);
  return {
    kind: "custom",
    props: FR,
    draw: ({ pen, st }: Ctx, p: Record<Box4, number>) => {
      const [muted, one] = [colourOf("muted"), colourOf("one")];
      sLine(pen, st, [[p.x0, p.y0], [p.x1, p.y0]], muted, THIN);
      sLine(pen, st, [[p.x0, p.y0], [p.x0, p.y1]], muted, THIN);
      sLine(pen, st, onBox(p), one, LINE_W);
      onBox(p).forEach(([x, y]) => sDot(pen, st, x, y, SMALL_DOT, one));
    },
    marks: ({ st }: Ctx, p: Record<Box4, number>): Mark[] => [
      { pts: [[p.x0, p.y1], [p.x0, p.y0], [p.x1, p.y0]], r: half(st, THIN) },
      { pts: onBox(p), r: half(st, LINE_W) },
    ],
  };
};

// the gap graph: the head's radius in pixels, the line's weight, and the gap in stage units between a power of ten and the axis it stands at
const GAP_HEAD = 5;
const GAP_LINE_W = 3;
const GAP_TICK = 0.9;
const GAP_SIDE = 1.2;
const SUPER: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
const powerOf = (n: number): string => `10${[...String(n)].map((c) => SUPER[c] ?? c).join("")}`;
// the powers of ten written on the axis: the lowest, the middle and the highest
const GAP_LABELLED = [GAP_LOW, Math.round((GAP_LOW + GAP_HIGH) / 2), GAP_HIGH];

/**
 * the growth of the gap between the two ponds, in the plot box: the years across and the power of ten the gap has reached up, as stairs with a step for each power,
 * as the graph of the difference of the page on chaos draws it. the line and its head stand at the year `count`, and the powers stand on the axis
 */
export const gapItem = inkItem(
  ["x0", "y0", "x1", "y1", "count"] as const,
  (_ctx, p): Ink => {
    const at = (year: number, power: number): Point => [lerp(p.x0, p.x1, year / YEARS_RUN), lerp(p.y0, p.y1, (power - GAP_LOW) / (GAP_HIGH - GAP_LOW))];
    const now = Math.min(YEARS_RUN, Math.max(0, p.count));
    const stairs: Point[] = [at(0, GAP_LOW)];
    for (const { power, year } of GAP_STAIRS) if (year <= now) stairs.push(at(year, power - 1), at(year, power));
    const head = at(now, gapPowerAt(now));
    stairs.push(head);
    return {
      lines: [
        { pts: stairs, tone: "two", weight: GAP_LINE_W },
        ...GAP_LABELLED.map((power) => ({ pts: [at(0, power), [at(0, power)[0] - GAP_TICK, at(0, power)[1]] as Point], tone: "muted" as const, weight: THIN, through: true })),
      ],
      dots: [{ at: head, px: GAP_HEAD, tone: "two" }],
      texts: GAP_LABELLED.map((power) => ({ s: powerOf(power), x: at(0, power)[0] - GAP_TICK - GAP_SIDE, y: at(0, power)[1], tone: "muted" as const, align: "right" as CanvasTextAlign, role: "number" as const })),
    };
  },
  { count: 0 },
);

/** the levels the run settles on at the setting `r`: a dashed line across the graph at each value of the cycle; none when the share never repeats */
export const levelsItem: CustomItem<"r" | Box4> = {
  kind: "custom",
  props: ["r", ...FR],
  draw: ({ pen, st }: Ctx, p: Record<"r" | Box4, number>) => {
    pen.ctx.setLineDash(DASH);
    for (const v of cycleOf(p.r)) sLine(pen, st, [[p.x0, by(p, v)], [p.x1, by(p, v)]], colourOf("muted"), LEVEL_W);
    pen.ctx.setLineDash([]);
  },
  // a setting with no cycle has no level: the item then declares the point its lines would start from
  marks: ({ st }: Ctx, p: Record<"r" | Box4, number>): Mark[] => {
    const levels = cycleOf(p.r).map((v): Mark => ({ pts: [[p.x0, by(p, v)], [p.x1, by(p, v)]] as Point[], r: half(st, THIN) }));
    return levels.length ? levels : [{ pts: [[p.x0, p.y0]], r: 0 }];
  },
};
