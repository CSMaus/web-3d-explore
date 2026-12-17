import { CALM, CHAIN, FISH, LEVEL_FROM, MAY_RUN, MOST_PRESSES, PRESSES_AT_START, REST, START } from "@/scenes/chaos/logisticData";
import { chainItem, pondItem, stripItem } from "@/scenes/chaos/logisticItems";
import { CHAIN_YEARS, TAPE_FIRST, fishUnit, frameOf, gapOf, inBox, pondBox, textHeight, tightOf, widthOf } from "@/scenes/chaos/logisticKit";
import { TEXT_SIZES, unitsOf } from "@/scenes/stage/frames";
import { arrowOf } from "@/scenes/stage/arrow";
import { mapIn, propsOf } from "@/scenes/stage/parts";
import { plain, plainTo } from "@/scenes/stage/plain";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { ENTER_AFTER } from "@/scenes/stage/sheet";
import type { Plan, Sheet } from "@/scenes/stage/sheet";
import { inColour } from "@/scenes/stage/tex";
import { logistic } from "@/systems/maps";

/**
 * steps 1 to 4 of the page on the logistic map (may, fish, rule, repeat): the pond of fish and what happens to its share from one year to the next. the pond
 * stands in one place on all four, so it stays where it is as the steps change; the graphs and the numbers beside it are each step's own
 */

// the first of the steps' timed things comes in a little after the step has settled in
const BEGIN = ENTER_AFTER + 0.2;
// the first step shows a year every this many seconds, and the pond fills over this many seconds
const YEAR_GAP = 1.1;
const FILL_OVER = 1;
// the share of the room of a year that a bar fills
const BAR_FILL = 0.55;
// the strip of the share on the step fish: its height in heights of a number
const STRIP_ROWS = 1.2;
// the years of the scale of the step fish: the first is the start of the page, and the dots stand between these shares of the width of the room
const SCALE_YEARS = [0, 1, 2];
const SCALE_AT = { from: 0.1, to: 0.62 };
// the width in glyphs of the formulas of the steps
const FORMULA_CHARS = { rule: 13, calc: 17, fish: 9, record: 26 };
// the dots of the scale of years: the one of the start and the others, in pixels
const SCALE_DOT = { start: 5, other: 4 };
// the room right of the pond on a wide stage and under it on a phone, where the strip, the calculation and the scale stand
const SIDE = { wide: [34, 98, 6, 94], narrow: [4, 96, 49, 99] } as const;
// the rows of the step fish, as shares of the height of the room from its bottom: the calculation, the strip and the scale of years
const FISH_ROWS = { wide: { calc: 0.8, strip: 0.5, years: 0.14 }, narrow: { calc: 0.8, strip: 0.45, years: 0.22 } } as const;
// the rows of the step rule, as shares of the height of the room from its bottom: the formula, the setting, the base of the two bars, the calculation, and the height of
// the bars as a share of the room
const RULE_ROWS = {
  wide: { formula: 0.9, setting: 0.55, base: 0.22, calc: 0.07, bars: 0.38 },
  narrow: { formula: 0.86, setting: 0.55, base: 0.28, calc: 0.1, bars: 0.26 },
} as const;
// the places of the three parts of the rule as shares of the width of the room: the setting, the share, the room that is left
const RULE_PARTS = [0.17, 0.5, 0.82];
// where the three parts of the formula of the rule stand from its centre, in heights of its text: the middle of the setting, of the share and of the room that is left
const PART_SHIFT = { r: -2.9, x: -1.3, free: 1.6 };
// the seconds on the step rule at which the calculation and then the pond's new share come in
const CALC_AT = BEGIN + 1.2;
const GROW_AT = CALC_AT + 1.2;
const GROW_OVER = 1;
// the arrow of the step repeat runs beside the line from the point of the first year to the point of the second, this far to its lower right, and stops this far short of
// each point, in pixels
const ARROW_BESIDE_PX = 14;
const ARROW_INSET_PX = 8;
// the frame of the calculation of the year on the step repeat: over the graph on a wide stage, between the pond and the graph on a phone
const RECORD_AT = { wide: [40, 97, 4, 21], narrow: [4, 96, 39, 47] } as const;
const CHAIN_FRAME = { wide: [40, 97, 25, 94], narrow: [4, 96, 48, 99] } as const;

const tonal = (name: keyof typeof ROLE_TONES) => ROLE_TONES[name];
const rule = logistic(CALM);

/** the share of the pond the formula and the calculation give */
const NEXT = rule(START);

// --- step 1, may ---

function may(s: Sheet): string[] {
  const pond = s.use("pond", pondItem, { fill: 0, ...propsOf(pondBox(s)) });
  const box = frameOf(s, [40, 97, 8, 92], [4, 96, 43, 98], true);
  const axes = s.graph(box, TAPE_FIRST, { vertical: "nature.fish", time: "axis.year" });
  const room = ((box.x1 - box.x0) / TAPE_FIRST.xMax) * BAR_FILL;
  const [num, gap] = [textHeight(s, "number"), tightOf(s)];
  // a year comes in with its bar, its number of fish and the share the pond fills to; on a phone the numbers of neighbouring bars stand at two heights, so they never meet
  MAY_RUN.forEach((share, k) => {
    const at = BEGIN + k * YEAR_GAP;
    const [x, base] = mapIn(box, TAPE_FIRST, k + 1, 0);
    const top = mapIn(box, TAPE_FIRST, k + 1, share)[1];
    s.bar(x, base, top - base, room, { tone: "one", at });
    s.num(x, top + num / 2 + gap + (s.narrow ? (k % 2) * (num + gap) : 0), share * FISH, { tone: "one", digits: 0, at });
    s.cue(pond, "fill", share, at, FILL_OVER);
  });
  return [pond, axes];
}

// --- step 2, fish ---

function fish(s: Sheet): string[] {
  const place = pondBox(s);
  const pond = s.use("pond", pondItem, { fill: START, ...propsOf(place) });
  const [num, gap] = [textHeight(s, "number"), tightOf(s)];
  const middle = (place.x0 + place.x1) / 2;
  s.num(middle, place.y1 + gap + num / 2, FISH, { unit: fishUnit(s), digits: 0, tone: "ink" });
  s.num(middle, place.y0 - gap - num / 2, START * FISH, { unit: fishUnit(s), digits: 0, tone: "one" });
  const room = frameOf(s, SIDE.wide, SIDE.narrow);
  const rows = s.narrow ? FISH_ROWS.narrow : FISH_ROWS.wide;
  // the share as a strip, with its number over the end of what is filled
  const [x0, y] = inBox(room, 0.04, rows.strip);
  const width = (room.x1 - room.x0) * 0.92;
  const high = num * STRIP_ROWS;
  const strip = s.own("strip", stripItem, { fill: START, x0, y0: y - high / 2, x1: x0 + width, y1: y + high / 2 });
  s.lit(x0 + START * width, y + high / 2 + gap + num / 2, `x = ${plain(START)}`, { tone: "one", align: "center" });
  // the calculation of the share from the fish
  const [cx, cy] = inBox(room, 0.5, rows.calc);
  s.formula(() => `\\frac{${plain(START * FISH)}}{${FISH}}=${plain(START)}`, cx, cy, { chars: FORMULA_CHARS.fish, rows: 2, px: TEXT_SIZES.number });
  // the scale of years: separate marks, not a line, the first year at the start of the page
  const row = inBox(room, 0, rows.years)[1];
  SCALE_YEARS.forEach((year, k) => {
    const x = room.x0 + (SCALE_AT.from + (k / (SCALE_YEARS.length - 1)) * (SCALE_AT.to - SCALE_AT.from)) * (room.x1 - room.x0);
    s.dot(x, row, { tone: year === 0 ? "one" : "muted", size: year === 0 ? SCALE_DOT.start : SCALE_DOT.other, trail: 0 });
    s.num(x, row - gapOf(s) - num / 2, year, { whole: true, tone: "muted" });
  });
  s.label("axis.year", room.x1, row, { align: "right" });
  return [pond, strip];
}

// --- step 3, rule ---

/** where the three parts of the formula of the rule stand under it: the middle of the setting, of the share and of the room that is left */
function partsOf(s: Sheet, formula: string): { r: [number, number]; x: [number, number]; free: [number, number] } {
  const [x, y, h] = [Number(s.pose[formula].x), Number(s.pose[formula].y), Number(s.pose[formula].h)];
  const em = textHeight(s, "main");
  const below = y - h / 2;
  return { r: [x + PART_SHIFT.r * em, below], x: [x + PART_SHIFT.x * em, below], free: [x + PART_SHIFT.free * em, below] };
}

function ruleStep(s: Sheet): string[] {
  const place = pondBox(s);
  const pond = s.use("pond", pondItem, { fill: START, ...propsOf(place) });
  const [num, gap] = [textHeight(s, "number"), tightOf(s)];
  const middle = (place.x0 + place.x1) / 2;
  s.num(middle, place.y0 - gap - num / 2, NEXT * FISH, { unit: fishUnit(s), digits: 0, tone: "two", at: GROW_AT });
  s.cue(pond, "fill", NEXT, GROW_AT, GROW_OVER);
  const room = frameOf(s, SIDE.wide, SIDE.narrow);
  const rows = s.narrow ? RULE_ROWS.narrow : RULE_ROWS.wide;
  const at = (fx: number, fy: number) => inBox(room, fx, fy);
  // the record of the rule, set as a formula: each part in the colour of what it stands for
  const [fx, fy] = at(0.5, rows.formula);
  const formula = s.formula(() => `${inColour(tonal("two"), "r")}\\cdot ${inColour(tonal("one"), "x")}\\cdot ${inColour(tonal("muted"), "(1-x)")}`, fx, fy, { chars: FORMULA_CHARS.rule, rows: 1 });
  // the three parts: the setting as a number, the share and the room that is left as two bars of one pond's height
  const height = (room.y1 - room.y0) * rows.bars;
  const base = at(0, rows.base)[1];
  const [rx, ry] = at(RULE_PARTS[0], rows.setting);
  const setting = s.lit(rx, ry, `r = ${plain(CALM)}`, { tone: "two", align: "center" });
  const [takenX, freeX] = [at(RULE_PARTS[1], 0)[0], at(RULE_PARTS[2], 0)[0]];
  const width = textHeight(s, "number") * 1.4;
  const taken = s.bar(takenX, base, START * height, width, { tone: "one" });
  const free = s.bar(freeX, base, (1 - START) * height, width, { tone: "muted" });
  // the number of each bar stands right of it, so the tie that comes down to the bar from its part of the formula crosses no number
  const beside = (x: number): number => x + width / 2 + gap + widthOf(s, plain(START), "number") / 2;
  s.num(beside(takenX), base + (START * height) / 2, START, { tone: "one", digits: 1 });
  s.num(beside(freeX), base + ((1 - START) * height) / 2, 1 - START, { tone: "muted", digits: 1 });
  // each part of the record is tied to what it stands for
  const spots = partsOf(s, formula);
  s.tie(formula, spots.r, setting, [rx, ry], { tone: "two" });
  s.tie(formula, spots.x, taken, [takenX, base + (START * height) / 2], { tone: "one" });
  s.tie(formula, spots.free, free, [freeX, base + ((1 - START) * height) / 2], { tone: "muted" });
  // the calculation, which comes in with the new share of the pond
  const [calcX, calcY] = at(0.5, rows.calc);
  s.formula(() => `${plain(CALM)}\\times ${plain(START)}\\times ${plain(1 - START)}=${plain(NEXT)}`, calcX, calcY, { chars: FORMULA_CHARS.calc, rows: 1, px: TEXT_SIZES.number }, { at: CALC_AT });
  return [formula, pond, taken, free];
}

// --- step 4, repeat ---

/** the calculation of the year `n`: the rule applied to the year before, or the start */
function recordTex(n: number): string {
  if (n <= 0) return `x=${plain(START)}`;
  const before = CHAIN[n - 1];
  return `${plain(CALM)}\\times ${plainTo(before, 3)}\\times ${plainTo(1 - before, 3)}=${plainTo(CHAIN[n], 3)}`;
}

/** the two ends and the middle of an arrow that runs beside the line from one point to the next, to its lower right, and stops short of both points */
function arrowBetween(s: Sheet, a: [number, number], b: [number, number]): [[number, number], [number, number], [number, number]] {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uy] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  const [beside, inset] = [unitsOf(s.narrow, ARROW_BESIDE_PX), unitsOf(s.narrow, ARROW_INSET_PX)];
  const shift: [number, number] = [uy * beside, -ux * beside];
  const from: [number, number] = [a[0] + shift[0] + ux * inset, a[1] + shift[1] + uy * inset];
  const to: [number, number] = [b[0] + shift[0] - ux * inset, b[1] + shift[1] - uy * inset];
  return [from, to, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]];
}

function repeat(s: Sheet): string[] {
  const place = pondBox(s);
  const pond = s.use("pond", pondItem, { fill: START, ...propsOf(place) });
  const box = frameOf(s, CHAIN_FRAME.wide, CHAIN_FRAME.narrow, true);
  const axes = s.graph(box, CHAIN_YEARS, { vertical: "axis.share", time: "axis.year" });
  const chain = s.own("chain", chainItem, { count: PRESSES_AT_START, ...propsOf(box) });
  const [lab, gap] = [textHeight(s, "label"), gapOf(s)];
  // the level the chain closes in on: a line across the graph and its number, which come in with the press that reaches it
  const level = mapIn(box, CHAIN_YEARS, 0, REST)[1];
  const line = s.frame(box.x0, level, box.x1, level, { tone: "muted", off: true });
  const name = s.label("rest.level", box.x1 - tightOf(s), level + tightOf(s) + lab / 2, { align: "right", tone: "muted", off: true });
  // the arrow from the first year to the second, with the name of the rule right of it; both come in with the first press
  const [arrowFrom, arrowTo, mid] = arrowBetween(s, mapIn(box, CHAIN_YEARS, 0, CHAIN[0]), mapIn(box, CHAIN_YEARS, 1, CHAIN[1]));
  const arrow = s.own("arrow", arrowOf(tonal("ink"), 1.5), { x0: arrowFrom[0], y0: arrowFrom[1], x1: arrowTo[0], y1: arrowTo[1] }, { off: true });
  // the name stands right of the middle of the arrow, clear of its upper half, which leans right
  const lean = (lab / 2) * ((arrowTo[0] - arrowFrom[0]) / (arrowTo[1] - arrowFrom[1]));
  const label = s.label("map.name", mid[0] + lean + gap, mid[1], { align: "left", tone: "ink", off: true });
  // the calculation of the year just made, which follows the chain
  const spot = frameOf(s, RECORD_AT.wide, RECORD_AT.narrow);
  s.record((value) => recordTex(Math.round(value)), PRESSES_AT_START, (read) => read.value(chain, "count"), (spot.x0 + spot.x1) / 2, (spot.y0 + spot.y1) / 2, { chars: FORMULA_CHARS.record, rows: 1, px: TEXT_SIZES.number });
  s.act("year", (value) => {
    const n = Math.min(MOST_PRESSES, Math.max(0, Math.round(value)));
    const [levelShown, arrowShown] = [n >= LEVEL_FROM ? 1 : 0, n >= 1 ? 1 : 0];
    return {
      [pond]: { fill: CHAIN[n] },
      [chain]: { count: n },
      [line]: { alpha: levelShown },
      [name]: { alpha: levelShown },
      [arrow]: { alpha: arrowShown },
      [label]: { alpha: arrowShown },
    };
  });
  return [pond, chain, axes];
}

export const OPEN: Plan[] = [
  { id: "may", layout: "pair", build: may },
  { id: "fish", layout: "pair", build: fish },
  { id: "rule", layout: "pair", build: ruleStep },
  { id: "repeat", layout: "pair", acts: ["year"], build: repeat },
];
