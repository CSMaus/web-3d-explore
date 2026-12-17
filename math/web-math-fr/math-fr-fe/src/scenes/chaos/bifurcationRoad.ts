import {
  ACCUMULATION,
  FEIGENBAUM,
  GAP_ONE,
  GAP_TWO,
  R_AXIS,
  R_EIGHT,
  R_HI,
  SLIDERS,
  SMALLS,
  SPLITS,
  WINDOW_FROM,
  WINDOW_R,
  WINDOW_START,
  WINDOW_TO,
  YEARS,
  colOf,
} from "@/scenes/chaos/bifurcationData";
import { CLOSE_DIGITS, CYCLE_DEF, FULL, YEAR, boxProps, drive, geoOf, hold, marker, rowOf, rx, ruleMap, splitMarks, titleUp, up, yearChart } from "@/scenes/chaos/bifurcationParts";
import type { Geo } from "@/scenes/chaos/bifurcationParts";
import { runOf } from "@/scenes/chaos/diagram";
import { lerp } from "@/scenes/kit";
import { TEXT_SIZES, unitsOf } from "@/scenes/stage/frames";
import { numberOf, segmentOf } from "@/scenes/stage/items";
import { plainTo } from "@/scenes/stage/plain";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { ENTER_AFTER } from "@/scenes/stage/sheet";
import type { Plan, Sheet } from "@/scenes/stage/sheet";

/**
 * steps 6 to 9 of the page on the bifurcations (feigenbaum, ratio, chaos, window): the two gaps between the splits, the number they make, where the splits run out into
 * chaos, and the stripe inside the chaos where a cycle of 3 values returns
 */

// the timing of the brackets of the gaps: the first is drawn, then the second, in seconds from the entry of the step
const BRACKET_AT = ENTER_AFTER;
const BRACKET_GAP = 1.5;
// the timing of the copies of the shorter gap under the longer one, and the seconds each takes to come in
const COPY_AT = ENTER_AFTER;
const COPY_GAP = 0.4;
// the brackets stop this far short of the split they share, in pixels, so each keeps its own end; the height of the end of a bracket, in pixels
const INSET_PX = 4;
const CAP_PX = 6;
// the gap between a number and the end of a bar, in pixels, and the width of the calculation under the bars in characters
const BAR_GAP_PX = 10;
const CALC_CHARS = 13;// the values of the cycle of the window
const CYCLE_LENGTH = 3;

const BRACKET = { two: segmentOf(ROLE_TONES.two, 2), one: segmentOf(ROLE_TONES.one, 2) };
const GAP_NUMBER = { center: numberOf(ROLE_TONES.ink, "center", (v) => plainTo(v, 3)), left: numberOf(ROLE_TONES.ink, "left", (v) => plainTo(v, 3)) };

/** the two gaps between the three splits as brackets under the numbers of the splits, each with its ends, and its length under it; they come in one after another when `timed` */
function gaps(s: Sheet, g: Geo, timed: boolean, numbers = true): string[] {
  // on a phone the title of the setting and the second number of the splits stand in the rows under the map, so the brackets stand lower, clear of them
  const y = g.bracket?.line ?? rowOf(s, g.map, 1);
  const numberY = g.bracket?.number ?? rowOf(s, g.map, 2);
  const inset = unitsOf(s.narrow, INSET_PX);
  const cap = unitsOf(s.narrow, CAP_PX);
  const [xa, xb, xc] = SPLITS.map((r) => rx(g.map, r));
  const spans = [
    { name: "first", from: xa, to: xb - inset, tone: "two" as const, length: GAP_ONE, number: "center" as const, at: BRACKET_AT },
    { name: "second", from: xb + inset, to: xc, tone: "one" as const, length: GAP_TWO, number: "left" as const, at: BRACKET_AT + BRACKET_GAP },
  ];
  return spans.flatMap(({ name, from, to, tone, length, number, at }) => {
    const o = timed ? { at } : {};
    const line = s.use(`gap_${name}_line`, BRACKET[tone], { x0: from, y0: y, x1: to, y1: y, draw: 1 }, o);
    const caps = [from, to].map((x, k) => s.use(`gap_${name}_cap${k}`, BRACKET[tone], { x0: x, y0: y - cap, x1: x, y1: y + cap, draw: 1 }, o));
    // the numbers stand on the bars of the step about the factor on a phone, where there is no room for them twice
    const value = s.use(`gap_${name}_number`, GAP_NUMBER[number], { x: number === "center" ? (from + to) / 2 : from, y: numberY, value: length }, numbers ? o : { ...o, hide: true });
    return [line, ...caps, value];
  });
}

// --- step 6, feigenbaum ---

function feigenbaumStep(s: Sheet): string[] {
  const g = geoOf(s.narrow);
  const map = ruleMap(s, g.map, colOf(R_EIGHT));
  hold(s, map, "reach", colOf(R_EIGHT));
  splitMarks(s, g.map);
  return [map, ...gaps(s, g, true)];
}

// --- step 7, ratio ---

function ratioStep(s: Sheet): string[] {
  const g = geoOf(s.narrow);
  const map = ruleMap(s, g.map, colOf(R_EIGHT));
  hold(s, map, "reach", colOf(R_EIGHT));
  splitMarks(s, g.map);
  const brackets = gaps(s, g, false, !s.narrow);
  // the two gaps again as bars in one scale: the longer one, the shorter one (about a fifth of it), and between them copies of the shorter one laid end to end under the longer one, which show how many times it goes into it
  const per = (g.map.x1 - g.map.x0) / (R_HI - R_AXIS);
  const [big, small] = [GAP_ONE * per, GAP_TWO * per];
  const gap = unitsOf(s.narrow, BAR_GAP_PX);
  const bars = g.bars;
  s.bar(bars.x0 + big / 2, bars.big, bars.h, big, { tone: "two" });
  s.bar(bars.x0 + small / 2, bars.small, bars.h, small, { tone: "one" });
  s.num(bars.x0 - gap, bars.big + bars.h / 2, GAP_ONE, { tone: "ink", align: "right", digits: 3 });
  s.num(bars.x0 - gap, bars.small + bars.h / 2, GAP_TWO, { tone: "ink", align: "right", digits: 3 });
  for (let k = 0; k < SMALLS; k += 1) {
    const width = Math.min(small, big - k * small);
    const copy = s.bar(bars.x0 + k * small + width / 2, bars.copies, bars.h, width, { tone: "one", off: true });
    s.cue(copy, "alpha", 1, COPY_AT + k * COPY_GAP, ENTER_AFTER / 2);
  }
  // the calculation, a formula in the colour and the size of a number: the longer gap over the shorter, about 4.7, and the number that factor goes on to
  const calc = `${plainTo(GAP_ONE, 3)} \\div ${plainTo(GAP_TWO, 3)} \\approx ${plainTo(GAP_ONE / GAP_TWO, 1)}`;
  s.formula(() => `\\begin{gathered}${calc}\\\\ \\to ${plainTo(FEIGENBAUM, 3)}\\end{gathered}`, g.calc[0], g.calc[1], { chars: CALC_CHARS, rows: 2, px: TEXT_SIZES.number });
  return [map, ...brackets];
}

// --- step 8, chaos ---

function chaosStep(s: Sheet): string[] {
  const g = geoOf(s.narrow);
  const start = SLIDERS.chaos.start;
  const map = ruleMap(s, g.map, colOf(start));
  drive(s, map, "reach", "chaos", colOf, start);
  const { run } = yearChart(s, g, start, "chaos");
  s.record((value) => `r=${plainTo(value, 2)}`, 0, (read) => read.value(run, "r"), g.record[0], g.record[1], { chars: 7 });
  // where the doublings run out is marked on the axis, with its number, and the stretch after it is named
  marker(s, "mk_chaos", g.map, ACCUMULATION, "center", { digits: CLOSE_DIGITS });
  s.label("chaos.name", (rx(g.map, ACCUMULATION) + g.map.x1) / 2, g.map.y1 + titleUp(s), { align: "center", tone: "ink" });
  return [map, run];
}

// --- step 9, window ---

function windowStep(s: Sheet): string[] {
  const g = geoOf(s.narrow);
  const map = ruleMap(s, g.map, FULL);
  hold(s, map, "reach", FULL);
  marker(s, "mk_window", g.map, WINDOW_R, "right", { digits: CLOSE_DIGITS });
  // the stripe round the window, and the run of the rule in it: 3 values come round in turn
  s.frame(rx(g.map, WINDOW_FROM), g.map.y0, rx(g.map, WINDOW_TO), g.map.y1, { tone: "two" });
  const axes = s.graph(g.year, YEAR, { time: "axis.year" });
  const cycle = s.use("cycle", CYCLE_DEF, { ...boxProps(g.year), r: WINDOW_R, n: YEARS });
  // the window of the map is a few pixels wide on a phone and its three branches cannot be told apart, so each of the three values of the cycle is a dot of one colour on its branch in the window
  // and on the chart of years, where the last three years of the run stand at them
  const values = runOf(WINDOW_R, WINDOW_START, YEARS).slice(-CYCLE_LENGTH);
  values.forEach((v, k) => {
    s.dot(rx(g.map, WINDOW_R), up(g.map, v), { tone: "two", trail: 0 });
    s.dot(lerp(g.year.x0, g.year.x1, (YEARS - CYCLE_LENGTH + 1 + k) / YEARS), lerp(g.year.y0, g.year.y1, v), { tone: "two", trail: 0 });
  });
  s.caption("window.name", g.window[0], g.window[1], g.windowRows, { tone: "ink" });
  return [map, axes, cycle];
}

export const ROAD: Plan[] = [
  { id: "feigenbaum", layout: "pair", build: feigenbaumStep },
  { id: "ratio", layout: "pair", build: ratioStep },
  { id: "chaos", layout: "pair", acts: ["chaos"], build: chaosStep },
  { id: "window", layout: "pair", build: windowStep },
];
