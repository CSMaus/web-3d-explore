import { FIRST_HOUR, PLATE_GAP, RULE_CHARS, TITLES, chartOf, fixedNumber, heightOf, middleOf, nameGap, ruleTex, widthOf } from "@/scenes/chaos/fieldKit";
import type { Chart } from "@/scenes/chaos/fieldKit";
import { sLine } from "@/scenes/kit";
import { TEXT_SIZES } from "@/scenes/stage/frames";
import { segmentOf } from "@/scenes/stage/items";
import { textMark } from "@/scenes/stage/parts";
import { plate, roomOf } from "@/scenes/stage/place";
import { plain, plainTo } from "@/scenes/stage/plain";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import type { Plan, Sheet } from "@/scenes/stage/sheet";
import { inColour } from "@/scenes/stage/tex";
import { sizeOf } from "@/scenes/stage/type";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { FIVE_MINUTES, FIVE_WALK, HIGH, HOUR, QUARTER, QUARTER_WALK, RATE, TRUE_HOUR, guessAt, slopeOf, solutionAt, speedOf } from "@/systems/equation";

/**
 * steps 3 to 5 of the page on the differential equation (naive, quarters, finer): the straight line of the first forecast tested by the equation at one point, the
 * count that takes the speed afresh every quarter of an hour, and the count by five minutes that comes to the curve of the solution. the three share one
 * graph, of a little over an hour
 */

// the width of the calculation 0.8 x 8 = 6.4 in glyphs of its text, and the rows of the small equation in the corner of the panel
const CALC_CHARS = 9;
const CORNER_ROWS = 2;
// the pair of numbers stands this far under the top of the graph, in stage units, which keeps it a clear space from the name of the vertical axis
const PAIR_TOP = 4.2;
// the places of the four texts of the point of the step naive: the words of the first pair and its number, the words of the second pair and its number
type Spots = [[number, number], [number, number], [number, number], [number, number]];
// the clear spaces of the wide stage, in stage units: from the point to the pair that stands right of it, between the words of a pair and its number, and from the line to
// a row of text
const POINT_CLEAR = 5;
const PAIR_CLEAR = 4;
const LINE_CLEAR = 1.5;
// the digits the slopes of the pieces are written with
const SLOPE_DIGITS = 1;
// the weight of the lines of the forecast, of the pieces of the counts and of the strike through the number of the line
const GUESS_WEIGHT = 2;
const PIECE_WEIGHT = 2;
const STRIKE_WEIGHT = 1;
// the size of the dots of the vertices of a count, and the clear space from the end of a line to the text it leads to, in stage units
const VERTEX_SIZE = 3;
const NUMBER_CLEAR = 1.8;
// the curve of the exact answer of the step finer, from the start of 10; before the button it is a speck at its start, so it always has a frame
const exact = (t: number): number => solutionAt(HIGH, t);
const LEAST_CURVE = 0.02;

type Struck = "x" | "y" | "value";

/** a number with a stroke through it, as a custom item: the text and the stroke are one item, which declares the box of the text */
const struckNumber = (tone: Tone, digits: number): CustomItem<Struck> => ({
  kind: "custom",
  props: ["x", "y", "value"],
  draw: ({ pen, st }: Ctx, p: Record<Struck, number>) => {
    const [text, size] = [plainTo(p.value, digits), sizeOf(st, "number")];
    const wide = roomOf(pen, st, text, size).w;
    // the text stands on a plate of the ground, as a plated text does, and the stroke goes over it
    plate(pen, st, text, p.x, p.y, "center", size, ROLE_TONES[tone]());
    sLine(pen, st, [[p.x - wide / 2, p.y], [p.x + wide / 2, p.y]], ROLE_TONES.muted(), STRIKE_WEIGHT);
  },
  marks: (ctx: Ctx, p: Record<Struck, number>) => [textMark(ctx, plainTo(p.value, digits), p.x, p.y, "center")],
});

const chartOfStep = (s: Sheet): { c: Chart; axes: string } => {
  const c = chartOf(s.lay.chart, FIRST_HOUR);
  return { c, axes: s.graph(c.box, FIRST_HOUR, TITLES) };
};

/** the straight line of the first forecast, from the start of 10 to the end of the hour; the same look on the steps that show it */
function guessLine(s: Sheet, c: Chart, o: { side?: number } = {}): string {
  const [from, to] = [c.at(0, HIGH), c.at(HOUR, guessAt(HOUR))];
  return s.seg(from[0], from[1], to[0], to[1], { tone: "sky", weight: GUESS_WEIGHT, ...o });
}

// --- step 3, naive ---

function naive(s: Sheet): string[] {
  const { c, axes } = chartOfStep(s);
  const line = guessLine(s, c);
  const at = c.at(QUARTER, guessAt(QUARTER));
  const dot = s.dot(at[0], at[1], { tone: "one" });
  // the two numbers of the point: what the equation asks, and what the line has, struck out, each with its words
  const [label, number] = [heightOf(s, "label"), heightOf(s, "number")];
  const [asks, has] = [slopeOf(guessAt(QUARTER)), -speedOf(HIGH)];
  const [wantsWidth, hasWidth] = [widthOf(s, s.book.word("rule.wants"), "label"), widthOf(s, s.book.word("line.has"), "label")];
  const [asksWidth, hasNumberWidth] = [widthOf(s, plainTo(asks, SLOPE_DIGITS), "number"), widthOf(s, plainTo(has, SLOPE_DIGITS), "number")];
  // a phone: one column at the right edge of the graph, each number under its words, in the free corner over the line, which runs down to the right
  const narrowColumn = (): Spots => {
    const right = c.box.x1;
    const rows: number[] = [];
    let cursor = c.box.y1 - PAIR_TOP;
    for (const height of [label, number, label, number]) {
      rows.push(cursor - height / 2);
      cursor -= height + PLATE_GAP;
    }
    return [[right - wantsWidth / 2, rows[0]], [right - asksWidth / 2, rows[1]], [right - hasWidth / 2, rows[2]], [right - hasNumberWidth / 2, rows[3]]];
  };
  // a wide stage: the two pairs stand at the point itself, each its words and its number in one row. what the equation asks stands right of the point, over the line, which
  // runs down to the right; what the line has, struck out, stands under the line at the left, the row ending clear of the line, which is highest at its left end
  const lineAt = (x: number): number => {
    const moment = ((x - c.box.x0) / (c.box.x1 - c.box.x0)) * FIRST_HOUR.xMax;
    return c.at(moment, guessAt(moment))[1];
  };
  const nearPoint = (): Spots => {
    const firstLeft = at[0] + POINT_CLEAR;
    const firstRow = lineAt(firstLeft) + LINE_CLEAR + number / 2;
    const firstNumber = firstLeft + wantsWidth + PAIR_CLEAR + asksWidth / 2;
    const secondWidth = hasWidth + PAIR_CLEAR + hasNumberWidth;
    const secondLeft = c.box.x0 + PAIR_CLEAR;
    const secondRow = lineAt(secondLeft + secondWidth) - LINE_CLEAR - PLATE_GAP / 2 - number / 2;
    return [[firstLeft + wantsWidth / 2, firstRow], [firstNumber, firstRow], [secondLeft + hasWidth / 2, secondRow], [secondLeft + hasWidth + PAIR_CLEAR + hasNumberWidth / 2, secondRow]];
  };
  const [wantsAt, asksAt, hasAt, strikeAt] = s.narrow ? narrowColumn() : nearPoint();
  s.label("rule.wants", wantsAt[0], wantsAt[1], { align: "center", tone: "ink" });
  s.num(asksAt[0], asksAt[1], asks, { align: "center", tone: "two", digits: SLOPE_DIGITS });
  s.label("line.has", hasAt[0], hasAt[1], { align: "center", tone: "muted" });
  // the number of the line is struck out: it is drawn with its own stroke through it
  s.own("struck", struckNumber("sky", SLOPE_DIGITS), { x: strikeAt[0], y: strikeAt[1], value: has });
  // the calculation of the number the equation asks for, in the panel, and the equation in its corner on a wide stage
  const [x, y] = middleOf(s.lay.side);
  const seen = guessAt(QUARTER);
  s.formula(() => `${plain(RATE)}\\times ${inColour(ROLE_TONES.one, plain(seen))}=${inColour(ROLE_TONES.two, plain(speedOf(seen)))}`, x, y, { chars: CALC_CHARS });
  const corner = s.lay.side;
  s.formula(ruleTex, (corner.x0 + corner.x1) / 2, corner.y1 - (CORNER_ROWS * 1.2 * heightOf(s, "label")) / 2, { chars: RULE_CHARS, rows: CORNER_ROWS, px: TEXT_SIZES.label }, { side: 1, hide: s.narrow });
  return [axes, line, dot];
}

// --- step 4, quarters ---

const QUARTERS = QUARTER_WALK.length - 1;

function quarters(s: Sheet): string[] {
  const { c, axes } = chartOfStep(s);
  guessLine(s, c, { side: 1 });
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  const points = QUARTER_WALK.map((v, i) => c.at(i * QUARTER, v));
  // the amount at the start stands at once, as the number at the axis
  const start = s.dot(points[0][0], points[0][1], { tone: "one" });
  const piece = segmentOf(ROLE_TONES.two, PIECE_WEIGHT);
  const names: string[][] = QUARTER_WALK.slice(1).map((value, k) => {
    const [from, to] = [points[k], points[k + 1]];
    const seg = s.own("piece", piece, { x0: from[0], y0: from[1], x1: to[0], y1: to[1], draw: 1 }, { off: true });
    const dot = s.dot(to[0], to[1], { tone: "one", size: VERTEX_SIZE, trail: 0, off: true });
    // the last amount of the hour is written with two digits, 4,10; the others as they are
    const last = k === QUARTERS - 1;
    const figure = last
      ? s.own("fixed", fixedNumber("ink", "left"), { x: to[0] + gap, y: to[1] + num / 2 + gap, value }, { off: true })
      : s.num(to[0] + gap, to[1] + num / 2 + gap, value, { align: "left", tone: "ink", off: true });
    // the slope of a piece stands under it, centred, clear of the next piece and of the numbers
    const slope = s.num((from[0] + to[0]) / 2, Math.min(from[1], to[1]) - num / 2 - gap, slopeOf(QUARTER_WALK[k]), { align: "center", tone: "two", digits: SLOPE_DIGITS, off: true });
    return [seg, dot, figure, slope];
  });
  s.act("quarter", (taken) => Object.fromEntries(names.flatMap((group, k) => group.map((name) => [name, { alpha: taken > k ? 1 : 0 }]))));
  return [axes, start, ...names.flat()];
}

// --- step 5, finer ---

function finer(s: Sheet): string[] {
  const { c, axes } = chartOfStep(s);
  // the count by quarters stays as a side count, in the colour of a comparison, so its end of the hour is told from the end of the count by five minutes by its colour
  QUARTER_WALK.slice(1).forEach((v, k) => {
    const [from, to] = [c.at(k * QUARTER, QUARTER_WALK[k]), c.at((k + 1) * QUARTER, v)];
    s.seg(from[0], from[1], to[0], to[1], { tone: "sky", weight: PIECE_WEIGHT, side: 1 });
  });
  // the count by five minutes: twelve pieces
  const walk = FIVE_WALK.slice(1).map((v, k) => {
    const [from, to] = [c.at(k * FIVE_MINUTES, FIVE_WALK[k]), c.at((k + 1) * FIVE_MINUTES, v)];
    return s.seg(from[0], from[1], to[0], to[1], { tone: "two", weight: PIECE_WEIGHT });
  });
  const curve = s.curve(c.box, FIRST_HOUR, exact, { tone: "one", upTo: LEAST_CURVE });
  // the three ends of the hour, one under another by their value, each joined by a short line to its dot, the line and the number in the colour of the line the end is the
  // end of: the curve, the count by five minutes, the count by quarters; the amount of the curve comes in with it
  const [gap, num] = [nameGap(s), heightOf(s, "number")];
  const ends = [
    { value: TRUE_HOUR, tone: "one" as const, off: true },
    { value: FIVE_WALK[FIVE_WALK.length - 1], tone: "two" as const, off: false },
    { value: QUARTER_WALK[QUARTERS], tone: "sky" as const, off: false },
  ];
  const middle = c.at(HOUR, ends[1].value)[1];
  const shown: string[] = [];
  ends.forEach((end, k) => {
    const [x, y] = c.at(HOUR, end.value);
    const stand: [number, number] = [x + gap, middle + (1 - k) * (num + PLATE_GAP)];
    const o = { off: end.off };
    const dot = s.dot(x, y, { tone: end.tone, size: VERTEX_SIZE, trail: 0, ...o });
    const figure = s.own(`fixed${end.tone}`, fixedNumber(end.tone, "left"), { x: stand[0] + NUMBER_CLEAR, y: stand[1], value: end.value }, o);
    const lead = s.own(`lead${end.tone}`, segmentOf(ROLE_TONES[end.tone], STRIKE_WEIGHT), { x0: x, y0: y, x1: stand[0], y1: stand[1], draw: 1 }, o);
    if (end.off) shown.push(dot, figure, lead);
  });
  s.act("finer", (value) => ({
    [curve]: { upTo: LEAST_CURVE + (HOUR - LEAST_CURVE) * value },
    ...Object.fromEntries(shown.map((name) => [name, { alpha: value }])),
  }));
  return [axes, curve, ...walk];
}

export const GUESS: Plan[] = [
  { id: "naive", layout: "pair", build: naive },
  { id: "quarters", layout: "pair", acts: ["quarter"], build: quarters },
  { id: "finer", layout: "pair", acts: ["finer"], build: finer },
];
