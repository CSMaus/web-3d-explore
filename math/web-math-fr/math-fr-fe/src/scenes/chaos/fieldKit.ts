import { TEXT_SIZES, frameBox, graphEdge, unitPx, unitsOf } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { numberOf } from "@/scenes/stage/items";
import { mapIn } from "@/scenes/stage/parts";
import type { AxesSpec } from "@/scenes/stage/parts";
import { decimalOf } from "@/scenes/stage/plain";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import type { Box, Lay, Sheet } from "@/scenes/stage/sheet";
import { inColour } from "@/scenes/stage/tex";
import { HOUR } from "@/systems/equation";

/**
 * what the steps of the page on the differential equation share and the shared builder does not know: the ranges of its two graphs, a chart (a box of
 * the stage with the range it stands for), the units written after a number, the equation as a formula and the sizes of a few parts of the picture. the
 * sizes of text, the colours and the places of labels are the shared builder's
 */

/** the titles of the axes of a graph of the amount */
export const TITLES = { vertical: "axis.amount", time: "axis.time" } as const;

/** the label ids of the units written after a number on the picture: their texts stand in the file of the page, in each language */
export const UNIT_IDS = { perHour: "unit.perHour" } as const;

/** the approved text of a unit in the language of the page, asked for as a label so the check of the labels of a step sees it */
export function unitOf(s: Sheet, unit: keyof typeof UNIT_IDS): string {
  const id = UNIT_IDS[unit];
  s.book.words.add(id);
  s.words.add(id);
  return s.book.word(id);
}

// the highest amount a graph holds, a little over the start of 10
const AMOUNT_TOP = 11;

/** the graph of the steps that count the first hour (naive, quarters, finer): a little over an hour, so the pieces of a quarter of an hour are wide */
export const FIRST_HOUR: AxesSpec = { xMax: 1.25, yMin: 0, yMax: AMOUNT_TOP, xTicks: [0.25, 0.5, 0.75, HOUR], yTicks: [5, 10] };
/** the graph of the steps after them: two hours, so the amount can be halved twice and the curves of the drip come near their level */
export const TWO_HOURS: AxesSpec = { xMax: 2, yMin: 0, yMax: AMOUNT_TOP, xTicks: [0.5, HOUR, 1.5, 2], yTicks: [5, 10] };

/** the graph of the step starts: the same two hours, with the amounts of its curves written at the axis, so every curve is named where it starts */
export const STARTS_AXES: AxesSpec = { ...TWO_HOURS, yTicks: [2, 4, 8, 10] };

/** the clear space between two texts one over the other, from the edge of one to the edge of the other, in stage units: two margins of plate and the space kept between plates */
export const PLATE_GAP = 2.4;

/** the clear space between two labels one over the other, from the text of one to the text of the other: the shared builder fades two labels nearer than that */
export const LABEL_GAP = 5;

/** a box of the stage with the range it stands for: where a moment and an amount stand in it */
export type Chart = { box: Box; spec: AxesSpec; at: (t: number, v: number) => Point };
export const chartOf = (box: Box, spec: AxesSpec): Chart => ({ box, spec, at: (t, v) => mapIn(box, spec, t, v) });

/** the middle of a box */
export const middleOf = (box: Box): Point => [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];

/** a box split in two: the top part is this tall, and the rest is under it */
export const splitDown = (box: Box, top: number): [Box, Box] => [{ ...box, y0: box.y1 - top }, { ...box, y1: box.y1 - top }];

/** the point a given distance from a point towards another */
export function towards(from: Point, to: Point, distance: number): Point {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(dx, dy) || 1;
  return [from[0] + (dx / length) * distance, from[1] + (dy / length) * distance];
}

/** the height in stage units of a text of this kind on this sheet's stage */
export const heightOf = (s: Sheet, kind: keyof typeof TEXT_SIZES): number => unitsOf(s.narrow, TEXT_SIZES[kind]);

// the width of a glyph of text in heights of its text
const GLYPH = 0.6;

/** about how wide, in stage units on this sheet's stage, a text of this kind is */
export const widthOf = (s: Sheet, text: string, kind: keyof typeof TEXT_SIZES): number => (text.length * GLYPH * TEXT_SIZES[kind]) / unitPx(s.narrow);

// the gap between a thing and the text that names it, in pixels: wider than a dot, so the plate of the text never covers it
const NAME_GAP_PX = 10;

/** the gap between a thing and the text that names it, in stage units on this sheet's stage */
export const nameGap = (s: Sheet): number => unitsOf(s.narrow, NAME_GAP_PX);

// where the parts of a formula stand, in heights of its text, from the left or the right edge of its box: the middle of a fraction at the left end, the middle of
// its numerator and denominator over and under it, the middle of the letter at the right end (worked out from the metrics of the font of the formula, which sets it
// 1.21 times the text it stands in)
export const FRACTION_LEFT = 0.8;
const FRACTION_RISE = 0.62;
const LETTER_FROM_END = 0.35;
const LETTER_RISE = 0.05;

/** the places of the numerator and the denominator of a fraction at the left end of a formula that stands in a pose, for the ties that join them to what they stand for */
export function fractionOf(s: Sheet, formula: string, px: number = TEXT_SIZES.main): { top: Point; bottom: Point } {
  const [x, y, w] = [Number(s.pose[formula].x), Number(s.pose[formula].y), Number(s.pose[formula].w)];
  const em = unitsOf(s.narrow, px);
  const centre = x - w / 2 + FRACTION_LEFT * em;
  return { top: [centre, y + FRACTION_RISE * em], bottom: [centre, y - FRACTION_RISE * em] };
}

/** the place of the letter at the right end of a formula that stands in a pose */
export function endLetterOf(s: Sheet, formula: string, px: number = TEXT_SIZES.main): Point {
  const [x, y, w] = [Number(s.pose[formula].x), Number(s.pose[formula].y), Number(s.pose[formula].w)];
  const em = unitsOf(s.narrow, px);
  return [x + w / 2 - LETTER_FROM_END * em, y + LETTER_RISE * em];
}

// the digits of a number that keeps its last zero
const FIXED_DIGITS = 2;

/** a number written with two digits after the decimal sign of the page, 4,10 and not 4,1: the amount after the hour of quarters is written so */
export const fixedNumber = (tone: Tone, align: CanvasTextAlign) => numberOf(ROLE_TONES[tone], align, (v: number) => v.toFixed(FIXED_DIGITS).replace(".", decimalOf()));

// the frames of the field, in percent, of the steps that have a panel beside the graph (under it on a phone): on a phone the graph is lower than the shared one, so a
// record of two rows and a calculation stand under it
const NARROW_SPLIT: { chart: Frame; side: Frame } = { chart: [4, 96, 1.5, 58], side: [4, 96, 60, 99] };
/** the same for a step whose panel is a little lower (the drip): the graph keeps more than a third of the height of the picture in its plot, and the panel is the two records */
export const TALL_GRAPH_SPLIT: { chart: Frame; side: Frame } = { chart: [4, 96, 1.5, 66], side: [4, 96, 67.5, 99] };

/** the plot and the panel of a step that has both: the shared boxes on a wide stage, a lower graph and a taller panel on a phone */
export function panelsOf(lay: Lay, split: { chart: Frame; side: Frame } = NARROW_SPLIT): { chart: Box; side: Box } {
  if (!lay.narrow) return { chart: lay.chart, side: lay.side };
  return { chart: frameBox(true, split.chart, graphEdge(true)), side: frameBox(true, split.side) };
}

/** the ends of a short stroke centred at a moment and an amount of a chart, along the slope given, in stage units; `half` is half its length */
export function strokeAt(c: Chart, t: number, v: number, slope: number, half: number): [Point, Point] {
  const [x, y] = c.at(t, v);
  const [sx, sy] = [(c.box.x1 - c.box.x0) / (c.spec.xMax - (c.spec.xMin ?? 0)), (c.box.y1 - c.box.y0) / (c.spec.yMax - c.spec.yMin)];
  const length = Math.hypot(sx, sy * slope) || 1;
  const [ux, uy] = [sx / length, (sy * slope) / length];
  return [[x - ux * half, y - uy * half], [x + ux * half, y + uy * half]];
}

/** the equation as a formula: the derivative in the colour of a speed, the amount in the colour of a quantity */
export const ruleTex = (): string => `\\frac{${inColour(ROLE_TONES.two, "dx")}}{${inColour(ROLE_TONES.two, "dt")}}=-0.8\\cdot ${inColour(ROLE_TONES.one, "x")}`;
/** the equation with its minus sign in the colour of a speed, the colour of the arrow whose direction the sign stands for */
export const ruleSignedTex = (): string =>
  `\\frac{${inColour(ROLE_TONES.two, "dx")}}{${inColour(ROLE_TONES.two, "dt")}}=${inColour(ROLE_TONES.two, "-")}0.8\\cdot ${inColour(ROLE_TONES.one, "x")}`;
/** the width of the equation in glyphs of its text */
export const RULE_CHARS = 13;
/** the width of a glyph of a formula in heights of its text, as the builder takes it: a formula of `chars` glyphs is `chars` times this wide */
export const FORMULA_GLYPH = 0.5;
