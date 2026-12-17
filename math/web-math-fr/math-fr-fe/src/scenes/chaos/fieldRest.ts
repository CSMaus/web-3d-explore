import { strokesOver } from "@/scenes/chaos/fieldField";
import { PLATE_GAP, TALL_GRAPH_SPLIT, TITLES, TWO_HOURS, chartOf, heightOf, middleOf, nameGap, panelsOf, widthOf } from "@/scenes/chaos/fieldKit";
import { TEXT_SIZES, unitsOf } from "@/scenes/stage/frames";
import { segmentOf } from "@/scenes/stage/items";
import { MORPH, curveOf, propsOf } from "@/scenes/stage/parts";
import { LINE_STEP } from "@/scenes/stage/place";
import { plain } from "@/scenes/stage/plain";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { splitEven } from "@/scenes/stage/sheet";
import type { Plan, Sheet } from "@/scenes/stage/sheet";
import { inColour } from "@/scenes/stage/tex";
import type { Items, Read } from "@/scenes/stage/types";
import { DRIP, DRIP_STARTS, HALF_HOURS, HIGH, RATE, REST, dripAt, dripSlope, slopeOf, solutionAt } from "@/systems/equation";

/**
 * steps 10 and 11 of the page on the differential equation (half, drip): the curve of the solution with the two equal spans of time in which the amount falls
 * to half, and the equation with the drip, whose field has a level where the pieces lie flat and every curve comes to it
 */

// the curve of the solution from the start of 10, and the halvings the step half marks: the moment and the amount of each, from the start
const fromTen = (t: number): number => solutionAt(HIGH, t);
const HALVINGS = [0, 1, 2];
const marks = HALVINGS.map((k) => ({ t: k * HALF_HOURS, v: HIGH / 2 ** k }));
const MARK_SIZE = 4;
const GUIDE_WEIGHT = 1;
// the brackets over the time axis: their height over the axis, in stage units, and the length of the ticks at their ends
const BRACKET_LIFT = 1.4;
const TICK_HALF = 0.6;
const BRACKET_WEIGHT = 1;

// --- step 10, half ---

function half(s: Sheet): string[] {
  const c = chartOf(s.lay.chartF, TWO_HOURS);
  const axes = s.graph(c.box, TWO_HOURS, TITLES);
  const curve = s.curve(c.box, TWO_HOURS, fromTen, { tone: "one" });
  const label = heightOf(s, "label");
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  const dots = marks.map(({ t, v }, k) => {
    const at = c.at(t, v);
    const dot = s.dot(at[0], at[1], { tone: "one", size: MARK_SIZE });
    if (k > 0) {
      // the guide from a mark down to the time axis, and the amount written over the mark, right of its guide
      s.seg(at[0], at[1], at[0], c.box.y0, { tone: "muted", weight: GUIDE_WEIGHT });
      s.num(at[0] + gap, at[1] + num / 2 + gap, v, { align: "left", tone: "ink" });
    }
    return dot;
  });
  // the two equal spans of time, as brackets over the time axis with their length written over them; on a phone they stand a number higher, so they are clear of the
  // axis and of the ticks of its numbers
  const y = c.box.y0 + BRACKET_LIFT + (s.narrow ? num : 0);
  for (const [from, to] of [[marks[0], marks[1]], [marks[1], marks[2]]]) {
    const [a, b] = [c.at(from.t, 0)[0], c.at(to.t, 0)[0]];
    s.seg(a, y, b, y, { tone: "ink", weight: BRACKET_WEIGHT });
    for (const x of [a, b]) s.seg(x, y - TICK_HALF, x, y + TICK_HALF, { tone: "ink", weight: BRACKET_WEIGHT });
    s.label("half.span", (a + b) / 2, y + TICK_HALF + PLATE_GAP + label / 2, { align: "center", tone: "ink" });
  }
  return [axes, curve, ...dots];
}

// --- step 11, drip ---

// the switch of the drip: 0 is the field of the step before, on is the field of the equation with the drip
const ON = 1;
const WORDS_ROWS = 2;
const REST_WEIGHT = 1;
const CURVE_WEIGHT = 2;
// the rows of the record of the equation, and of the calculation under it, and the width of each in glyphs of its text
const EQUATION = { rows: 2, chars: 15 };
const CALCULATION = { rows: 1, chars: 12 };
const ROW_HEIGHT = 1.2;
// the clear space over the equation, from the top of the panel, in stage units
const TOP_GAP = 1;

/** the equation of the step, with the new term when the drip is on: the derivative in the colour of a speed, the amount in the colour of a quantity */
const dripTex = (on: boolean): string =>
  `\\frac{${inColour(ROLE_TONES.two, "dx")}}{${inColour(ROLE_TONES.two, "dt")}}=${on ? inColour(ROLE_TONES.sky, plain(DRIP)) : ""}-0.8\\cdot ${inColour(ROLE_TONES.one, "x")}`;

/** the calculation at the level: the income minus the loss, which is zero; without the drip, the loss alone */
const levelTex = (on: boolean): string =>
  on
    ? `${inColour(ROLE_TONES.sky, plain(DRIP))}-${plain(RATE)}\\times ${inColour(ROLE_TONES.one, plain(REST))}=${plain(dripSlope(REST))}`
    : `-${plain(RATE)}\\times ${inColour(ROLE_TONES.one, plain(REST))}=${plain(slopeOf(REST))}`;

/** the curve of a start with the drip off and on, one item that the `mix` of the act turns from the first into the second */
const curveFrom = (start: number) => curveOf(TWO_HOURS, [(t) => solutionAt(start, t), (t) => dripAt(start, t)], ROLE_TONES.one, CURVE_WEIGHT);

function drip(s: Sheet): string[] {
  const { chart, side } = panelsOf(s.lay, TALL_GRAPH_SPLIT);
  const [label, gap] = [heightOf(s, "label"), nameGap(s)];
  // the name of the level stands right of the graph, at the height of the level, in two lines; the graph gives that room up
  const words = splitEven(s.book.word("rest.line"), WORDS_ROWS);
  const room = Math.max(...words.map((line) => widthOf(s, line, "label"))) + gap;
  const box = { ...chart, x1: chart.x1 - room };
  const c = chartOf(box, TWO_HOURS);
  const axes = s.graph(box, TWO_HOURS, TITLES);
  const strokes = strokesOver(s, c, { mix: ON });
  const curves = DRIP_STARTS.map((start, k) => s.own(`drip_${k}`, curveFrom(start), { ...propsOf(box), upTo: TWO_HOURS.xMax, mix: MORPH }));
  const level = c.at(0, REST)[1];
  const rest = s.own("rest", segmentOf(ROLE_TONES.ink, REST_WEIGHT), { x0: box.x0, y0: level, x1: box.x1, y1: level, draw: 1 }, { off: true });
  const name = s.caption("rest.line", box.x1 + gap + (room - gap) / 2, level + ((words.length - 1) / 2) * label * LINE_STEP, WORDS_ROWS, { tone: "ink", off: true });
  s.act("drip", (value) => ({
    [strokes]: { mix: value },
    ...Object.fromEntries(curves.map((curve) => [curve, { mix: value * MORPH }])),
    [rest]: { alpha: value },
    [name]: { alpha: value },
  }));
  // the equation and the calculation at the level follow the switch through the curve of the picture
  const switchOf = (read: Read<Items>): number => read.value(curves[0], "mix") / MORPH;
  const [x] = middleOf(side);
  // on a phone the calculation is set in the size of a number, so the two records leave the graph above them a plot of more than a third of the picture
  const calcPx = s.narrow ? TEXT_SIZES.number : TEXT_SIZES.main;
  const eqH = EQUATION.rows * ROW_HEIGHT * heightOf(s, "main");
  const calcH = CALCULATION.rows * ROW_HEIGHT * unitsOf(s.narrow, calcPx);
  const eqY = side.y1 - TOP_GAP - eqH / 2;
  const calcY = eqY - eqH / 2 - PLATE_GAP - calcH / 2;
  s.record((value) => dripTex(value > ON / 2), ON, switchOf, x, eqY, EQUATION);
  s.record((value) => levelTex(value > ON / 2), ON, switchOf, x, calcY, { ...CALCULATION, px: calcPx });
  return [axes, rest, ...curves];
}

export const REST_PLANS: Plan[] = [
  { id: "half", layout: "pair", build: half },
  { id: "drip", layout: "pair", acts: ["drip"], build: drip },
];

/** the value each act of these steps starts at: the drip is on when the step is entered */
export const REST_START: Record<string, number> = { drip: ON };
