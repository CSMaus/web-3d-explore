import { INK, SKY, TWO } from "@/lib/draw";
import { MORPH, plain, stairsOf } from "@/scenes/chaos/speedItems";
import {
  ACC_B,
  AXES,
  BACK_B,
  BALL_B,
  CURVES,
  HILL_B,
  HILL_SPAN,
  ROAD_B,
  SPD_B,
  WAY_B,
  ballHeight,
  calcLines,
  mapper,
  onCurve,
  propsOf,
  quantities,
  speedupWay,
  titles,
  wideChart,
} from "@/scenes/chaos/speedParts";
import type { StepFn } from "@/scenes/chaos/speedStepsA";
import { arrowOf } from "@/scenes/stage/arrow";
import {
  ACCEL_PIECES,
  BALL_AFTER,
  BALL_BEFORE,
  BRAKE_DROP,
  BRAKE_START,
  BRAKE_STOP,
  CALC,
  CLIMB_RISE,
  CLIMB_RUN,
  GAPS_METRES,
  PIECES,
  SPEEDUP_GAIN,
  added,
  brakeSpeed,
  brakeWay,
  climbSlope,
  hillBack,
  hillForward,
  hillHeight,
  speedupSpeed,
  sumEnd,
  sumStart,
} from "@/systems/derivative";

/** steps twenty-one to twenty-eight: the speed that changes, the three graphs, the slope, the hill, the corner, the way back and the sums */

const HILL_AT = 100;
const SHRINK_AT = [0.8, 2.3, 3.8];
const SHRINK_OVER = 1;
const MOMENT_ON_LINE = 2.5;
// the graph of the speed change: its top on a phone, and the places of its titles beside the table
const ACCEL_TOP_NARROW = 76;
const ACCEL_TITLE_UP = 4;
const ACCEL_TIME_DOWN = 8;
// the titles of the three graphs stand this far over their graphs on the wide stage
const THREE_TITLE_UP = 3.2;
const THREE_TIME_DOWN_NARROW = 15;

export const accel: StepFn = (s) => {
  const n = s.narrow;
  const base = s.lay.chartT;
  // on a phone the graph is lower than the box, so the words of the axis stand clear of the first point; beside the
  // table the title stands at the right end, clear of it
  const c = n ? { ...base, y1: ACCEL_TOP_NARROW } : base;
  const m = mapper(c, SPD_B);
  s.use("axSpd", AXES.spdB, propsOf(c));
  if (n) titles(s, base, "speed", "time");
  else {
    s.label("speed", c.x1, c.y1 + ACCEL_TITLE_UP, { align: "right" });
    s.label("time", c.x1, c.y0 - ACCEL_TIME_DOWN, { align: "right" });
  }
  s.use("cvSpd", CURVES.spd, { ...propsOf(c), upTo: SPD_B.xMax, mix: 0 });
  const [p, q] = [m(0, brakeSpeed(0)), m(1, brakeSpeed(1))];
  s.dot(p[0], p[1], { tone: "ink", at: 0.5 });
  s.dot(q[0], q[1], { tone: "two", at: 1 });
  const run = s.seg(p[0], p[1], q[0], p[1], { at: 1.5, over: 0.4 });
  const drop = s.seg(q[0], p[1], q[0], q[1], { at: 1.9, over: 0.4 });
  if (n) {
    s.lit((p[0] + q[0]) / 2, p[1] + 5.5, "Δt", { at: 2.3, align: "center" });
    s.lit(q[0] + 3.5, p[1] + 1.6, "Δv", { at: 2.5, align: "left" });
  } else {
    s.tag(run, "Δt", { at: 2.3, sides: ["above", "right above"] });
    s.tag(drop, "Δv", { at: 2.5, sides: ["right", "right above"] });
  }
  const gaps = ACCEL_PIECES.map(plain);
  const change = ACCEL_PIECES.map((g) => plain(brakeSpeed(g) - brakeSpeed(0)));
  const rate = ACCEL_PIECES.map((g) => plain((brakeSpeed(g) - brakeSpeed(0)) / g));
  const times = [2.8, 3.6, 4.4];
  const end = quantities(
    s,
    s.lay.sideT,
    [
      { head: "colgap", rows: [{ cells: () => gaps, tone: "ink", times }] },
      { head: "colchange", rows: [{ cells: () => change, tone: "two", times }] },
      { head: "colrate", rows: [{ cells: () => rate, tone: "two", times }] },
    ],
    { columns: 3, hideHeads: true },
  );
  const lines = [...CALC.accel, `dv/dt = ${plain(-BRAKE_DROP)}`];
  calcLines(s, lines, s.lay.sideT.x0 + 2, end - 3, 6.5, 5, 0.3, n ? { cols: 2, dx: 46 } : undefined);
};

type Fn2 = (t: number) => number;
const lerpFn = (a: Fn2, b: Fn2, k: number): Fn2 => (t) => a(t) + (b(t) - a(t)) * k;

export const three: StepFn = (s) => {
  const n = s.narrow;
  const [top, mid, low] = s.lay.bands(3);
  const axWay = s.own("axWay", AXES.wayB, propsOf(top));
  const axSpd = s.own("axSpd", AXES.spdB, propsOf(mid));
  const axAcc = s.own("axAcc", AXES.accB, propsOf(low));
  const cvWay = s.own("cvThreeWay", CURVES.threeWay, { ...propsOf(top), upTo: BRAKE_STOP, mix: 0 });
  const cvSpd = s.own("cvThreeSpd", CURVES.threeSpd, { ...propsOf(mid), upTo: BRAKE_STOP, mix: 0 });
  const cvAcc = s.own("cvThreeAcc", CURVES.threeAcc, { ...propsOf(low), upTo: BRAKE_STOP, mix: 0 });
  // the titles stand between the graphs, and the line of the moment runs in each graph only, so it never crosses a title;
  // the words of the acceleration are too long for a phone, where its numbers and its line carry them
  const up = n ? undefined : THREE_TITLE_UP;
  titles(s, top, "way", undefined, { up });
  titles(s, mid, "speed", undefined, { up });
  titles(s, low, "acc", "time", { up, down: n ? THREE_TIME_DOWN_NARROW : undefined, hide: true });
  const x0 = mapper(top, WAY_B)(0, 0)[0];
  const toX = mapper(top, WAY_B)(MOMENT_ON_LINE, 0)[0];
  const [line, ...rest] = [top, mid, low].map((b) => s.seg(x0, b.y0, x0, b.y1, { tone: "muted" }));
  for (const each of [line, ...rest]) {
    s.cue(each, "x0", toX, 0.5, 2);
    s.cue(each, "x1", toX, 0.5, 2);
  }
  const mixOf = (read: { value: (item: string, prop: string) => number }, item: string) => Math.max(0, Math.min(1, read.value(item, "mix") / MORPH));
  const way: Fn2 = (t) => brakeWay(t);
  const dots = [
    { ax: axWay, cv: cvWay, spec: WAY_B, fns: [way, speedupWay] as [Fn2, Fn2] },
    { ax: axSpd, cv: cvSpd, spec: SPD_B, fns: [brakeSpeed, speedupSpeed] as [Fn2, Fn2] },
    { ax: axAcc, cv: cvAcc, spec: ACC_B, fns: [() => -BRAKE_DROP, () => SPEEDUP_GAIN] as [Fn2, Fn2] },
  ].map((d) => {
    const dot = s.dot(x0, 0, { tone: "ink", size: 4, solo: true });
    s.link(dot, "x", (read) => read.value(line, "x0"));
    s.link(dot, "y", (read) => onCurve(read, d.ax, d.spec, lerpFn(d.fns[0], d.fns[1], mixOf(read, d.cv)), read.value(line, "x0")));
    return dot;
  });
  const accTag = s.tag(dots[2], plain(-BRAKE_DROP), { tone: "sky", sides: ["right below", "right"] });
  const calc = CALC.three.map((text, k) => s.lit(n ? 4 + k * 24 : 30 + k * 42, n ? low.y0 - 12.5 : low.y0 + 2.5, text, { off: true }));
  s.act("car", (v) => ({
    [cvWay]: { mix: v * MORPH },
    [cvSpd]: { mix: v * MORPH },
    [cvAcc]: { mix: v * MORPH },
    [accTag]: { text: plain(v > 0.5 ? SPEEDUP_GAIN : -BRAKE_DROP) },
    ...Object.fromEntries(calc.map((name) => [name, { alpha: v > 0.5 ? 1 : 0 }])),
  }));
};

export const slope: StepFn = (s) => {
  const n = s.narrow;
  const c = s.lay.chart;
  const m = mapper(c, ROAD_B);
  s.use("axRoad", AXES.roadB, propsOf(c));
  titles(s, c, "height", "dist");
  const road = s.seg(...m(0, 0), ...m(CLIMB_RUN, CLIMB_RISE), { tone: "one", weight: 2, at: 0.5, over: 1.2 });
  const [foot, head] = [m(CLIMB_RUN, 0), m(CLIMB_RUN, CLIMB_RISE)];
  const rise = s.seg(foot[0], foot[1], head[0], head[1], { at: 1.9, over: 0.4 });
  if (n) s.lit(foot[0] - 2, (foot[1] + head[1]) / 2, String(CLIMB_RISE), { at: 2.4, align: "right" });
  else s.tag(rise, String(CLIMB_RISE), { at: 2.4, sides: ["right", "right above"] });
  const side = s.lay.side;
  const [sx, sy] = n ? [72, 27] : [(side.x0 + side.x1) / 2, 52];
  const [sw, sh] = n ? [18, 6] : [13, 6];
  s.frame(sx - sw, sy - sh, sx + sw, sy + sh, { tone: "sky", at: 2.6 });
  s.lit(sx, sy, `${CLIMB_RISE} %`, { align: "center", at: 2.8 });
  s.seg(sx, sy - sh, sx, n ? 13 : 34, { tone: "sky", weight: 2, at: 2.8, over: 0.3 });
  s.tag(road, plain(climbSlope()), { at: 3.4, sides: n ? ["right below", "right above"] : ["left above", "above", "left"] });
  // the words of the slope are long: they stand under the road, at their own place
  s.label("grade", n ? 4 : 30, n ? 6 : 19.5, { at: 3.8 });
  calcLines(s, CALC.slope, n ? 6 : side.x0 + 2, n ? 26 : 24, 8, 4.4, 1);
};

export const hill: StepFn = (s) => {
  const c = s.lay.chartT;
  const m = mapper(c, HILL_B);
  const axes = s.own("axHill", AXES.hillB, propsOf(c));
  titles(s, c, "height", "dist");
  s.own("cvHill", CURVES.hill, { ...propsOf(c), upTo: HILL_SPAN, mix: 0 });
  s.lit(c.x0 + 4, c.y1 - (s.narrow ? 6 : 3), "h(x)");
  const mark = m(HILL_AT, hillHeight(HILL_AT));
  s.dot(mark[0], mark[1], { tone: "ink", size: 6 });
  const runner = (tone: "two" | "sky", side: -1 | 1, delay: number) => {
    const start = m(HILL_AT + side * GAPS_METRES[0], 0)[0];
    const dot = s.dot(start, mark[1], { tone, solo: true });
    GAPS_METRES.slice(1).forEach((g, k) => s.cue(dot, "x", m(HILL_AT + side * g, 0)[0], SHRINK_AT[k + 1] - 0.5 + delay, SHRINK_OVER));
    s.link(dot, "y", (read) => onCurve(read, axes, HILL_B, hillHeight, read.value(dot, "x")));
  };
  runner("two", 1, 0);
  runner("sky", -1, 0.3);
  const gaps = GAPS_METRES.map(plain);
  const end = quantities(
    s,
    s.lay.sideT,
    [
      { head: "colgap", rows: [{ cells: () => gaps, tone: "ink" }] },
      {
        head: "colchange",
        rows: [
          { cells: () => GAPS_METRES.map((g) => plain(added(hillHeight, HILL_AT, g))), tone: "two", times: SHRINK_AT },
          { cells: () => GAPS_METRES.map((g) => plain(hillHeight(HILL_AT) - hillHeight(HILL_AT - g))), tone: "sky", times: SHRINK_AT.map((t) => t + 0.3) },
        ],
      },
      {
        head: "colrate",
        rows: [
          { cells: () => GAPS_METRES.map((g) => plain(hillForward(HILL_AT, g))), tone: "two", times: SHRINK_AT },
          { cells: () => GAPS_METRES.map((g) => plain(hillBack(HILL_AT, g))), tone: "sky", times: SHRINK_AT.map((t) => t + 0.3) },
        ],
      },
    ],
    { columns: 3, hideHeads: true },
  );
  const slopeHere = (hillForward(HILL_AT, GAPS_METRES[2]) + hillBack(HILL_AT, GAPS_METRES[2])) / 2;
  const a = m(HILL_AT - 40, hillHeight(HILL_AT) - slopeHere * 40);
  const b = m(HILL_AT + 40, hillHeight(HILL_AT) + slopeHere * 40);
  s.seg(a[0], a[1], b[0], b[1], { tone: "ink", weight: 2, at: 5, over: 0.8 });
  s.lit(s.lay.sideT.x0 + 2, end - 3, `dh/dx = ${plain(slopeHere)}`, { at: 5.6 });
};

export const corner: StepFn = (s) => {
  const c = wideChart(s.lay);
  const m = mapper(c, BALL_B);
  s.own("axBall", AXES.ballB, propsOf(c));
  titles(s, c, "height", "time");
  s.own("cvBall", CURVES.ball, { ...propsOf(c), upTo: BALL_B.xMax, mix: 0 });
  const hit = m(2, 0);
  const left = s.seg(...m(0.5, ballHeight(0.5)), ...m(1.7, ballHeight(1.7)), { tone: "sky", weight: 3, at: 0.8, over: 0.8 });
  const right = s.seg(...m(2.3, ballHeight(2.3)), ...m(3.5, ballHeight(3.5)), { tone: "two", weight: 3, at: 1.8, over: 0.8 });
  s.tag(left, plain(BALL_BEFORE), { tone: "sky", at: 2.8, sides: ["left above", "above", "left"] });
  s.tag(right, plain(BALL_AFTER), { tone: "two", at: 3.2, sides: s.narrow ? ["right", "right below"] : ["right above", "above", "right"] });
  s.dot(hit[0], hit[1], { tone: "ink", size: 6, at: 3.8 });
  // the word stands inside the angle of the two lines, over the point
  s.label("kink", hit[0] - (s.narrow ? 2 : 0), s.narrow ? 72 : 33, { at: 4.4, align: "center" });
};

const BACK_GUESS = BRAKE_START * BRAKE_STOP;
// the two graphs of the way back on a phone: the speed above, the way under it, with room under for the odometer words
const BACK_NARROW = [
  { x0: 18, y0: 70, x1: 94, y1: 88 },
  { x0: 18, y0: 31, x1: 94, y1: 52.5 },
];
const CROSS_T = 0.4;
const CROSS_V = 12;

export const back: StepFn = (s) => {
  const n = s.narrow;
  const [top, low] = n ? BACK_NARROW : s.lay.bands(2);
  const ml = mapper(low, BACK_B);
  s.own("axSpd", AXES.spdB, propsOf(top));
  s.own("axBack", AXES.backB, propsOf(low));
  s.own("cvSpd", CURVES.spd, { ...propsOf(top), upTo: SPD_B.xMax, mix: 0 });
  titles(s, top, "speed");
  titles(s, low, "way", "time");
  s.seg(...ml(0, 0), ...ml(BRAKE_STOP, BACK_GUESS), { tone: "muted", weight: 2, at: 0.8, over: 1.2 });
  // on a phone the sum stands over the speed graph, in its empty corner: the way graph is too low for it
  const sum = n ? [60, 82] : ml(0.2, BACK_GUESS * 0.9);
  s.lit(sum[0], sum[1], CALC.back[0], { at: 2.2 });
  const mid = BACK_GUESS / 2;
  s.seg(...ml(BRAKE_STOP / 2 - CROSS_T, mid - CROSS_V), ...ml(BRAKE_STOP / 2 + CROSS_T, mid + CROSS_V), { tone: "two", weight: 2, at: 3, over: 0.3 });
  s.seg(...ml(BRAKE_STOP / 2 - CROSS_T, mid + CROSS_V), ...ml(BRAKE_STOP / 2 + CROSS_T, mid - CROSS_V), { tone: "two", weight: 2, at: 3.4, over: 0.3 });
  const curve = s.own("cvBackWay", CURVES.backWay, { ...propsOf(low), upTo: 0, mix: 0 });
  s.cue(curve, "upTo", BRAKE_STOP, 4, 1.5);
  const end = ml(BRAKE_STOP, brakeWay(BRAKE_STOP));
  const dot = s.dot(end[0], end[1], { tone: "ink", size: 5, at: 5.5 });
  s.tag(dot, plain(brakeWay(BRAKE_STOP)), { at: 5.7, sides: ["left above", "above", "left"] });
  // the odometer words are long: they stand under the graph, in the row of its time
  s.label("odo", n ? 4 : low.x0 + 1.5, low.y0 - (n ? 23 : 8), { at: 5.9 });
};

const SUM_FROM = 28;
const SUM_TO = 52;
const SUM_REAL = brakeWay(BRAKE_STOP);
const SUM_STEP = 4;

export const sums: StepFn = (s) => {
  const n = s.narrow;
  const c = s.lay.chartT;
  s.own("axSpd", AXES.spdB, propsOf(c));
  titles(s, c, "speed", "time");
  s.own("cvSpd", CURVES.spd, { ...propsOf(c), upTo: SPD_B.xMax, mix: 0 });
  const levels = PIECES.map((piece, k) => ({
    over: s.own(`stairsOver${k}`, stairsOf(SPD_B, brakeSpeed, piece, false, () => TWO), propsOf(c), k === 0 ? {} : { off: true }),
    under: s.own(`stairsUnder${k}`, stairsOf(SPD_B, brakeSpeed, piece, true, () => SKY), propsOf(c), k === 0 ? {} : { off: true }),
  }));
  const [x0, x1, y] = n ? [8, 92, 28] : [80, 122, 40];
  s.scale(x0, y, x1, y, (SUM_TO - SUM_FROM) / SUM_STEP);
  const at = (v: number) => x0 + ((v - SUM_FROM) / (SUM_TO - SUM_FROM)) * (x1 - x0);
  for (let v = SUM_FROM; v <= SUM_TO; v += SUM_STEP) s.num(at(v), y - (n ? 6.5 : 4), v, { tone: "muted" });
  const mark = s.dot(at(SUM_REAL), y, { tone: "ink", size: 6 });
  s.tag(mark, plain(SUM_REAL), { sides: ["above", "right above", "left above"] });
  const hi = s.dot(at(sumStart(PIECES[0])), y, { tone: "two", size: 4 });
  const lo = s.dot(at(sumEnd(PIECES[0])), y, { tone: "sky", size: 4 });
  const hiTag = s.tag(hi, plain(sumStart(PIECES[0])), { tone: "two", sides: ["above", "right above", "left above"] });
  const loTag = s.tag(lo, plain(sumEnd(PIECES[0])), { tone: "sky", sides: ["above", "left above", "right above"] });
  calcLines(s, CALC.sums, n ? 6 : s.lay.sideT.x0 + 6, n ? 14 : 24, 8, 1, 0.5);
  s.act("halve", (k) => {
    const level = Math.round(k);
    return {
      // the first pieces come in with the step; the act names them only once they are to go
      ...Object.fromEntries(levels.flatMap((l, j) => (j === 0 && level === 0 ? [] : [[l.over, { alpha: j === level ? 1 : 0 }], [l.under, { alpha: j === level ? 1 : 0 }]]))),
      [hi]: { x: at(sumStart(PIECES[level])) },
      [lo]: { x: at(sumEnd(PIECES[level])) },
      [hiTag]: { text: plain(sumStart(PIECES[level])) },
      [loTag]: { text: plain(sumEnd(PIECES[level])) },
    };
  });
};

const LEVEL = 24;
const ARROW_PER_LEVEL = 0.9;

export const next: StepFn = (s) => {
  const n = s.narrow;
  const minis = n
    ? [0, 1, 2].map((k) => ({ x0: 8 + k * 30, y0: 70, x1: 32 + k * 30, y1: 92 }))
    : [0, 1, 2].map((k) => ({ x0: 8, y0: 54 - k * 21, x1: 46, y1: 68 - k * 21 }));
  const [way, speed, acc] = minis;
  s.own("axMini", AXES.mini, propsOf(way));
  s.own("axMini", AXES.mini, propsOf(speed));
  s.own("axMini", AXES.mini, propsOf(acc));
  s.own("cvMini", CURVES.miniWay, { ...propsOf(way), upTo: BRAKE_STOP, mix: 0 });
  const mm = mapper(speed, { xMax: BRAKE_STOP, yMin: 0, yMax: SPD_B.yMax });
  s.seg(...mm(0, brakeSpeed(0)), ...mm(BRAKE_STOP, brakeSpeed(BRAKE_STOP)), { tone: "two", weight: 2 });
  const ma = mapper(acc, ACC_B);
  s.seg(...ma(0, -BRAKE_DROP), ...ma(BRAKE_STOP, -BRAKE_DROP), { tone: "sky", weight: 2 });
  const [vx0, vy0, vx1, vy1] = n ? [14, 14, 46, 54] : [76, 12, 104, 52];
  s.frame(vx0, vy0, vx1, vy1, { tone: "muted" });
  const level = s.bar((vx0 + vx1) / 2, vy0, LEVEL, vx1 - vx0 - 1, { tone: "sky" });
  s.label("drug", vx0, vy1 + (n ? 6 : 5));
  const aim = s.own("arrow", arrowOf(() => INK, 2), { x0: vx1, y0: (vy0 + vy1) / 2, x1: vx1 + LEVEL * ARROW_PER_LEVEL, y1: (vy0 + vy1) / 2 }, { at: 1.5, solo: true });
  s.link(aim, "x1", (read) => read.value(aim, "x0") + read.value(level, "height") * ARROW_PER_LEVEL);
  // both sentences are long: the first stands under the vessel and its arrow; the answer has no room on a phone
  s.label("leak", n ? 4 : vx0, 6, { at: 2.2 });
  s.label("answer", 8, 6, { at: 3, hide: true });
};
