import { ACT_RANGE } from "@/scenes/fractals/similarActs";
import { PER_LEVEL, heightOf, kochOf, nameGap, widthOf } from "@/scenes/fractals/similarKit";
import { rowsOf } from "@/scenes/fractals/similarPanel";
import type { Row } from "@/scenes/fractals/similarPanel";
import { frameBox } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { plainTo } from "@/scenes/stage/plain";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { ENTER_AFTER } from "@/scenes/stage/sheet";
import type { Box, Plan, Sheet } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";
import { KOCH_MOST, kochLength, kochPoints, kochSegments } from "@/systems/similar";

/**
 * steps 7 to 10 of the page on self-similarity (segment, hat, again, grow): the Koch curve built by its rule, from a segment of length 1. the curve is one item, the same on the
 * four steps, so it stays where it stands and each step adds to it what it counts: the thirds, the pieces, the length and the bars of the length by step
 */

type Where = { wide: Frame; narrow: Frame };

// where the curve stands: from x0 to x1 along the line y, in stage units, on a wide stage and on a phone
const CURVE_AT = { wide: { x0: 4, x1: 68, y: 13 }, narrow: { x0: 4, x1: 96, y: 66 } };
// the panel of numbers beside the curve (under it on a phone), and on a phone the column of the numbers and the column of the bars of step 10
const PANEL_AREA: Where = { wide: [72, 98, 6, 94], narrow: [4, 96, 44, 99] };
const GROW_NUMBERS: Where = { wide: [72, 98, 6, 94], narrow: [4, 50, 44, 99] };
const GROW_BARS: Where = { wide: [72, 98, 6, 94], narrow: [54, 96, 44, 99] };
const KOCH_WEIGHT = 1;
// the rule of step 8 is applied after the step has come in, and takes this long
const RULE_AT = ENTER_AFTER + 0.4;
const RULE_OVER = 1.6;
// the thirds are written after the new sides have risen
const THIRDS_AT = RULE_AT + RULE_OVER + 0.4;
// the height of the curve over its line, in its widths: a tooth of the first step is the height of an equilateral triangle on a third
const HEIGHT_SHARE = Math.sqrt(3) / 6;
// the room round the curve that the frame of step 10 keeps, in stage units
const FRAME_PAD = 1;
// the share of the room of a bar that the bar takes, and the share of the room of the bars that the longest bar is
const BAR_SHARE = 0.7;
// the width of a record of the length in glyphs on a wide stage and on a phone: its widest form is 1024 over 243 and 4,21
const RECORD_CHARS = { wide: 11, narrow: 10 };
// the rows of text a fraction takes
const RECORD_ROWS = { wide: 1.8, narrow: 1.6 };
// the outward direction of each of the four sides of the first step: the first and last lie flat, the middle two rise on either side
const OUT: Point[] = [[0, -1], [-Math.sqrt(3) / 2, 0.5], [Math.sqrt(3) / 2, 0.5], [0, -1]];
// the text of a third
const THIRD = "1/3";

const KOCH_ITEM = kochOf(ROLE_TONES.one, KOCH_WEIGHT);

const boxOf = (s: Sheet, where: Where): Box => frameBox(s.narrow, s.narrow ? where.narrow : where.wide);

/** the Koch curve, the same item on steps 7 to 10, at the level the step starts at */
function curveIn(s: Sheet, level: number): { name: string; x0: number; x1: number; y: number; scale: number } {
  const { x0, x1, y } = s.narrow ? CURVE_AT.narrow : CURVE_AT.wide;
  return { name: s.use("koch_curve", KOCH_ITEM, { x0, y0: y, x1, lv: level * PER_LEVEL }), x0, x1, y, scale: x1 - x0 };
}

/** the level the curve is drawn at, read from the picture */
const levelOf = (curve: string) => (read: Read<Items>): number => read.value(curve, "lv") / PER_LEVEL;
/** the whole step the level is nearest to */
const stepOf = (level: number): number => Math.max(0, Math.min(KOCH_MOST, Math.round(level)));

/** the length of the curve after a step, as a fraction and its value: the numerator is the segments, the denominator is three to the step, so 16/9 = 1,78 */
const lengthTex = (level: number): string => `\\frac{${kochSegments(stepOf(level))}}{${3 ** stepOf(level)}}=${plainTo(kochLength(stepOf(level)), 2)}`;

const lengthRow = (s: Sheet, curve: string, from: number): Row => ({
  head: "panel.length",
  kind: "record",
  start: from,
  follow: levelOf(curve),
  tex: lengthTex,
  chars: s.narrow ? RECORD_CHARS.narrow : RECORD_CHARS.wide,
  rows: s.narrow ? RECORD_ROWS.narrow : RECORD_ROWS.wide,
});

// --- step 7, segment ---

function segment(s: Sheet): string[] {
  const curve = curveIn(s, 0);
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  s.label("length.one", (curve.x0 + curve.x1) / 2, curve.y - gap - lab / 2, { align: "center", tone: "ink" });
  return [curve.name];
}

// --- step 8, hat ---

function hat(s: Sheet): string[] {
  const curve = curveIn(s, 0);
  s.cue(curve.name, "lv", PER_LEVEL, RULE_AT, RULE_OVER);
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const [w, h] = [widthOf(s, THIRD, "label"), lab];
  // each third is written outside its own side: a flat one under it, a tilted one beside it, clear of the side by half the text across the side and a gap
  const sides = kochPoints(1);
  OUT.forEach(([nx, ny], i) => {
    const mid: Point = [(sides[i][0] + sides[i + 1][0]) / 2, (sides[i][1] + sides[i + 1][1]) / 2];
    const away = (Math.abs(nx) * w) / 2 + (Math.abs(ny) * h) / 2 + gap;
    s.lit(curve.x0 + mid[0] * curve.scale + nx * away, curve.y + mid[1] * curve.scale + ny * away, THIRD, { align: "center", tone: "ink", at: THIRDS_AT });
  });
  rowsOf(s, boxOf(s, PANEL_AREA), [lengthRow(s, curve.name, 0)]);
  return [curve.name];
}

// --- step 9, again ---

function again(s: Sheet): string[] {
  // the curve is the same item as on step 8, at its first step. the rule is applied to it once as the step comes in, the value of the act says how often (the cue follows it),
  // so the button takes the curve back to the first step and applies the rule again; the act has no pose of its own, the cue is what it moves
  const curve = curveIn(s, 1);
  s.act("again", () => ({}));
  s.cue(curve.name, "lv", (values) => (1 + (values.again ?? ACT_RANGE.again.start)) * PER_LEVEL, RULE_AT, RULE_OVER);
  const level = levelOf(curve.name);
  const rows: Row[] = [
    { head: "panel.pieces", kind: "number", start: kochSegments(1), follow: (read) => kochSegments(stepOf(level(read))), whole: true },
    lengthRow(s, curve.name, 1),
  ];
  rowsOf(s, boxOf(s, PANEL_AREA), rows);
  return [curve.name];
}

// --- step 10, grow ---

function grow(s: Sheet): string[] {
  const curve = curveIn(s, ACT_RANGE.grow.start);
  const level = levelOf(curve.name);
  // the frame the curve never leaves: round the first step's width and the highest tooth
  const top = curve.y + HEIGHT_SHARE * curve.scale;
  s.frame(curve.x0 - FRAME_PAD, curve.y - FRAME_PAD, curve.x1 + FRAME_PAD, top + FRAME_PAD, { tone: "muted" });
  const rows: Row[] = [
    { head: "panel.step", kind: "number", start: ACT_RANGE.grow.start, follow: (read) => stepOf(level(read)), whole: true },
    { head: "panel.pieces", kind: "number", start: kochSegments(ACT_RANGE.grow.start), follow: (read) => kochSegments(stepOf(level(read))), whole: true },
    lengthRow(s, curve.name, ACT_RANGE.grow.start),
  ];
  const { used } = rowsOf(s, boxOf(s, GROW_NUMBERS), rows);
  // the bars of the length by step stand under the numbers on a wide stage and beside them on a phone, each in the room of its step, the longest as tall as the room allows
  const panel = boxOf(s, GROW_BARS);
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  const room: Box = s.narrow ? { ...panel, y0: panel.y0 + num + gap } : { ...panel, y0: panel.y0 + num + gap, y1: panel.y1 - used - gap };
  const pitch = (room.x1 - room.x0) / (KOCH_MOST);
  const tall = (room.y1 - room.y0) / kochLength(KOCH_MOST - 1);
  const steps = Array.from({ length: KOCH_MOST }, (_, k) => k);
  const bars = steps.map((k) => {
    const x = room.x0 + pitch * (k + 0.5);
    const bar = s.bar(x, room.y0, kochLength(k) * tall, pitch * BAR_SHARE, { tone: "one", off: true });
    const number = s.num(x, room.y0 - num / 2 - gap, k, { whole: true, tone: "muted", off: true });
    return [bar, number];
  });
  s.act("grow", (v) => ({
    [curve.name]: { lv: v * PER_LEVEL },
    ...Object.fromEntries(bars.flatMap((pair, k) => pair.map((name) => [name, { alpha: Math.max(0, Math.min(1, v - k + 1)) }]))),
  }));
  return [curve.name, ...bars.map(([bar]) => bar)];
}

export const KOCH_STEPS: Plan[] = [
  { id: "segment", layout: "solo", build: segment },
  { id: "hat", layout: "pair", build: hat },
  { id: "again", layout: "pair", acts: ["again"], build: again },
  { id: "grow", layout: "pair", acts: ["grow"], build: grow },
];
