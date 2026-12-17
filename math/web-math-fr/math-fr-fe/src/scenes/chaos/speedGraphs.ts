import { ACCEL, AFTER, BEFORE, PATH, PLAIN, QUIET, SPEED, TIME } from "@/scenes/chaos/speedColours";
import type { Tone } from "@/scenes/chaos/speedColours";
import { plain } from "@/scenes/chaos/speedNumber";
import { arrived, defaultsOf, given, itemOf, widthOf } from "@/scenes/chaos/speedShapes";
import type { Shape, Size, Values } from "@/scenes/chaos/speedShapes";
import { word } from "@/scenes/chaos/speedText";
import { clamp01, lerp } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { fit } from "@/scenes/stage/place";
import { pixelsOf, sizeOf } from "@/scenes/stage/type";
import type { Ctx } from "@/scenes/stage/types";
import { BALL_AFTER, BALL_BEFORE, BRAKE_STOP, CLIMB_RISE, CLIMB_RUN, FAST_RATE, STEADY_RATE, SPEEDUP_GAIN, BRAKE_DROP, brakeSpeed, brakeWay, hillHeight, speedupSpeed } from "@/systems/derivative";

/**
 * the graphs of the page: one maker, four shared items. a graph is posed by `x` and `y` (the centre of its plot area on the
 * stage) and by the size of that area: `w` and `h` in stage units, which fill a frame (`plotIn` of speedShared.ts gives all four
 * from a frame in percent, with the room its numbers need left outside the plot); `w` and `h` at 0, their default, are the plot's
 * own size times `k`. the window it shows: `tMin`, `tMax` (time), `vMin`, `vMax` (the vertical axis) and the steps of their
 * numbers `tStep`, `vStep`; their defaults are the item's own window (see each item). `noAxes` hides both axes and their
 * numbers, `noTimes` the numbers of the time axis, `noNums` the numbers of the vertical axis. `nameV` and `nameT` (0 by default, hidden) show
 * the name of the vertical axis over its top, starting at the axis, and the name of the time axis under the numbers, ending at the right
 * end of the axis, written from the page's own words; neither is cut by the edge of the field. every other property is an opacity
 * or a share from 0 to 1 unless said, and its default is 0, so nothing of it shows, except `curve`, which is 1. `fn` picks the
 * function a curve, its points and its pair of points belong to; `fn2` the same for a second curve. `x`, `y` and `k` default to
 * the centre of the wide stage and 1
 */
const PLOT: Size = { w: 56, h: 40 };
const MARGIN: Size = { w: 12, h: 8 };
const CURVE_SAMPLES = 40;
const TRAIL_SAMPLES = 20;
const CURVE_WEIGHT = 2;
const LEG_WEIGHT = 2;
const SECANT_WEIGHT = 2;
const SPLIT_WEIGHT = 2;
const TRAIL_WEIGHT = 3;
const TRAIL_SHARE = 0.5;
const GHOST_SHARE = 0.4;
const FILL_SHARE = 0.35;
const POINT_PX = 4;
const TICK_PX = 6;
const TICK_LEAST = 0.8;
const NUMBER_PX = 22;
const NUMBER_LEAST = 3;
const SIDE_PX = 10;
const SIDE_LEAST = 1.6;
const TAG_PX = 18;
const TAG_LEAST = 2;
const HEAD_PX = 5;
const HEAD_LEAST = 0.8;
const RING_PX = 8;
const RING_LEAST = 1.2;
const PITCH_SLACK = 1.1;
const FAR = 1e-6;
const MOST_TICKS = 60;
const MOST_BARS = 40;
const BAR_PIECE = 1;

type Window = { tMin: number; tMax: number; vMin: number; vMax: number; tStep: number; vStep: number };
type Fn = (t: number) => number;

type Spec = {
  fns: Fn[];
  slopes: Fn[];
  moments: (fn: number) => number[];
  tone: Tone;
  second: Tone;
  secant: Tone;
  window: Window;
  last: number;
  names: Names;
};

// the gap in pixels between an axis name and what it stands next to, and the clear room of a name from the edge of the field
const NAME_GAP_PX = 4;
const NAME_GAP_LEAST = 0.6;
const NAME_EDGE_PX = 2;
const NAME_SEEN = 0.01;
// the ids of the page's words for the axis names of the graphs of time
const TIME_NAME = "axis.time";

type Names = { vertical: string; horizontal: string; verticalTone: Tone; horizontalTone: Tone };

/**
 * the two axis names of a graph, as shapes: the name of the vertical axis over the top of that axis, starting at the axis, and the name of
 * the horizontal axis under its numbers, ending at the right end of the axis. neither is cut by the edge of the field: a name that would
 * pass it moves along its line until it does not. `top` is the top of the vertical axis, `right` the right end of the horizontal axis and
 * `bottom` the height of the lowest number row's line; `up` and `across` are the opacities of the two names
 */
function axisNames(ctx: Ctx, shapes: Shape[], names: Names, at: { top: Point; right: Point; bottom: number }, up: number, across: number): void {
  if (up < NAME_SEEN && across < NAME_SEEN) return;
  const { st } = ctx;
  const [gap, edge] = [fit(st, NAME_GAP_LEAST, NAME_GAP_PX), fit(st, 0, NAME_EDGE_PX)];
  const [vertical, horizontal] = [word(names.vertical), word(names.horizontal)];
  const [vw, hw] = [widthOf(ctx, vertical, "label"), widthOf(ctx, horizontal, "label")];
  const [left, right] = [st.x0 + edge, st.x0 + st.w - edge];
  const high = pixelsOf(st, "label") / st.unit;
  const numbers = fit(st, NUMBER_LEAST, NUMBER_PX) + sizeOf(st, "number") / 2;
  shapes.push({ kind: "text", s: vertical, at: [Math.max(left, Math.min(at.top[0], right - vw)), at.top[1] + gap + high / 2], align: "left", tone: names.verticalTone, role: "label", a: up });
  shapes.push({ kind: "text", s: horizontal, at: [Math.max(left + hw, Math.min(at.right[0], right)), at.bottom - numbers - gap - high / 2], align: "right", tone: names.horizontalTone, role: "label", a: across });
}

/** the plot area of a pose in stage units: the `w` and `h` it gives, or the plot's own size times `k` */
const plotOf = (p: Values): Size => ({ w: p.w || PLOT.w * p.k, h: p.h || PLOT.h * p.k });

/** the way of the speeding-up car: 3 more in speed each second from rest, so 1.5 t t */
export const speedupWay = (t: number): number => (SPEEDUP_GAIN / 2) * t * t;

const pick = (spec: Spec, v: number): number => Math.max(0, Math.min(spec.fns.length - 1, Math.round(v)));

const windowOf = (spec: Spec, p: Values): Window => {
  const set = p.vMax !== 0 || p.vMin !== 0;
  return { tMin: p.tMin, tMax: p.tMax || spec.window.tMax, vMin: set ? p.vMin : spec.window.vMin, vMax: set ? p.vMax : spec.window.vMax, tStep: p.tStep || spec.window.tStep, vStep: p.vStep || spec.window.vStep };
};

const ticksOf = (min: number, max: number, step: number): number[] => {
  if (step <= 0) return [];
  const first = Math.ceil(min / step - FAR);
  const out: number[] = [];
  for (let i = first; i * step <= max + FAR && out.length < MOST_TICKS; i += 1) out.push(Number((i * step).toFixed(6)));
  return out;
};

/** the straight line through (t, v) with this slope, between two moments, kept inside the vertical range of the window */
function clipped(w: Window, t: number, v: number, slope: number, t0: number, t1: number): [number, number] {
  let [a, b] = [t0, t1];
  if (Math.abs(slope) > FAR) {
    const [ta, tb] = [t + (w.vMin - v) / slope, t + (w.vMax - v) / slope];
    a = Math.max(a, Math.min(ta, tb));
    b = Math.min(b, Math.max(ta, tb));
  }
  return b < a ? [a, a] : [a, b];
}

const maker = (spec: Spec) => {
  const props = [
    "x", "y", "k", "w", "h", "tMin", "tMax", "vMin", "vMax", "tStep", "vStep", "noAxes", "noTimes", "noNums", "nameV", "nameT",
    "fn", "curve", "fn2", "curve2", "dots", "dots2", "tags",
    "from", "to", "pair", "secant", "ext", "tri", "mark", "trail", "trailAt",
    "from2", "to2", "pair2", "secant2", "ext2", "tri2",
    "ghost", "ghostFrom", "ghostTo", "box", "boxFrom", "boxTo", "split", "splitAt",
    "stairs", "level", "levelAt", "piece", "over", "under",
  ] as const;
  const own = { ...spec.window, piece: BAR_PIECE, curve: 1 };
  const defaults = defaultsOf(props, own);

  /** where the value v at the moment t stands on the stage, for the full values of a pose, which the item's own drawing has */
  const pointOf = (p: Values, t: number, v: number): Point => {
    const w = windowOf(spec, p);
    const area = plotOf(p);
    return [p.x + ((t - w.tMin) / (w.tMax - w.tMin) - 0.5) * area.w, p.y + ((v - w.vMin) / (w.vMax - w.vMin) - 0.5) * area.h];
  };

  /** the same for a tie, a label or a link: the pose values of the graph are given, and a property left out takes its default */
  const point = (pose: Partial<Values>, t: number, v: number): Point => pointOf(given(defaults, pose), t, v);

  /** the right end of the time axis and the top of the vertical axis, for the labels of the axes */
  const ends = (pose: Partial<Values>): { time: Point; value: Point } => {
    const p = given(defaults, pose);
    const w = windowOf(spec, p);
    return { time: pointOf(p, w.tMax, Math.max(w.vMin, Math.min(0, w.vMax))), value: pointOf(p, w.tMin, w.vMax) };
  };

  const item = itemOf(props, (ctx, p) => {
    const { st } = ctx;
    const w = windowOf(spec, p);
    const at = (t: number, v: number) => pointOf(p, t, v);
    const f1 = pick(spec, p.fn);
    const f2 = pick(spec, p.fn2);
    const axisV = Math.max(w.vMin, Math.min(0, w.vMax));
    const tick = fit(st, TICK_LEAST, TICK_PX);
    const num = fit(st, NUMBER_LEAST, NUMBER_PX);
    const bottom = at(w.tMin, w.vMin)[1];
    const left = at(w.tMin, w.vMin)[0];
    const shapes: Shape[] = [];

    const axes = 1 - clamp01(p.noAxes);
    shapes.push({ kind: "line", pts: [at(w.tMin, axisV), at(w.tMax, axisV)], tone: QUIET, a: axes });
    shapes.push({ kind: "line", pts: [at(w.tMin, w.vMin), at(w.tMin, w.vMax)], tone: QUIET, a: axes });
    for (const t of ticksOf(w.tMin, w.tMax, w.tStep)) {
      const [x, y] = at(t, axisV);
      shapes.push({ kind: "line", pts: [[x, y], [x, y - tick]], tone: QUIET, a: axes });
      shapes.push({ kind: "text", s: plain(t), at: [x, bottom - num], tone: TIME, a: axes * (1 - clamp01(p.noTimes)) });
    }
    let above = Infinity;
    for (const v of ticksOf(w.vMin, w.vMax, w.vStep).reverse()) {
      const [x, y] = at(w.tMin, v);
      shapes.push({ kind: "line", pts: [[x, y], [x - tick, y]], tone: QUIET, a: axes });
      if (above - y < sizeOf(st, "number") * PITCH_SLACK) continue;
      above = y;
      shapes.push({ kind: "text", s: plain(v), at: [left - fit(st, SIDE_LEAST, SIDE_PX), y], align: "right", tone: spec.tone, a: axes * (1 - clamp01(p.noNums)) });
    }
    axisNames(ctx, shapes, spec.names, { top: at(w.tMin, w.vMax), right: at(w.tMax, axisV), bottom }, p.nameV, p.nameT);

    const along = (f: Fn, t0: number, t1: number, n: number): Point[] => Array.from({ length: n + 1 }, (_, i): Point => at(t0 + ((t1 - t0) * i) / n, f(t0 + ((t1 - t0) * i) / n)));
    const span = (): [number, number] => [Math.max(w.tMin, 0), Math.min(w.tMax, spec.last)];
    const curveOf = (f: number, share: number, tone: Tone) => {
      const [t0, t1] = span();
      shapes.push({ kind: "line", pts: along(spec.fns[f], t0, t0 + share * (t1 - t0), CURVE_SAMPLES), tone, weight: CURVE_WEIGHT, a: share > 0 ? 1 : 0 });
    };
    curveOf(f1, p.curve, spec.tone);
    curveOf(f2, p.curve2, spec.second);

    const dotsOf = (f: number, count: number, tone: Tone) =>
      spec.moments(f).forEach((m, i) => {
        const [x, y] = at(m, spec.fns[f](m));
        shapes.push({ kind: "dot", at: [x, y], r: POINT_PX, tone, a: arrived(count, i) });
        shapes.push({ kind: "text", s: plain(spec.fns[f](m)), at: [x, y + fit(st, TAG_LEAST, TAG_PX)], tone, a: arrived(count, i) * p.tags });
      });
    dotsOf(f1, p.dots, spec.tone);
    dotsOf(f2, p.dots2, spec.second);

    const slopeOf = (f: number, a: number, b: number) => (Math.abs(b - a) < FAR ? spec.slopes[f](a) : (spec.fns[f](b) - spec.fns[f](a)) / (b - a));
    const pairOf = (f: number, a: number, b: number, dots: number, line: number, ext: number, tri: number) => {
      const [fa, fb] = [spec.fns[f](a), spec.fns[f](b)];
      const s = slopeOf(f, a, b);
      const [t0, t1] = clipped(w, a, fa, s, lerp(Math.min(a, b), w.tMin, ext), lerp(Math.max(a, b), w.tMax, ext));
      shapes.push({ kind: "line", pts: [at(t0, fa + s * (t0 - a)), at(t1, fa + s * (t1 - a))], tone: spec.secant, weight: SECANT_WEIGHT, a: line });
      shapes.push({ kind: "dot", at: at(a, fa), r: POINT_PX, tone: spec.tone, a: dots });
      shapes.push({ kind: "dot", at: at(b, fb), r: POINT_PX, tone: spec.tone, a: dots });
      shapes.push({ kind: "line", pts: [at(a, fa), at(b, fa)], tone: TIME, weight: LEG_WEIGHT, a: tri });
      shapes.push({ kind: "line", pts: [at(b, fa), at(b, fb)], tone: spec.tone, weight: LEG_WEIGHT, a: tri });
      const [bx, by] = at(b, fb);
      const head = fit(st, HEAD_LEAST, HEAD_PX);
      shapes.push({ kind: "line", pts: [[bx - head, by + 2 * head], [bx, by], [bx + head, by + 2 * head]], tone: spec.tone, weight: LEG_WEIGHT, a: fb < fa ? tri : 0 });
    };
    pairOf(f1, p.from, p.to, p.pair, p.secant, p.ext, p.tri);
    pairOf(f2, p.from2, p.to2, p.pair2, p.secant2, p.ext2, p.tri2);
    shapes.push({ kind: "ring", at: at(p.to, spec.fns[f1](p.to)), r: fit(st, RING_LEAST, RING_PX), tone: PLAIN, a: p.mark });
    shapes.push({ kind: "line", pts: along(spec.fns[f1], p.trailAt, p.to, TRAIL_SAMPLES), tone: spec.tone, weight: TRAIL_WEIGHT, a: p.trail * TRAIL_SHARE });

    const [ga, gb] = [p.ghostFrom, p.ghostTo];
    const sg = slopeOf(f1, ga, gb);
    const [g0, g1] = clipped(w, ga, spec.fns[f1](ga), sg, w.tMin, w.tMax);
    shapes.push({ kind: "line", pts: [at(g0, spec.fns[f1](ga) + sg * (g0 - ga)), at(g1, spec.fns[f1](ga) + sg * (g1 - ga))], tone: spec.secant, weight: SECANT_WEIGHT, a: p.ghost * GHOST_SHARE });

    const [b0, b1] = [p.boxFrom, p.boxTo];
    const [v0, v1] = [spec.fns[f1](b0), spec.fns[f1](b1)];
    shapes.push({ kind: "line", pts: [at(b0, v0), at(b1, v0), at(b1, v1), at(b0, v1), at(b0, v0)], tone: PLAIN, a: p.box });

    const [s0, s1] = span();
    const cut = Math.max(s0, Math.min(s1, p.splitAt));
    shapes.push({ kind: "line", pts: along(spec.fns[f1], s0, cut, CURVE_SAMPLES), tone: BEFORE, weight: SPLIT_WEIGHT, a: p.split });
    shapes.push({ kind: "line", pts: along(spec.fns[f1], cut, s1, CURVE_SAMPLES), tone: AFTER, weight: SPLIT_WEIGHT, a: p.split });

    for (let i = 0; i < BRAKE_STOP; i += 1) {
      const [a, b] = [spec.fns[f1](i), spec.fns[f1](i + 1)];
      shapes.push({ kind: "line", pts: [at(i, a), at(i + 1, a)], tone: TIME, weight: LEG_WEIGHT, a: arrived(p.stairs, i) });
      shapes.push({ kind: "line", pts: [at(i + 1, a), at(i + 1, b)], tone: spec.tone, weight: LEG_WEIGHT, a: arrived(p.stairs, i) });
    }

    shapes.push({ kind: "line", pts: [at(w.tMin, p.levelAt), at(w.tMax, p.levelAt)], tone: spec.tone, dash: true, a: p.level });

    const piece = p.piece || BAR_PIECE;
    const count = Math.min(MOST_BARS, Math.round(BRAKE_STOP / piece));
    for (let i = 0; i < count; i += 1) {
      const [t0, t1] = [i * piece, (i + 1) * piece];
      const [hi, lo] = [spec.fns[f1](t0), spec.fns[f1](t1)];
      shapes.push({ kind: "fill", from: at(t0, 0), to: at(t1, lo), tone: AFTER, a: p.under * FILL_SHARE });
      shapes.push({ kind: "line", pts: [at(t0, 0), at(t0, hi), at(t1, hi), at(t1, 0)], tone: BEFORE, weight: LEG_WEIGHT, a: p.over });
      const tagged = piece >= BAR_PIECE ? p.tags : 0;
      shapes.push({ kind: "text", s: plain(hi), at: [at((t0 + t1) / 2, hi)[0], at(t0, hi)[1] + fit(st, TAG_LEAST, TAG_PX)], tone: BEFORE, a: p.over * tagged });
      shapes.push({ kind: "text", s: plain(lo), at: [at((t0 + t1) / 2, lo)[0], at(t0, lo)[1] - fit(st, TAG_LEAST, TAG_PX)], tone: AFTER, a: p.under * tagged });
    }
    return shapes;
  }, own);

  return { item, point, ends, size: { w: PLOT.w + MARGIN.w, h: PLOT.h + MARGIN.h } as Size };
};

const rate = (v: number): Fn => () => v;

/**
 * the graph of the way: `fn` 0 is the way of the braking car (moments 0 to 4, its points at 0, 1, 2, 3, 4), 1 and 2 the lines of
 * the steady and the fast car (points at 1, 2, 3), 3 the way of the speeding-up car (1.5 t t, its points at 0 to 4; its way is
 * 24 at 4, so a pose that shows it gives `vMax`). the window starts at 0 to 4 in time and 0 to 40 in way, a number every
 * 1 and every 10. `stairs` counts the pieces of the ladder under the curve that a second adds. a pair of points
 * joined by a line is `from` and `to` (a moment each), `secant` the line, `ext` 0 to 1 how far it runs past the points to the
 * edges of the window, `tri` the steps right and up between them. `mark` rings the point at `to`. `trail` thickens the curve
 * from `trailAt` to `to`. `ghost` is a pale line through `ghostFrom` and `ghostTo`. `box` frames the part of the curve from
 * `boxFrom` to `boxTo`. `split` colours the curve before the moment `splitAt` in the colour of the row before and after it in
 * the colour of the row after. `curve2` draws the curve of `fn2` as well, in the plain colour, with its own pair `from2`, `to2`,
 * `pair2`, `secant2`, `ext2`, `tri2` and points `dots2`. `dots` counts the points shown; `tags` writes the value at each
 */
export const PATH_GRAPH = maker({
  fns: [brakeWay, (t) => STEADY_RATE * t, (t) => FAST_RATE * t, speedupWay],
  slopes: [brakeSpeed, rate(STEADY_RATE), rate(FAST_RATE), speedupSpeed],
  moments: (f) => (f === 0 || f === 3 ? [0, 1, 2, 3, 4] : [1, 2, 3]),
  tone: PATH,
  second: PLAIN,
  secant: SPEED,
  window: { tMin: 0, tMax: BRAKE_STOP, vMin: 0, vMax: 40, tStep: 1, vStep: 10 },
  last: BRAKE_STOP,
  names: { vertical: "axis.path", horizontal: TIME_NAME, verticalTone: PATH, horizontalTone: TIME },
});

/** the zoom: the same graph as the path graph, in the window the pose gives, which it is meant to show a small part of */
export const ZOOM_GRAPH = maker({
  fns: [brakeWay],
  slopes: [brakeSpeed],
  moments: () => [],
  tone: PATH,
  second: PLAIN,
  secant: SPEED,
  window: { tMin: 0, tMax: BRAKE_STOP, vMin: 0, vMax: 40, tStep: 1, vStep: 10 },
  last: BRAKE_STOP,
  names: { vertical: "axis.path", horizontal: TIME_NAME, verticalTone: PATH, horizontalTone: TIME },
});

/**
 * the graph of the speed: `fn` 0 is the braking car (20 falling by 5 a second to 0), 1 the speeding-up car (3 more each
 * second). the window starts at 0 to 4 in time and 0 to 20 in speed, a number every 1 and every 5. it has what the path graph has,
 * and bars: `over` outlines bars of the speed at the start of each piece of time, `under` fills bars of the speed at its end, `piece` is
 * the length of a piece (1 by default), `tags` writes the heights on bars of 1; `level` is a dashed line across at the speed `levelAt`
 */
export const SPEED_GRAPH = maker({
  fns: [brakeSpeed, speedupSpeed],
  slopes: [rate(-BRAKE_DROP), rate(SPEEDUP_GAIN)],
  moments: () => [0, 1, 2, 3, 4],
  tone: SPEED,
  second: PLAIN,
  secant: ACCEL,
  window: { tMin: 0, tMax: BRAKE_STOP, vMin: 0, vMax: 20, tStep: 1, vStep: 5 },
  last: BRAKE_STOP,
  names: { vertical: "axis.speed", horizontal: TIME_NAME, verticalTone: SPEED, horizontalTone: TIME },
});

/** the graph of the acceleration: `fn` 0 is the braking car (a level line at -5), 1 the speeding-up car (at 3); the window starts at 0 to 4 in time and -7.5 to 2.5, a number every 5 */
export const ACCEL_GRAPH = maker({
  fns: [rate(-BRAKE_DROP), rate(SPEEDUP_GAIN)],
  slopes: [rate(0), rate(0)],
  moments: () => [],
  tone: ACCEL,
  second: PLAIN,
  secant: ACCEL,
  window: { tMin: 0, tMax: BRAKE_STOP, vMin: -BRAKE_DROP - BRAKE_DROP / 2, vMax: BRAKE_DROP / 2, tStep: 1, vStep: BRAKE_DROP },
  last: BRAKE_STOP,
  names: { vertical: "axis.accel", horizontal: TIME_NAME, verticalTone: ACCEL, horizontalTone: TIME },
});

// the section graph: one item for a curve drawn from the origin of its axes, whose window runs from 0 to `xMax` and from 0 to `yMax`
const SECTION_LEAST_POINT = 7;
const SECTION_LANE_PX = 36;
const SECTION_LANE_LEAST = 3;
const SECTION_REACH = 0.5;
const SECTION_TANGENT = 0.35;
const SECTION_SAMPLES = 40;
const BALL_HIT = 1;
const HILL_TOP = 200;
const HILL_Y = 20;
const SLOPE_PLOT: Size = { w: 96, h: 30 };
const HILL_PLOT: Size = { w: 70, h: 56 };
const BALL_PLOT: Size = { w: 84, h: 50 };

type Section = { plot: Size; xMax: number; yMax: number; xStep: number; yStep: number; of: Fn; rise: readonly [Tone, Tone]; side: 1 | -1; across: string };

const ballHeight = (t: number): number => (t <= BALL_HIT ? BALL_AFTER + BALL_BEFORE * t : BALL_AFTER * (t - BALL_HIT));

const SECTIONS: Section[] = [
  { plot: SLOPE_PLOT, xMax: CLIMB_RUN, yMax: CLIMB_RISE, xStep: 20, yStep: 5, of: (x) => (CLIMB_RISE / CLIMB_RUN) * x, rise: [PATH, PATH], side: 1, across: "axis.dist" },
  { plot: HILL_PLOT, xMax: HILL_TOP, yMax: HILL_Y, xStep: 50, yStep: 5, of: hillHeight, rise: [PATH, PATH], side: 1, across: "axis.dist" },
  { plot: BALL_PLOT, xMax: 2, yMax: BALL_AFTER, xStep: 1, yStep: 1, of: ballHeight, rise: [BEFORE, AFTER], side: -1, across: TIME_NAME },
];

/** the size of the box of each section kind at scale 1, as `fn` 0 (the even slope), 1 (the hill) and 2 (the ball) */
export const SECTION_SIZES: Size[] = [
  { w: SLOPE_PLOT.w + MARGIN.w + 2, h: SLOPE_PLOT.h + MARGIN.h + 4 },
  { w: HILL_PLOT.w + MARGIN.w + 2, h: HILL_PLOT.h + MARGIN.h + 4 },
  { w: BALL_PLOT.w + MARGIN.w + 16, h: BALL_PLOT.h + MARGIN.h + 4 },
];

const kindOf = (p: Values): Section => SECTIONS[Math.max(0, Math.min(SECTIONS.length - 1, Math.round(p.fn)))];
const windowOfSection = (s: Section, p: Values) => ({ xMax: p.xMax || s.xMax, yMax: p.yMax || s.yMax, xStep: p.xStep || s.xStep, yStep: p.yStep || s.yStep });
const areaOfSection = (s: Section, p: Values): Size => ({ w: p.w || s.plot.w * p.k, h: p.h || s.plot.h * p.k });

const SECTION_PROPS = [
  "x", "y", "k", "w", "h", "fn", "xMax", "yMax", "xStep", "yStep", "noAxes", "noTimes", "noNums", "nameV", "nameT",
  "curve", "split", "splitAt", "mark", "markAt", "runs", "fwd", "back", "reach", "tan",
  "tri", "triFrom", "triTo", "tags", "rate", "tri2", "tri2From", "tri2To", "tags2", "rate2", "follow", "run",
] as const;
const SECTION_DEFAULTS = defaultsOf(SECTION_PROPS, { curve: 1 });

/** where the value y at the place x stands on a section graph, given the values of its pose (a property left out takes its default), for a tie, a label or a link */
export const sectionPoint = (pose: Partial<Values>, x: number, y: number): Point => pointOfSection(given(SECTION_DEFAULTS, pose), x, y);

/** the same for the full values of a pose, which the item's own drawing has */
function pointOfSection(p: Values, x: number, y: number): Point {
  const [s, win] = [kindOf(p), windowOfSection(kindOf(p), p)];
  const area = areaOfSection(s, p);
  return [p.x + (x / win.xMax - 0.5) * area.w, p.y + (y / win.yMax - 0.5) * area.h];
}

/** the right end of the first axis and the top of the second, for the labels of the axes */
export const sectionEnds = (pose: Partial<Values>): { first: Point; second: Point } => {
  const p = given(SECTION_DEFAULTS, pose);
  const win = windowOfSection(kindOf(p), p);
  return { first: pointOfSection(p, win.xMax, 0), second: pointOfSection(p, 0, win.yMax) };
};

/**
 * a graph of a curve from the origin of its axes, in one of three kinds (`fn` 0 the even slope of a road, 100 along and 10 up;
 * 1 the hill, 200 along and 20 up; 2 the ball, 2 seconds and 3 up), posed like the graphs above: `x`, `y`, `w`, `h` (or `k`)
 * and the window `xMax`, `yMax`, `xStep`, `yStep` (0 by default, the kind's own); `noAxes`, `noTimes` (the numbers of the first
 * axis) and `noNums` (those of the second) hide the axes and their numbers. `curve` is the share of the curve drawn from the
 * left (1 by default); `split` colours it before `splitAt` in the colour of the row before and after in the colour of the row after;
 * `mark` rings a big point at `markAt`; `runs` shows two points at the gaps `fwd` after and `back` before `markAt`, each with
 * the curve behind it as far as `reach` (0 for half the window); `tan` is the share of the tangent at `markAt`. `tri` (and
 * `tri2`) draws a triangle from `triFrom` to `triTo` (`triTo` 0 for the whole window): the step along first, then the
 * rise, with `tags` (and `tags2`) writing its two numbers and `rate` (and `rate2`) the slope beside the line; `follow` shows a
 * moving point at `run` with its trail, and a lane beside the plot. every property has a declared default: `x`, `y` the centre of
 * the wide stage, `k` 1, `curve` 1, every other 0, which means none (`w` and `h` 0 are the plot's own size times `k`)
 */
export const section = itemOf(
  SECTION_PROPS,
  (ctx, p) => {
    const { st } = ctx;
    const kind = kindOf(p);
    const win = windowOfSection(kind, p);
    const f = kind.of;
    const at = (x: number, y: number) => pointOfSection(p, x, y);
    const tick = fit(st, TICK_LEAST, TICK_PX);
    const below = fit(st, NUMBER_LEAST, NUMBER_PX);
    const beside = fit(st, SIDE_LEAST, SIDE_PX);
    const tag = fit(st, TAG_LEAST, TAG_PX);
    const origin = at(0, 0);
    const axes = 1 - clamp01(p.noAxes);
    const shapes: Shape[] = [
      { kind: "line", pts: [origin, at(win.xMax, 0)], tone: QUIET, a: axes },
      { kind: "line", pts: [origin, at(0, win.yMax)], tone: QUIET, a: axes },
    ];
    for (const x of ticksOf(0, win.xMax, win.xStep)) {
      const [tx, ty] = at(x, 0);
      shapes.push({ kind: "line", pts: [[tx, ty], [tx, ty - tick]], tone: QUIET, a: axes });
      shapes.push({ kind: "text", s: plain(x), at: [tx, origin[1] - below], tone: TIME, a: axes * (1 - clamp01(p.noTimes)) });
    }
    for (const y of ticksOf(0, win.yMax, win.yStep)) {
      const [tx, ty] = at(0, y);
      shapes.push({ kind: "line", pts: [[tx, ty], [tx - tick, ty]], tone: QUIET, a: axes });
      shapes.push({ kind: "text", s: plain(y), at: [origin[0] - beside, ty], align: "right", tone: PLAIN, a: axes * (1 - clamp01(p.noNums)) });
    }
    axisNames(ctx, shapes, { vertical: "axis.height", horizontal: kind.across, verticalTone: PLAIN, horizontalTone: TIME }, { top: at(0, win.yMax), right: at(win.xMax, 0), bottom: origin[1] }, p.nameV, p.nameT);

    const along = (x0: number, x1: number): Point[] => Array.from({ length: SECTION_SAMPLES + 1 }, (_, i): Point => at(x0 + ((x1 - x0) * i) / SECTION_SAMPLES, f(x0 + ((x1 - x0) * i) / SECTION_SAMPLES)));
    const cut = win.xMax * p.curve;
    shapes.push({ kind: "line", pts: along(0, cut), tone: PLAIN, weight: p.split > 0 ? LEG_WEIGHT : SPLIT_WEIGHT, a: cut > 0 ? 1 : 0 });
    shapes.push({ kind: "line", pts: along(0, Math.min(p.splitAt, cut)), tone: BEFORE, weight: SPLIT_WEIGHT, a: p.split * (cut > 0 ? 1 : 0) });
    shapes.push({ kind: "line", pts: along(p.splitAt, Math.max(p.splitAt, cut)), tone: AFTER, weight: SPLIT_WEIGHT, a: p.split * (cut > p.splitAt ? 1 : 0) });

    const reach = p.reach || win.xMax * SECTION_REACH;
    shapes.push({ kind: "line", pts: along(p.markAt + p.fwd, p.markAt + reach), tone: AFTER, weight: TRAIL_WEIGHT, a: p.runs * TRAIL_SHARE });
    shapes.push({ kind: "line", pts: along(p.markAt - reach, p.markAt - p.back), tone: BEFORE, weight: TRAIL_WEIGHT, a: p.runs * TRAIL_SHARE });
    shapes.push({ kind: "dot", at: at(p.markAt + p.fwd, f(p.markAt + p.fwd)), r: POINT_PX, tone: AFTER, a: p.runs });
    shapes.push({ kind: "dot", at: at(p.markAt - p.back, f(p.markAt - p.back)), r: POINT_PX, tone: BEFORE, a: p.runs });
    shapes.push({ kind: "dot", at: at(p.markAt, f(p.markAt)), r: SECTION_LEAST_POINT, tone: PLAIN, a: p.mark });

    const gap = win.xMax / (SECTION_SAMPLES * SECTION_SAMPLES);
    const slope = (f(p.markAt + gap) - f(p.markAt - gap)) / (2 * gap);
    const reachTan = win.xMax * SECTION_TANGENT;
    const [x0, x1] = clipped({ tMin: 0, tMax: win.xMax, vMin: 0, vMax: win.yMax, tStep: 1, vStep: 1 }, p.markAt, f(p.markAt), slope, p.markAt - reachTan, p.markAt + p.tan * reachTan);
    shapes.push({ kind: "line", pts: [at(x0, f(p.markAt) + slope * (x0 - p.markAt)), at(x1, f(p.markAt) + slope * (x1 - p.markAt))], tone: SPEED, weight: SPLIT_WEIGHT, a: p.tan > 0 ? 1 : 0 });

    const legs = (a: number, b: number, share: number, tags: number, rate: number, tone: Tone) => {
      const [run, rise] = [clamp01(share * 2), clamp01(share * 2 - 1)];
      const [fa, fb] = [f(a), f(b)];
      const lean = fb < fa ? -1 : 1;
      shapes.push({ kind: "line", pts: [at(a, fa), at(a + (b - a) * run, fa)], tone: TIME, weight: LEG_WEIGHT, a: run > 0 ? 1 : 0 });
      shapes.push({ kind: "line", pts: [at(b, fa), at(b, fa + (fb - fa) * rise)], tone, weight: LEG_WEIGHT, a: rise > 0 ? 1 : 0 });
      shapes.push({ kind: "text", s: plain(Math.abs(b - a)), at: [at((a + b) / 2, fa)[0], at(a, fa)[1] + tag], tone: TIME, a: tags });
      shapes.push({ kind: "text", s: plain(Math.abs(fb - fa)), at: [at(b, fa)[0] + kind.side * beside, at(b, (fa + fb) / 2)[1]], align: kind.side > 0 ? "left" : "right", tone, a: tags });
      shapes.push({ kind: "text", s: plain((fb - fa) / (b - a)), at: [at((a + b) / 2, 0)[0] + lean * (beside + tag), at(0, (fa + fb) / 2)[1] - tag], tone, a: rate });
    };
    legs(p.triFrom, p.triTo || win.xMax, p.tri, p.tags, p.rate, kind.rise[0]);
    legs(p.tri2From, p.tri2To || win.xMax, p.tri2, p.tags2, p.rate2, kind.rise[1]);

    const now = at(p.run, f(p.run));
    const column = at(win.xMax, 0)[0] + fit(st, SECTION_LANE_LEAST, SECTION_LANE_PX);
    shapes.push({ kind: "line", pts: [[column, origin[1]], [column, at(0, win.yMax)[1]]], tone: QUIET, a: p.follow });
    shapes.push({ kind: "line", pts: along(0, p.run), tone: PLAIN, weight: TRAIL_WEIGHT, a: p.follow * TRAIL_SHARE });
    shapes.push({ kind: "line", pts: [[column, now[1]], now], tone: QUIET, dash: true, a: p.follow });
    shapes.push({ kind: "dot", at: now, r: POINT_PX, tone: PLAIN, a: p.follow });
    shapes.push({ kind: "dot", at: [column, now[1]], r: SECTION_LEAST_POINT, tone: PLAIN, a: p.follow });
    return shapes;
  },
  { curve: 1 },
);
