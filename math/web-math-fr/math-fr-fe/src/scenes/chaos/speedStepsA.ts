import { dialItem, plain } from "@/scenes/chaos/speedItems";
import { AXES, CURVES, TABLE, WAY_A, WAY_B, calcLines, mapper, propsOf, quantities, tableData, titles } from "@/scenes/chaos/speedParts";
import type { Sheet } from "@/scenes/chaos/speedSheet";
import { BRAKE_START, CALC, FAST_RATE, STEADY_RATE, brakeSpeed, brakeWay, meanAfter } from "@/systems/derivative";

/** the first ten steps: the two dials, the units, the letters, the graph and the braking car up to the average speed */
export type StepFn = (s: Sheet) => void;

// the road of the cars: metres it stands for
const ROAD_DIALS = 80;
const ROAD_COVER = 60;
const CAR_H = 3.5;
const CAR_LIFT = 0.8;
const COUNT_FROM = 0.5;
const KMH = 3.6;

const carW = (s: Sheet) => (s.narrow ? 10 : 8);

export const dials: StepFn = (s) => {
  const n = s.narrow;
  const y = n ? 7 : 9;
  const [x0, x1] = n ? [8, 90] : [8, 116];
  const road = s.scale(x0, y, x1, y, ROAD_DIALS / STEADY_RATE);
  const car = s.bar(x0, y + CAR_LIFT, CAR_H, carW(s), { tone: "one" });
  s.cue(car, "x", x1, COUNT_FROM, ROAD_DIALS / STEADY_RATE);
  const [dx, dy, r] = n ? [50, 40, 25] : [36, 40, 22];
  s.own("dial", dialItem, { x: dx, y: dy, r, v: BRAKE_START, kmh: 0 });
  const readout = s.num(dx, dy - (n ? 6 : 5), BRAKE_START);
  s.say(readout, "speedo", { sides: ["below"] });
  const f = n ? { x0: 56, y0: 76, x1: 86, y1: 86 } : { x0: 80, y0: 28, x1: 122, y1: 40 };
  s.frame(f.x0, f.y0, f.x1, f.y1);
  s.label("odo", n ? 14 : f.x0, f.y1 + (n ? 6 : 4));
  const odo = s.num(f.x1 - 3, (f.y0 + f.y1) / 2, 0, { align: "right", whole: true, solo: true });
  s.link(odo, "value", (read) => ((read.value(car, "x") - read.value(road, "x0")) / (read.value(road, "x1") - read.value(road, "x0"))) * ROAD_DIALS);
};

export const cover: StepFn = (s) => {
  const n = s.narrow;
  const y = n ? 36 : 24;
  const [x0, x1] = n ? [8, 92] : [8, 120];
  const per = (x1 - x0) / ROAD_COVER;
  const road = s.scale(x0, y, x1, y, ROAD_COVER / STEADY_RATE);
  [0, 1, 2, 3].forEach((k) => s.num(x0 + k * STEADY_RATE * per, y - (n ? 5.5 : 5), k * STEADY_RATE, { tone: "muted" }));
  s.label("way", x0, y - (n ? 15 : 12));
  const car = s.bar(x0, y + CAR_LIFT, CAR_H, carW(s), { tone: "one" });
  s.cue(car, "x", x0 + 2 * STEADY_RATE * per, COUNT_FROM, 2);
  const f = n ? { x0: 8, y0: 72, x1: 26, y1: 82 } : { x0: 8, y0: 52, x1: 26, y1: 62 };
  s.frame(f.x0, f.y0, f.x1, f.y1);
  s.label("time", f.x0, f.y1 + (n ? 6 : 4));
  const seconds = s.num(f.x1 - 3, (f.y0 + f.y1) / 2, 0, { align: "right", whole: true, solo: true });
  s.link(seconds, "value", (read) => ((read.value(car, "x") - read.value(road, "x0")) / (read.value(road, "x1") - read.value(road, "x0"))) * (ROAD_COVER / STEADY_RATE));
  calcLines(s, CALC.cover, n ? 60 : 66, n ? 90 : 62, 10, 1.5, 1.3);
};

export const kmh: StepFn = (s) => {
  const n = s.narrow;
  const [dx, dy, r] = n ? [50, 54, 22] : [36, 38, 22];
  s.own("dial", dialItem, { x: dx, y: dy, r, v: STEADY_RATE, kmh: 1 });
  const d = r * 0.5;
  s.num(dx - d, dy - 6, STEADY_RATE);
  s.num(dx + d, dy - 6, STEADY_RATE * KMH, { tone: "sky" });
  // the words of the second scale are too long for a phone: its numbers keep their colour there
  s.label("ms", 4, dy - (n ? 14 : 12), { tone: "ink" });
  s.label("kmh", 4, dy - (n ? 24 : 19), { tone: "sky", hide: true });
  const lines = CALC.kmh;
  lines.forEach((text, k) => s.lit(n ? 10 : 84, n ? 28 - k * 10 : 60 - k * 23, text, { at: 1 + k * 1.5 }));
};

const letterCells = (): string[][] => [["t", ...[1, 2, 3].map(String)], ["s", ...[1, 2, 3].map((t) => String(STEADY_RATE * t))]];

/** the table of the letters, drawn at its own place with the labels of its two rows */
function lettersTable(s: Sheet, show: number): void {
  const n = s.narrow;
  const [x0, top, dx, dy] = n ? [14, 86, 22, 16] : [62, 66, 14, 12];
  const table = s.own("table_ink", TABLE.ink, { x0, y0: top, dx, dy, show, data: tableData(s, letterCells) });
  if (show < 4) s.cue(table, "show", 4, COUNT_FROM, 3);
  // on a phone a row's words stand over the row, on the left; on the wide stage they stand beside it
  s.label("time", n ? 4 : x0 - 3.5, n ? top + 8 : top, { align: n ? "left" : "right" });
  s.label("way", n ? 4 : x0 - 3.5, n ? top - dy + 8 : top - dy, { align: n ? "left" : "right" });
}

export const letters: StepFn = (s) => {
  const n = s.narrow;
  const y = 10;
  const [x0, x1] = n ? [8, 90] : [8, 118];
  s.scale(x0, y, x1, y, ROAD_COVER / STEADY_RATE);
  const car = s.bar(x0, y + CAR_LIFT, CAR_H, carW(s), { tone: "one" });
  s.cue(car, "x", x1, COUNT_FROM, 3);
  lettersTable(s, 1);
};

export const fn: StepFn = (s) => {
  const n = s.narrow;
  lettersTable(s, 4);
  const xs = n ? 8 : 8;
  [1, 2, 3].forEach((t, k) => s.lit(xs, (n ? 62 : 46) - k * (n ? 16 : 14), `s(${t}) = ${STEADY_RATE * t}`, { at: 0.5 + k * 0.9 }));
  s.lit(n ? 56 : 96, n ? 46 : 32, "s(t)", { at: 3.6 });
  s.label("fnread", n ? 8 : 8, 6, { at: 4.4 });
};

export const graph: StepFn = (s) => {
  const n = s.narrow;
  const c = s.lay.chart;
  const m = mapper(c, WAY_A);
  s.use("axWayA", AXES.wayA, propsOf(c));
  titles(s, c, "way", "time");
  [1, 2, 3].forEach((t) => {
    const [px, py] = m(t, STEADY_RATE * t);
    const at = 0.6 + t * 0.9;
    s.dot(px, py, { tone: "one", at });
    s.seg(px, py, px, m(t, 0)[1], { tone: "muted", at, over: 0.4 });
    s.seg(px, py, c.x0, py, { tone: "muted", at, over: 0.4 });
  });
  const line = s.seg(...m(0, 0), ...m(WAY_A.xMax, STEADY_RATE * WAY_A.xMax), { tone: "one", weight: 2, at: 3.6, over: 1 });
  const [a, b, c2] = [m(1, STEADY_RATE), m(2, STEADY_RATE), m(2, STEADY_RATE * 2)];
  s.seg(a[0], a[1], b[0], b[1], { at: 5, over: 0.3 });
  s.seg(b[0], b[1], c2[0], c2[1], { at: 5.3, over: 0.3 });
  s.lit((a[0] + b[0]) / 2, a[1] - (n ? 3.4 : 3.5), "1", { at: 5.6, align: "center" });
  s.lit(b[0] + 2, (b[1] + c2[1]) / 2 - (n ? 1.5 : 0), String(STEADY_RATE), { at: 5.6, align: "left" });
  if (n) s.label("slope", 4, 10, { tone: "one", at: 5.8 });
  else s.say(line, "slope", { sides: ["left above", "above", "left"], at: 5.8 });
  calcLines(s, CALC.graph, n ? 8 : s.lay.side.x0 + 2, n ? 24 : 40, 8, 6, 1);
};

export const faster: StepFn = (s) => {
  const n = s.narrow;
  const c = s.lay.chart;
  const m = mapper(c, WAY_A);
  s.use("axWayA", AXES.wayA, propsOf(c));
  titles(s, c, "way", "time");
  s.seg(...m(0, 0), ...m(WAY_A.xMax, STEADY_RATE * WAY_A.xMax), { tone: "one", weight: 2 });
  s.seg(...m(0, 0), ...m(99 / FAST_RATE, 99), { tone: "sky", weight: 2, at: 0.5, over: 1.2 });
  [1, 2, 3].forEach((t, k) => {
    const [px, py] = m(t, FAST_RATE * t);
    const dot = s.dot(px, py, { tone: "sky", at: 1.1 + k * 0.6 });
    // on a phone the numbers stand at their own places, off the lines: above the line, and under it at the last dot
    if (n) s.lit(k < 2 ? px - 2.5 : px + 2.5, k < 2 ? py + 4.8 : py - 3.8, String(FAST_RATE * t), { tone: "sky", at: 1.3 + k * 0.6, align: k < 2 ? "right" : "left" });
    else s.tag(dot, String(FAST_RATE * t), { tone: "sky", at: 1.3 + k * 0.6, sides: ["left above", "above", "left"] });
  });
  const [a, b, c2] = [m(1, FAST_RATE), m(2, FAST_RATE), m(2, FAST_RATE * 2)];
  s.seg(a[0], a[1], b[0], b[1], { at: 3.4, over: 0.3 });
  s.seg(b[0], b[1], c2[0], c2[1], { at: 3.7, over: 0.3 });
  s.lit((a[0] + b[0]) / 2, a[1] - (n ? 4 : 3.5), "1", { at: 4, align: "center" });
  // the rise is named low on its side: higher up, the other car's line crosses the word
  s.lit(b[0] + 2, b[1] + (n ? -4.8 : 1.7), String(FAST_RATE), { at: 4, align: "left" });
  const side = s.lay.side;
  const [rx0, rx1] = n ? [20, 88] : [side.x0 + 2, side.x1 - 2];
  const [ya, yb] = n ? [16.5, 6.5] : [50, 34];
  s.scale(rx0, ya, rx1, ya, 1, { tone: "muted" });
  s.scale(rx0, yb, rx1, yb, 1, { tone: "muted" });
  const carA = s.bar((rx0 + rx1) / 2, ya + CAR_LIFT, CAR_H, carW(s), { tone: "one" });
  const carB = s.bar((rx0 + rx1) / 2, yb + CAR_LIFT, CAR_H, carW(s), { tone: "sky" });
  if (n) {
    s.lit(rx1 + 2, ya, String(STEADY_RATE), { tone: "one" });
    s.lit(rx1 + 2, yb, String(FAST_RATE), { tone: "sky" });
  } else {
    s.tag(carA, String(STEADY_RATE), { tone: "one", sides: ["right above", "above", "right"] });
    s.tag(carB, String(FAST_RATE), { tone: "sky", sides: ["right above", "above", "right"] });
  }
  s.label("speed", n ? 4 : rx0, n ? 29 : yb - 6);
  calcLines(s, CALC.faster, n ? 8 : side.x0 + 2, n ? 39.5 : 18, 8, 4.4, 1);
};

// the readings of the braking car at the moments 0 to 4
const MOMENTS = [0, 1, 2, 3, 4];
const times = MOMENTS.map((k) => 0.5 + k);

export const brake: StepFn = (s) => {
  const n = s.narrow;
  const c = s.lay.chartT;
  const m = mapper(c, WAY_B);
  s.use("axWayB", AXES.wayB, propsOf(c));
  titles(s, c, "way", "time");
  const curve = s.use("cvWay", CURVES.way, { ...propsOf(c), upTo: 0, mix: 0 });
  s.cue(curve, "upTo", 4, 0.5, 4);
  [1, 2, 3, 4].forEach((k) => {
    const [px, py] = m(k, brakeWay(k));
    s.dot(px, py, { tone: "one", at: 0.5 + k });
    const [qx, qy] = m(k - 1, brakeWay(k - 1));
    s.seg(qx, qy, px, qy, { tone: "muted", at: 0.5 + k, over: 0.3 });
    s.seg(px, qy, px, py, { tone: "muted", at: 0.7 + k, over: 0.3 });
    s.lit(px + (n ? 3 : 1.5), (qy + py) / 2, plain(brakeWay(k) - brakeWay(k - 1)), { at: 0.9 + k, align: "left", hide: n && k > 2 });
  });
  const end = quantities(
    s,
    s.lay.sideT,
    [
      { head: "time", rows: [{ cells: () => MOMENTS.map(String), tone: "ink", times }] },
      { head: "odo", rows: [{ cells: () => MOMENTS.map((k) => plain(brakeWay(k))), tone: "one", times }] },
      { head: "speedo", rows: [{ cells: () => MOMENTS.map((k) => plain(brakeSpeed(k))), tone: "two", times }] },
    ],
    { hideHeads: true, columns: 5 },
  );
  calcLines(s, CALC.brake, s.lay.sideT.x0 + 2, end - 3, n ? 5.6 : 6, 5.2, 0.8);
};

export const ask: StepFn = (s) => {
  const n = s.narrow;
  const c = s.lay.chartT;
  const m = mapper(c, WAY_B);
  s.use("axWayB", AXES.wayB, propsOf(c));
  titles(s, c, "way", "time");
  s.use("cvWay", CURVES.way, { ...propsOf(c), upTo: WAY_B.xMax, mix: 0 });
  const [px, py] = m(2, brakeWay(2));
  s.seg(px, py, px, m(2, 0)[1], { tone: "muted" });
  s.seg(px, py, c.x0, py, { tone: "muted" });
  s.dot(px, py, { tone: "two", size: 6, at: 0.5 });
  const line = s.seg(...m(0, 0), px, py, { tone: "two", weight: 2, at: 1, over: 1 });
  s.tag(line, plain(brakeWay(2) / 2), { tone: "two", at: 2.2, sides: n ? ["right below", "below"] : ["left above", "above", "left"] });
  // the long words stand at their own places, under the graph on a phone and over the dial beside it
  s.label("slope", n ? 4 : 80, n ? 35.5 : 65, { tone: "two", at: 2.5 });
  const side = s.lay.sideT;
  const [dx, dy, r] = n ? [50, 10, 12] : [100, 34, 16];
  s.own("dial", dialItem, { x: dx, y: dy, r, v: brakeSpeed(2), kmh: 0 });
  const readout = s.num(dx, dy - 5, brakeSpeed(2));
  s.say(readout, "speedo", { sides: ["below"], hide: true });
  calcLines(s, CALC.ask, n ? 8 : side.x0 + 2, n ? 45.5 : 12, 8, 3, 1);
};

export const delta: StepFn = (s) => {
  const n = s.narrow;
  const c = s.lay.chartT;
  const m = mapper(c, WAY_B);
  s.use("axWayB", AXES.wayB, propsOf(c));
  titles(s, c, "way", "time");
  s.use("cvWay", CURVES.way, { ...propsOf(c), upTo: WAY_B.xMax, mix: 0 });
  const [p1, p2] = [m(2, brakeWay(2)), m(3, brakeWay(3))];
  s.dot(p1[0], p1[1], { tone: "one", at: 0.5 });
  s.dot(p2[0], p2[1], { tone: "two", at: 1 });
  const run = s.seg(p1[0], p1[1], p2[0], p1[1], { at: 1.6, over: 0.4 });
  const rise = s.seg(p2[0], p1[1], p2[0], p2[1], { at: 2, over: 0.4 });
  if (n) s.lit((p1[0] + p2[0]) / 2, p1[1] - 4.2, "Δt", { at: 2.4, align: "center" });
  else s.tag(run, "Δt", { at: 2.4, sides: ["below", "left below"] });
  s.tag(rise, "Δs", { at: 2.6, sides: ["right below", "below"] });
  s.seg(...m(1.5, meanAfter(brakeWay, 2, 1) * -0.5 + brakeWay(2)), ...m(3.5, brakeWay(2) + meanAfter(brakeWay, 2, 1) * 1.5), { tone: "two", weight: 2, at: 2.8, over: 0.8 });
  s.label("avg", n ? 4 : 80, n ? 5 : 64, { tone: "two", at: 3.6 });
  const side = s.lay.sideT;
  calcLines(s, CALC.delta, n ? 8 : side.x0 + 2, n ? 36 : 50, n ? 10 : 12, 4, 0.9);
};
