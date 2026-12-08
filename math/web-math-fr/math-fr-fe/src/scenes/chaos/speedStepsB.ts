import { dialItem, plain } from "@/scenes/chaos/speedItems";
import { AXES, CURVES, SPD_B, WAY_B, calcLines, mapper, onCurve, propsOf, quantities, titles, valueRow, wideChart } from "@/scenes/chaos/speedParts";
import type { Sheet } from "@/scenes/chaos/speedSheet";
import type { StepFn } from "@/scenes/chaos/speedStepsA";
import { CALC, GAPS_SECONDS, added, brakeSpeed, brakeWay, meanAfter, meanBefore } from "@/systems/derivative";

/** steps eleven to twenty: the interval that shrinks, the two rows of numbers, the limit, the derivative and the new function */

const MOMENT = 2;
const AGAIN_MOMENT = 1;
const LIMIT = brakeSpeed(MOMENT);
const SHRINK_AT = [0.8, 2.3, 3.8];
const SHRINK_OVER = 1;
const LIT = 7;
const PLAIN = 4;

/** the way of the braking car at the moment of the box, as a stage point */
const gapsText = GAPS_SECONDS.map(plain);

export const zero: StepFn = (s) => {
  const c = s.lay.chartT;
  const m = mapper(c, WAY_B);
  s.use("axWayB", AXES.wayB, propsOf(c));
  titles(s, c, "way", "time");
  s.use("cvWay", CURVES.way, { ...propsOf(c), upTo: WAY_B.xMax, mix: 0 });
  const [p1, p2] = [m(MOMENT, brakeWay(MOMENT)), m(MOMENT + 1, brakeWay(MOMENT + 1))];
  const first = s.dot(p1[0], p1[1], { tone: "one" });
  const second = s.dot(p2[0], p2[1], { tone: "two", solo: true });
  s.cue(second, "x", p1[0], 0.5, 3);
  s.link(second, "y", (read) => onCurve(read, "axWayB", WAY_B, brakeWay, read.value(second, "x")));
  const run = s.seg(p1[0], p1[1], p2[0], p1[1], { solo: true });
  const rise = s.seg(p2[0], p1[1], p2[0], p2[1], { solo: true });
  s.link(run, "x1", (read) => read.value(second, "x"));
  s.link(rise, "x0", (read) => read.value(second, "x"));
  s.link(rise, "x1", (read) => read.value(second, "x"));
  s.link(rise, "y1", (read) => read.value(second, "y"));
  const dt = s.narrow ? s.lit((p1[0] + p2[0]) / 2, p1[1] - 4.2, "Δt", { align: "center" }) : s.tag(run, "Δt", { sides: ["below", "left below"] });
  const ds = s.tag(rise, "Δs", { sides: ["right below", "below"] });
  s.cue(dt, "alpha", 0, 3.6, 0.3);
  s.cue(ds, "alpha", 0, 3.6, 0.3);
  s.tag(first, "?", { at: 3.9, sides: s.narrow ? ["below", "right below", "left below"] : ["above", "right above", "left above"] });
  calcLines(s, CALC.zero, s.narrow ? 6 : s.lay.sideT.x0 + 12, s.narrow ? 20 : 60, 8, 4.2, 1);
};

// the values of the two tables of the interval that shrinks, after the moment and before it
const afterRows = (moment: number) => ({
  gap: gapsText,
  change: GAPS_SECONDS.map((g) => plain(added(brakeWay, moment, g))),
  rate: GAPS_SECONDS.map((g) => plain(meanAfter(brakeWay, moment, g))),
});
const beforeRows = (moment: number) => ({
  change: GAPS_SECONDS.map((g) => plain(brakeWay(moment) - brakeWay(moment - g))),
  rate: GAPS_SECONDS.map((g) => plain(meanBefore(brakeWay, moment, g))),
});

/** the graph of the braking car with the first point at the moment 2 and the second one on its way to it */
function approach(s: Sheet, side: -1 | 1): { second: string; x: (gap: number) => number } {
  const c = s.lay.chartT;
  const m = mapper(c, WAY_B);
  s.use("axWayB", AXES.wayB, propsOf(c));
  titles(s, c, "way", "time");
  s.use("cvWay", CURVES.way, { ...propsOf(c), upTo: WAY_B.xMax, mix: 0 });
  const x = (gap: number) => m(MOMENT + side * gap, 0)[0];
  const first = m(MOMENT, brakeWay(MOMENT));
  s.dot(first[0], first[1], { tone: "one" });
  const start = m(MOMENT + side * GAPS_SECONDS[0], brakeWay(MOMENT + side * GAPS_SECONDS[0]));
  const second = s.dot(start[0], start[1], { tone: "two", solo: true });
  GAPS_SECONDS.slice(1).forEach((gap, k) => s.cue(second, "x", x(gap), SHRINK_AT[k + 1] - 0.5, SHRINK_OVER));
  s.link(second, "y", (read) => onCurve(read, "axWayB", WAY_B, brakeWay, read.value(second, "x")));
  return { second, x };
}

export const shorter: StepFn = (s) => {
  const n = s.narrow;
  approach(s, 1);
  const end = quantities(
    s,
    s.lay.sideT,
    [
      { head: "colgap", rows: [{ cells: () => afterRows(MOMENT).gap, tone: "ink", times: SHRINK_AT }] },
      { head: "colchange", rows: [{ cells: () => afterRows(MOMENT).change, tone: "one", times: SHRINK_AT }] },
      { head: "colrate", rows: [{ cells: () => afterRows(MOMENT).rate, tone: "one", times: SHRINK_AT }] },
    ],
    { columns: 3, hideHeads: true },
  );
  calcLines(s, CALC.shorter, s.lay.sideT.x0 + 2, end - 3, n ? 5.6 : 6, 4.6, 0.8);
};

export const before: StepFn = (s) => {
  const n = s.narrow;
  approach(s, -1);
  const after = afterRows(MOMENT);
  const back = beforeRows(MOMENT);
  const end = quantities(
    s,
    s.lay.sideT,
    [
      { head: "colgap", rows: [{ cells: () => after.gap, tone: "ink" }] },
      { head: "colchange", rows: [{ cells: () => after.change, tone: "one" }, { cells: () => back.change, tone: "sky", times: SHRINK_AT }] },
      { head: "colrate", rows: [{ cells: () => after.rate, tone: "one" }, { cells: () => back.rate, tone: "sky", times: SHRINK_AT }] },
    ],
    { columns: 3, hideHeads: true },
  );
  calcLines(s, CALC.before, s.lay.sideT.x0 + 2, end - 3, n ? 5.6 : 6, 4.6, 0.8);
};

// the number line of the squeeze: from 7 to 13, with the numbers that tend to 10 from both sides
const SQ_FROM = 7;
const SQ_TO = 13;
const SQ_START = 1;

/** the number line of a squeeze: a scale from `from` to `to` with a number at every whole step, and the map of a value to its place */
function numberLine(s: Sheet, from: number, to: number, x0: number, x1: number, y: number): (v: number) => number {
  s.scale(x0, y, x1, y, to - from);
  const at = (v: number) => x0 + ((v - from) / (to - from)) * (x1 - x0);
  for (let v = from; v <= to; v += 1) s.num(at(v), y - (s.narrow ? 6.5 : 4), v, { tone: "muted" });
  return at;
}

const litIndex = (values: number[], eps: number, toward: (v: number) => number): number => values.findIndex((v) => toward(v) < eps);

export const squeeze: StepFn = (s) => {
  const n = s.narrow;
  const [x0, x1, y] = n ? [8, 92, 76] : [14, 116, 52];
  const at = numberLine(s, SQ_FROM, SQ_TO, x0, x1, y);
  const up = GAPS_SECONDS.map((g) => meanAfter(brakeWay, MOMENT, g));
  const down = GAPS_SECONDS.map((g) => meanBefore(brakeWay, MOMENT, g));
  const dotsUp = up.map((v, k) => s.dot(at(v), y, { tone: "one", at: 0.8 + k * 0.8 }));
  const dotsDown = down.map((v, k) => s.dot(at(v), y, { tone: "two", at: 1.2 + k * 0.8 }));
  s.dot(at(LIMIT), y, { tone: "ink", size: LIT });
  s.lit(at(LIMIT), y + (n ? 11 : 8.5), plain(LIMIT), { align: "center" });
  const band = s.seg(at(LIMIT - SQ_START), y + 5, at(LIMIT + SQ_START), y + 5, { tone: "sky", weight: 3 });
  // the words of the two rows are too long for a phone: the rows keep their colours there
  const [lx, vx, dx, ya, yb] = n ? [4, 30, 22, 30, 16] : [8, 72, 16, 22, 10];
  s.label("rowup", lx, ya, { hide: true });
  s.label("rowdown", lx, yb, { hide: true });
  valueRow(s, () => up.map(plain), vx, ya, dx, "one", [0.8, 1.6, 2.4]);
  valueRow(s, () => down.map(plain), vx, yb, dx, "two", [1.2, 2.0, 2.8]);
  s.act("eps", (eps) => {
    const lowAt = litIndex(up, eps, (v) => LIMIT - v);
    const highAt = litIndex(down, eps, (v) => v - LIMIT);
    return {
      [band]: { x0: at(LIMIT - eps), x1: at(LIMIT + eps), y0: y + 5, y1: y + 5, draw: 1 },
      ...Object.fromEntries(dotsUp.map((name, k) => [name, { size: k === lowAt ? LIT : PLAIN }])),
      ...Object.fromEntries(dotsDown.map((name, k) => [name, { size: k === highAt ? LIT : PLAIN }])),
    };
  });
};

export const limit: StepFn = (s) => {
  const n = s.narrow;
  const [xl, xq, xr] = n ? [8, 34, 74] : [14, 60, 104];
  const [yw, yf, ya, yr] = n ? [92, 70, 48, 24] : [66, 44, 30, 12];
  s.label("limwords", xl, yw, { at: 0.3 });
  s.lit(xl, ya, "Δt → 0", { at: 1.6 });
  s.label("limarrow", xl, yr, { at: 2.2 });
  s.lit(xl, yf, "lim", { at: 3.2 });
  s.label("limlim", xl, yf + (n ? 10 : 8), { at: 3.6, hide: false });
  s.lit(xq, yf, "Δs ÷ Δt", { at: 4.2 });
  s.lit(xr, yf, `= ${plain(LIMIT)}`, { at: 5 });
};

export const derivative: StepFn = (s) => {
  const n = s.narrow;
  const [dx, dy, r] = n ? [50, 30, 24] : [100, 24, 20];
  s.own("dial", dialItem, { x: dx, y: dy, r, v: brakeSpeed(MOMENT), kmh: 0 });
  const readout = s.num(dx, dy - 5, brakeSpeed(MOMENT));
  s.say(readout, "speedo", { sides: ["below"] });
  const [fx, fy] = n ? [8, 82] : [14, 52];
  s.lit(fx, fy, `ds/dt = ${plain(LIMIT)}`, { at: 0.6 });
  s.label("deriv", fx, n ? 94 : 68, { at: 0.3 });
  s.label("bytime", fx + (n ? 6 : 4), fy - (n ? 10.5 : 8), { at: 1.6 });
};

export const again: StepFn = (s) => {
  const n = s.narrow;
  const [x0, x1, y] = n ? [8, 92, 80] : [10, 74, 64];
  const from = 12;
  const to = 18;
  const at = numberLine(s, from, to, x0, x1, y);
  const up = [1, 0.1].map((g) => meanAfter(brakeWay, AGAIN_MOMENT, g));
  const down = [1, 0.1].map((g) => meanBefore(brakeWay, AGAIN_MOMENT, g));
  const limitHere = brakeSpeed(AGAIN_MOMENT);
  up.forEach((v, k) => s.dot(at(v), y, { tone: "one", at: 0.5 + k * 0.6 }));
  down.forEach((v, k) => s.dot(at(v), y, { tone: "two", at: 0.8 + k * 0.6 }));
  const mark = s.dot(at(limitHere), y, { tone: "ink", size: LIT });
  s.tag(mark, plain(limitHere), { sides: ["above", "right above", "left above"], at: 2 });
  const [lx, vx, dx, ya, yb] = n ? [4, 36, 22, 62, 54] : [8, 69, 11, 30, 18];
  s.label("rowup", lx, ya, { hide: true });
  s.label("rowdown", lx, yb, { hide: true });
  valueRow(s, () => up.map(plain), vx, ya, dx, "one", [0.5, 1.1]);
  valueRow(s, () => down.map(plain), vx, yb, dx, "two", [0.8, 1.4]);
  const [cx, cy, r] = n ? [50, 24, 16] : [104, 36, 18];
  s.own("dial", dialItem, { x: cx, y: cy, r, v: limitHere, kmh: 0 });
  const readout = s.num(cx, cy - 5, limitHere);
  s.say(readout, "speedo", { sides: ["below"] });
};

const MOMENTS = [0, 1, 2, 3, 4];
const EVERY_FROM = 0.5;
const EVERY_EACH = 0.8;
const TANGENT_HALF = 0.35;
const TANGENT_HALF_NARROW = 0.2;

export const every: StepFn = (s) => {
  const [top, low] = s.lay.bands(2);
  const mt = mapper(top, WAY_B);
  const ml = mapper(low, SPD_B);
  s.own("axWay", AXES.wayB, propsOf(top));
  s.own("axSpd", AXES.spdB, propsOf(low));
  s.own("cvWay", CURVES.way, { ...propsOf(top), upTo: WAY_B.xMax, mix: 0 });
  titles(s, top, "way");
  // the joints run between the two graphs, so the words of the lower one stand under it, clear of them; on a phone the
  // time and the action have no room beside the joints and the numbers of the axes carry them
  s.label("speed", s.narrow ? 4 : low.x0 + 1.5, low.y0 - (s.narrow ? 12.5 : 8));
  s.label("time", low.x1, low.y0 - 8, { align: "right", hide: true });
  const half = s.narrow ? TANGENT_HALF_NARROW : TANGENT_HALF;
  MOMENTS.forEach((t, k) => {
    const at = EVERY_FROM + k * EVERY_EACH;
    const [px, py] = mt(t, brakeWay(t));
    const [qx, qy] = ml(t, brakeSpeed(t));
    s.dot(px, py, { tone: "ink", at });
    const a = mt(t - half, brakeWay(t) - brakeSpeed(t) * half);
    const b = mt(t + half, brakeWay(t) + brakeSpeed(t) * half);
    s.seg(a[0], a[1], b[0], b[1], { tone: "two", weight: 2, at: at + 0.1, over: 0.3 });
    s.seg(px, py, qx, qy, { tone: "muted", at: at + 0.4, over: 0.3 });
    s.dot(qx, qy, { tone: "two", at: at + 0.7 });
  });
  s.seg(...ml(0, brakeSpeed(0)), ...ml(WAY_B.xMax, brakeSpeed(WAY_B.xMax)), { tone: "two", weight: 2, at: EVERY_FROM + 5 * EVERY_EACH, over: 1 });
  s.label("diff", top.x0 + 8, top.y1 - 3.5, { at: 2.6, hide: true });
};

export const tangent: StepFn = (s) => {
  const c = wideChart(s.lay);
  const m = mapper(c, WAY_B);
  const axes = s.own("axWay", AXES.wayB, propsOf(c));
  titles(s, c, "way", "time");
  s.own("cvWay", CURVES.way, { ...propsOf(c), upTo: WAY_B.xMax, mix: 0 });
  const p1 = m(MOMENT, brakeWay(MOMENT));
  const first = s.dot(p1[0], p1[1], { tone: "one" });
  const second = s.dot(m(WAY_B.xMax, brakeWay(WAY_B.xMax))[0], m(WAY_B.xMax, brakeWay(WAY_B.xMax))[1], { tone: "two", solo: true });
  s.cue(second, "x", m(MOMENT + 0.15, 0)[0], 0.5, 4);
  s.link(second, "y", (read) => onCurve(read, axes, WAY_B, brakeWay, read.value(second, "x")));
  const secant = s.seg(p1[0], p1[1], p1[0], p1[1], { tone: "two", weight: 2, solo: true });
  const arm = (c.x1 - c.x0) * 0.22;
  const along = (read: Parameters<Parameters<Sheet["link"]>[2]>[0], sign: number, axis: 0 | 1) => {
    const [fx, fy] = [read.value(first, "x"), read.value(first, "y")];
    const [dx, dy] = [read.value(second, "x") - fx, read.value(second, "y") - fy];
    const len = Math.hypot(dx, dy) || 1;
    return (axis === 0 ? fx : fy) + (sign * arm * (axis === 0 ? dx : dy)) / len;
  };
  s.link(secant, "x0", (read) => along(read, -1, 0));
  s.link(secant, "y0", (read) => along(read, -1, 1));
  s.link(secant, "x1", (read) => along(read, 1, 0));
  s.link(secant, "y1", (read) => along(read, 1, 1));
  const a = m(MOMENT - 1, brakeWay(MOMENT) - LIMIT);
  const b = m(MOMENT + 1, brakeWay(MOMENT) + LIMIT);
  s.seg(a[0], a[1], b[0], b[1], { tone: "ink", weight: 2, at: 4.8, over: 0.8 });
  // the number and the name stand under the line, at their own places, clear of the curve and the lines through the point
  const n = s.narrow;
  s.lit(n ? 82 : 97, n ? 66 : 47, plain(LIMIT), { at: 5.6, align: "center" });
  s.label("tan", n ? 60 : 80, n ? 42 : 38, { at: 5.8, align: "center" });
};

export const notations: StepFn = (s) => {
  const n = s.narrow;
  const forms = ["ds/dt", "s′", "ṡ"];
  const meanings = ["notd", "notprime", "notdot"];
  forms.forEach((form, k) => {
    if (n) {
      const y = 94 - k * 20;
      s.lit(8, y, `${form} = ${plain(LIMIT)}`, { at: 0.5 + k * 1.2 });
      s.label(meanings[k], 8, y - 10, { at: 0.9 + k * 1.2 });
    } else {
      const x = 6 + k * 41;
      s.lit(x, 62, form, { at: 0.5 + k * 1.2 });
      s.lit(x, 52, `= ${plain(LIMIT)}`, { at: 0.7 + k * 1.2 });
      s.label(meanings[k], x, 42, { at: 0.9 + k * 1.2 });
    }
  });
  const [dx, dy, r] = n ? [58, 8, 24] : [65, 12, 14];
  s.own("dial", dialItem, { x: dx, y: dy, r, v: brakeSpeed(MOMENT), kmh: 0 });
};
