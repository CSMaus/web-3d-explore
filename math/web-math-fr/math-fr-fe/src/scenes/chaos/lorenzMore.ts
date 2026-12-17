import { BEGIN, DIGITS_RANGE, FIRE, HEATS, MEDIUM, OLDER, STRONG, TAPE_GAP, TAPE_OVER, TRAIL, WINGS_END, WINGS_OVER, HEAT_START } from "@/scenes/chaos/lorenzConst";
import { growthItem, paperItem, scaleItem, splitAt, tapeItem, TIME_SPAN } from "@/scenes/chaos/lorenzItems";
import { heightOf, middle, note, onStage, spaceOn, widthOf, zone } from "@/scenes/chaos/lorenzKit";
import { uses } from "@/scenes/chaos/lorenzSheet";
import { potAs, potOn } from "@/scenes/chaos/lorenzSteps";
import { word } from "@/scenes/chaos/lorenzText";
import { TEXT_SIZES } from "@/scenes/stage/frames";
import { propsOf } from "@/scenes/stage/parts";
import { decimalOf } from "@/scenes/stage/plain";
import type { Box, Plan, Sheet } from "@/scenes/stage/sheet";
import { GAP, PAPER_SPAN, gapWritten, headAt, startDigits, tenfoldTurns } from "@/systems/lorenzStory";

/**
 * steps 10 to 18 of the page on chaos (question, twin, digits, gone, price, meaning, butterfly, calm, next): the same start run twice, two pots a hair apart,
 * the difference between them growing in stairs, the price of each digit of the thermometer, and the name of what was seen
 */

// the two starts as dots over the head of each path when they stand at the start: the first is larger, so the second shows inside it
const DOT_FIRST = 9;
const DOT_SECOND = 5;
// the names of the two starts stand this far from their points, and one over the other this far from their middle line, in heights of a label
const TAG = { gap: 1.6, rise: 0.7, width: 9 };
// the name of a pot stands this many heights of a label under its box, and on a phone it is set in this many lines
const NAME_UNDER = 0.9;
const NAME_ROWS = 2;
// the characters each part of the sum of the step gone takes, with its unit
const SUM_CHARS = { digits: 10, each: 12, all: 14 };
// the gap between the name of the difference and the number under it, in heights of a label
const DIFF_GAP = 1.8;
// where the name of the butterfly step stands over the split of the paper, in heights of a label
const OVER = 1.2;
// the two paths drawn whole, with the older trace faint and the last stretch strong
const SPACE_FULL = { a1: 1, a2: 1, h1: 1, h2: 1, older: OLDER, trail: 1, keep: TRAIL };

/**
 * the pot with the name of its start under it. two pots stand side by side, so a name wider than its pot is set in two lines and two names never meet; the
 * box of a pot keeps the room of those lines under it
 */
function namedPot(s: Sheet, name: string, id: string, box: Box, tone: "one" | "two", own: Record<string, number> = {}): string {
  const label = heightOf(s, "label");
  const water = potAs(s, name, box, { fire: 1, rise: 1, swirl: 1, time: 0, heat: STRONG, ...own });
  const at: [number, number] = [(box.x0 + box.x1) / 2, box.y0 - label * NAME_UNDER];
  if (widthOf(s, s.book.word(id)) > box.x1 - box.x0) s.caption(id, at[0], at[1], NAME_ROWS, { tone });
  else s.label(id, at[0], at[1], { tone, align: "center" });
  return water;
}

// --- step 10, question ---

function question(s: Sheet): string[] {
  const tape = s.use("tapeRun", tapeItem, { ...propsOf(zone(s, [4, 96, 3, 40], [2, 98, 2, 38])), rows: 2, names: 1, other: 0, heat: STRONG });
  s.cue(tape, "t1", TIME_SPAN, BEGIN, TAPE_OVER);
  s.cue(tape, "t2", TIME_SPAN, BEGIN + TAPE_OVER + TAPE_GAP, TAPE_OVER);
  uses("run.first", "run.second", "wing.right", "wing.left");
  const layer = spaceOn(s, zone(s, [36, 98, 44, 98], [2, 98, 40, 76]), { a1: 1, h1: 1, tau: WINGS_END });
  potOn(s, zone(s, [4, 32, 52, 96], [28, 72, 78, 98]), { fire: 1, rise: 1, swirl: 1, time: 0, heat: STRONG }, { side: 1 });
  return [tape, layer];
}

// --- step 11, twin ---

/** the two starts, as dots over their points with their names beside, where the paths begin */
function starts(s: Sheet, box: Box): void {
  const [a, b] = [headAt(0, 0, box), headAt(GAP, 0, box)];
  const label = heightOf(s, "label");
  s.dot(a[0], a[1], { tone: "one", size: DOT_FIRST });
  s.dot(b[0], b[1], { tone: "two", size: DOT_SECOND });
  const right = a[0] < (box.x0 + box.x1) / 2;
  const side = right ? 1 : -1;
  const x = a[0] + side * (heightOf(s, "label") * TAG.gap);
  const align = right ? "left" : "right";
  uses("start.first", "start.second");
  note(s, "start_first", () => word("start.first"), "one", align, x, a[1] + label * TAG.rise);
  note(s, "start_second", () => word("start.second"), "two", align, x, a[1] - label * TAG.rise);
}

/** the difference between the starts written out, under its name */
function difference(s: Sheet, x: number, y: number): string {
  const [label, main] = [heightOf(s, "label"), heightOf(s, "main")];
  s.label("gap.name", x, y, { align: "left" });
  return s.lit(x, y - label / 2 - label * DIFF_GAP - main / 2, gapWritten(STRONG, 0).replace(".", decimalOf()), { tone: "two", role: "main", align: "left" });
}

/** the two pots over their flames, each with the name of its start under it; the names of the items of the two */
function pots(s: Sheet, first: Box, second: Box): string[] {
  return [namedPot(s, "pot", "pot.first", first, "one"), namedPot(s, "pot2", "pot.second", second, "two")];
}

function twin(s: Sheet): string[] {
  // the two starts are one dot to the eye, so the picture in space shows that dot and its two names, with no axes round nothing; the pots and the difference are the step
  const box = zone(s, [60, 98, 26, 78], [2, 98, 27, 40]);
  spaceOn(s, box, { h1: 1, h2: 1, axes: 0 });
  starts(s, box);
  const water = pots(s, zone(s, [3, 29, 29, 88], [2, 49, 41, 84]), zone(s, [31, 57, 29, 88], [51, 98, 41, 84]));
  const at = onStage(s, [4, 42.8], [4, 94]);
  difference(s, at[0], at[1]);
  return water;
}

// --- step 12, digits ---

function growth(s: Sheet, box: Box, own: Record<string, number> = {}): string {
  uses("gap.name", "turns.name", "chaos.name");
  return s.use("growth", growthItem, { ...propsOf(box), ...own });
}

function digits(s: Sheet): string[] {
  // the graph of the growing difference is the step: it takes most of the picture, and the path in space and the two pots stand beside it, small
  const chart = growth(s, zone(s, [3, 62, 4, 96], [2, 98, 2, 52]));
  const layer = spaceOn(s, zone(s, [64, 98, 4, 54], [2, 98, 53, 68]), { h1: 1, h2: 1, a1: 1, a2: 1, axes: 0 });
  pots(s, zone(s, [64, 80, 60, 84], [2, 49, 70, 84]), zone(s, [82, 98, 60, 84], [51, 98, 70, 84]));
  s.act("run", (v) => ({ [layer]: { tau: v, tau2: v } }));
  return [chart];
}

// --- step 13, gone ---

function gone(s: Sheet): string[] {
  // on a phone, from the top: the path in space, the tape with its legend (it keeps the room of its names and its legend), the sum of two lines, the two pots with their names
  const tape = s.use("tapeStart", tapeItem, { ...propsOf(zone(s, [3, 58, 3, 37], [2, 98, 27, 56])), rows: 2, names: 2, other: 1, heat: STRONG });
  uses("start.first", "start.second", "paper.parted", "wing.right", "wing.left", "unit.digits", "unit.turns");
  const layer = spaceOn(s, zone(s, [60, 98, 6, 92], [2, 98, 2, 26]), { ...SPACE_FULL });
  s.cue(layer, "tau", WINGS_END, BEGIN, WINGS_OVER);
  s.cue(layer, "tau2", WINGS_END, BEGIN, WINGS_OVER);
  pots(s, zone(s, [3, 28, 46, 86], [2, 49, 71, 85]), zone(s, [32, 57, 46, 86], [51, 98, 71, 85]));
  const sum = zone(s, [3, 58, 33, 43], [2, 98, 57, 70]);
  // the sum is written with what its numbers count: the digits measured, each worth this many turns of the roll, and the turns in all
  const [turns, n] = [tenfoldTurns(), startDigits()];
  const [digitsUnit, turnsUnit] = [s.book.word("unit.digits"), s.book.word("unit.turns")];
  const parts = [
    { tex: () => `${n}\\ \\text{${digitsUnit}}`, chars: SUM_CHARS.digits },
    { tex: () => `\\times ${turns}\\ \\text{${turnsUnit}}`, chars: SUM_CHARS.each },
    { tex: () => `=${n * turns}\\ \\text{${turnsUnit}}`, chars: SUM_CHARS.all },
  ];
  const calc = s.wrapped(parts, middle(sum)[0], middle(sum)[1], { px: TEXT_SIZES.number });
  return [tape, layer, calc];
}

// --- step 14, price ---

function price(s: Sheet): string[] {
  const scale = s.use("scale", scaleItem, { ...propsOf(zone(s, [4, 96, 4, 96], [2, 98, 2, 98])), sel: DIGITS_RANGE.min, first: DIGITS_RANGE.min });
  uses("scale.turns", "scale.digits");
  s.act("digits", (n) => ({ [scale]: { sel: n } }));
  return [scale];
}

// --- step 15, meaning ---

/** the space of states is not shown on a step that has only the graph, but it holds the end of the run, which the graph is read from */
function held(s: Sheet, box: Box): void {
  spaceOn(s, box, { ...SPACE_FULL, tau: WINGS_END, tau2: WINGS_END }, { off: true });
}

function meaning(s: Sheet): string[] {
  const box = zone(s, [6, 94, 4, 96], [2, 98, 2, 98]);
  held(s, box);
  return [growth(s, box, { term: 1 })];
}

// --- step 16, butterfly ---

function butterfly(s: Sheet): string[] {
  const box = zone(s, [8, 92, 24, 76], [4, 96, 24, 70]);
  const paper = s.use("paper", paperItem, { ...propsOf(box), a: PAPER_SPAN, b: PAPER_SPAN, mark: 1 });
  s.label("butterfly.name", splitAt(box)[0], box.y1 + heightOf(s, "label") * OVER, { tone: "ink", align: "center" });
  return [paper];
}

// --- step 17, calm ---

function calm(s: Sheet): string[] {
  // the graph is the step: it takes most of the picture, with no empty axes beside it
  const chart = growth(s, zone(s, [3, 66, 6, 62], [2, 98, 26, 76]));
  const layer = spaceOn(s, zone(s, [68, 98, 6, 94], [2, 98, 2, 24]), { ...SPACE_FULL, tau: WINGS_END, tau2: WINGS_END, heat: HEATS[HEAT_START], axes: 0 });
  const water = potOn(s, zone(s, [6, 34, 66, 96], [30, 70, 78, 98]), { fire: FIRE[1], rise: 1, swirl: 1, time: 0, heat: MEDIUM });
  s.act("heat", (k) => ({ [layer]: { heat: HEATS[Math.round(k)] }, [water]: { heat: HEATS[Math.round(k)], fire: FIRE[Math.round(k)] } }));
  return [chart, layer];
}

// --- step 18, next ---

const DIM = 0.3;
const HEAD_DIM = 0.4;

function next(s: Sheet): string[] {
  const box = zone(s, [2, 50, 4, 80], [2, 98, 2, 38]);
  const layer = spaceOn(s, box, { a1: DIM, a2: DIM, h1: HEAD_DIM, h2: HEAD_DIM, tau: WINGS_END, tau2: WINGS_END });
  uses("attractor.strange");
  const [x, y] = onStage(s, [26, 4.2], [50, 55]);
  s.label("attractor.strange", x, y, { tone: "ink", align: "center" });
  const chart = growth(s, zone(s, [54, 98, 6, 94], [2, 98, 52, 98]), { term: 1 });
  return [layer, chart];
}

export const STEPS_TWO: Plan[] = [
  { id: "question", layout: "pair", build: question },
  { id: "twin", layout: "pair", build: twin },
  { id: "digits", layout: "pair", acts: ["run"], build: digits },
  { id: "gone", layout: "pair", build: gone },
  { id: "price", layout: "solo", acts: ["digits"], build: price },
  { id: "meaning", layout: "solo", build: meaning },
  { id: "butterfly", layout: "solo", build: butterfly },
  { id: "calm", layout: "pair", acts: ["heat"], build: calm },
  { id: "next", layout: "pair", build: next },
];
