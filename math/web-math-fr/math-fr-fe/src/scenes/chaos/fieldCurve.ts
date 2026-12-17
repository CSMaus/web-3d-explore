import { LABEL_GAP, PLATE_GAP, RULE_CHARS, TITLES, TWO_HOURS, chartOf, endLetterOf, fractionOf, heightOf, middleOf, nameGap, panelsOf, ruleTex, strokeAt } from "@/scenes/chaos/fieldKit";
import { TEXT_SIZES } from "@/scenes/stage/frames";
import { LINE_STEP } from "@/scenes/stage/place";
import { layOf } from "@/scenes/stage/sheet";
import type { Box, Lay, Plan, Sheet } from "@/scenes/stage/sheet";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { inColour } from "@/scenes/stage/tex";
import { HALF_HOURS, HIGH, LOW, slopeOf, solutionAt } from "@/systems/equation";

/**
 * steps 6 and 7 of the page on the differential equation (solution, piece): the curve of the solution with a point the reader drags along it and the two
 * numbers that stay equal, the slope of its tangent and -0.8 of its height, and the two short pieces the equation gives at 10 units and at 5 before any solution
 */

// the curve of the solution from the start of 10, and the step of the difference that reads its slope
const fromTen = (t: number): number => solutionAt(HIGH, t);
const SLOPE_STEP = 1e-4;
const slopeAtMoment = (t: number): number => (fromTen(t + SLOPE_STEP) - fromTen(t - SLOPE_STEP)) / (2 * SLOPE_STEP);
// the share of the width of its graph the tangent reaches on each side of the point
const TANGENT_SHARE = 0.15;
// the digits of the two numbers of the panel
const DIGITS = 2;
// the width of the head formula in glyphs of its text; the rows of the equation, the height of a row of formula in heights of its text, and the rows the words of the
// first number are set in on a wide stage
const HEAD_CHARS = 6;
const FORMULA_ROWS = 2;
const ROW_HEIGHT = 1.2;
const NAME_ROWS = 2;
// the moment the point of the piece step stands at, in hours, and half the length of a piece, in stage units, on a wide stage and on a phone: the pieces stand right
// of the name of the vertical axis
const PIECE_AT = 1.2;
const PIECE_HALF = { wide: 6, narrow: 6 };
const PIECE_WEIGHT = 2;
// the time the point starts at, in hours: the amount is 5 there, and the slope -4
const START_AT = HALF_HOURS;

/** the graph a step lets the reader drag a point along: its plot on a stage and the range it stands for */
const DRAGGED: Record<string, (lay: Lay) => { box: Box; spec: typeof TWO_HOURS }> = {
  solution: (lay) => ({ box: panelsOf(lay).chart, spec: TWO_HOURS }),
};

/** the moment that a point of the stage at x is over on the graph of a step the reader drags along, kept inside the graph */
export function momentAt(step: string, x: number, narrow: boolean): number {
  const graph = DRAGGED[step]?.(layOf(narrow));
  if (!graph) return 0;
  const [from, to] = [graph.spec.xMin ?? 0, graph.spec.xMax];
  return Math.max(from, Math.min(to, from + ((x - graph.box.x0) / (graph.box.x1 - graph.box.x0)) * (to - from)));
}

// the number of steps of the slider that stands for dragging the point, for a reader with no pointer: it runs over the whole graph
const SLIDER_STEPS = 200;

/** the range of the slider that does what dragging the point does */
export function dragRange(): { min: number; max: number; step: number } {
  const [min, max] = [TWO_HOURS.xMin ?? 0, TWO_HOURS.xMax];
  return { min, max, step: (max - min) / SLIDER_STEPS };
}

// --- step 6, solution ---

function solution(s: Sheet): string[] {
  const { chart: box, side } = panelsOf(s.lay);
  const axes = s.graph(box, TWO_HOURS, TITLES);
  const curve = s.curve(box, TWO_HOURS, fromTen, { tone: "one" });
  const point = s.moving(box, TWO_HOURS, fromTen, axes, { act: "solution", from: START_AT }, { half: TANGENT_SHARE * (box.x1 - box.x0) });
  const [lab, num] = [heightOf(s, "label"), heightOf(s, "number")];
  const formulaH = FORMULA_ROWS * ROW_HEIGHT * heightOf(s, "main");
  // the panel is three rows, laid in the middle of the panel from the top down, each a plate apart from the one over it: the words of the first number and the record of the
  // second over their numbers, the two numbers with the equals sign between them, and the equation, whose fraction and last letter stand under the two numbers, so the
  // two ties are short and straight. the words are in two lines on a wide stage, where the panel is narrow, and in one on a phone
  const rows = s.narrow ? 1 : NAME_ROWS;
  const headH = lab + (rows - 1) * lab * LINE_STEP;
  // the words and the sign between the numbers are labels, which the builder fades when they stand nearer than the clear space: on a wide stage, where the words stand
  // over a sign they share the width with, the gap between the rows is a plate wider
  const headGap = s.narrow ? LABEL_GAP : LABEL_GAP + PLATE_GAP;
  const used = headH + headGap + num + PLATE_GAP + formulaH;
  const [cx, cy] = middleOf(side);
  const top = cy + used / 2;
  const [headAt, valueAt] = [top - headH / 2, top - headH - headGap - num / 2];
  const formulaAt = top - headH - headGap - num - PLATE_GAP - formulaH / 2;
  const formula = s.formula(ruleTex, cx, formulaAt, { chars: RULE_CHARS, rows: FORMULA_ROWS });
  const [first, last] = [fractionOf(s, formula).top[0], endLetterOf(s, formula)[0]];
  s.caption("slope.name", first, headAt, rows);
  const number1 = s.num(first, valueAt, slopeAtMoment(START_AT), { align: "center", tone: "two", digits: DIGITS, solo: true });
  s.link(number1, "value", (read) => slopeAtMoment(point.moment(read)));
  s.lit((first + last) / 2, valueAt, "=", { align: "center", tone: "ink", role: "number" });
  s.formula(() => `-0.8\\cdot ${inColour(ROLE_TONES.one, "x")}`, last, headAt, { chars: HEAD_CHARS, rows: 1, px: TEXT_SIZES.number });
  const number2 = s.num(last, valueAt, slopeOf(fromTen(START_AT)), { align: "center", tone: "two", digits: DIGITS, solo: true });
  s.link(number2, "value", (read) => slopeOf(fromTen(point.moment(read))));
  // the fraction of the equation is tied to the first number, the letter at its end to the second
  s.tie(formula, fractionOf(s, formula).top, number1, [first, valueAt - num / 2], { tone: "two" });
  s.tie(formula, endLetterOf(s, formula), number2, [last, valueAt - num / 2], { tone: "two" });
  return [axes, curve, point.dot, point.line];
}

// --- step 7, piece ---

function piece(s: Sheet): string[] {
  const c = chartOf(s.lay.chartF, TWO_HOURS);
  const axes = s.graph(c.box, TWO_HOURS, TITLES);
  const [gap, half] = [nameGap(s), s.narrow ? PIECE_HALF.narrow : PIECE_HALF.wide];
  const pieces = [HIGH, LOW].map((amount) => {
    const [from, to] = strokeAt(c, PIECE_AT, amount, slopeOf(amount), half);
    const stroke = s.seg(from[0], from[1], to[0], to[1], { tone: "two", weight: PIECE_WEIGHT });
    const at = c.at(PIECE_AT, amount);
    s.dot(at[0], at[1], { tone: "one" });
    s.num(to[0] + gap, to[1], slopeOf(amount), { align: "left", tone: "two", digits: 1 });
    return stroke;
  });
  return [axes, ...pieces];
}

export const SOLVE: Plan[] = [
  { id: "solution", layout: "pair", acts: ["solution"], build: solution },
  { id: "piece", layout: "pair", build: piece },
];

/** the value each act of these steps starts at */
export const SOLVE_START: Record<string, number> = { solution: START_AT };
