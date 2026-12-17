import { BEGIN, CLOCK_END, CLOCK_OVER, FIRE, HEATS, MEDIUM, MODEL_END, MODEL_OVER, PARTED_SHARE, STRONG, TYPE_OVER, WEAK, WINGS_END, WINGS_OVER } from "@/scenes/chaos/lorenzConst";
import { legendItem, paperItem, potItem, splitAt, tapeItem } from "@/scenes/chaos/lorenzItems";
import { boxAround, clearSpot, heightOf, middle, note, onStage, say, spaceOn, spot, traceOf, widthOf, zone } from "@/scenes/chaos/lorenzKit";
import { uses } from "@/scenes/chaos/lorenzSheet";
import { TEXT_SIZES } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { propsOf } from "@/scenes/stage/parts";
import { plainTo } from "@/scenes/stage/plain";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { ENTER_AFTER } from "@/scenes/stage/sheet";
import type { Base, Box, Plan, Sheet } from "@/scenes/stage/sheet";
import { inColour } from "@/scenes/stage/tex";
import { BETA, PAPER_FROM, PAPER_SPAN, SIGMA, axisSpots, wingSpots } from "@/systems/lorenzStory";

/**
 * steps 1 to 9 of the page on chaos (coffee, rounding, pot, still, roll, wild, model, equations, wings): the story of the printout, the pot of water and the
 * space of its three numbers. the paper, the pot and the space are the same items on every step that shows them, so they stay where they are
 */

// the first and the last number written on the printout and the machine, as the story states them
const KEPT = 0.506127;
const PRINTED = 0.506;
const CUT_DIGITS = "127";
// how far a name stands over or under the strip, in heights of a label
const OVER = 1.2;
// the moment the weathers part, in seconds from the entry of the step, and a little after for the name of it
const PARTED_NAME = 0.3;
// the names of the axes stand this far past the end of each axis and this far from the edge of the picture, on each stage
const AXIS = { wide: { past: 3, edge: 1.5 }, narrow: { past: 5, edge: 2.5 } };
// how far a name of a wing stands over the wing, on each stage
const WING_NAME = { wide: 3, narrow: 4.5 };
// half the width of a glyph of a label, in heights of its text
const GLYPH_HALF = 0.3;
// the width of the letter of an axis, in heights of its text
const LETTER_WIDTH = 0.7;
// the share of a formula's width where its cut digits stand, from its right end
const TAIL_IN = 0.2;
// the colours of the three axes in the picture in space, and the names of the numbers
const AXES: { letter: string; tone: "ink" | "muted" | "sky"; id: string }[] = [
  { letter: "x", tone: "ink", id: "axis.roll" },
  { letter: "y", tone: "muted", id: "axis.y" },
  { letter: "z", tone: "sky", id: "axis.z" },
];

/** a pot of the page under a name as an item of a step, in its box: the same name is the same pot on every step that shows it */
export function potAs(s: Sheet, name: string, box: Box, own: Record<string, number> = {}, o: Base = {}): string {
  return s.use(name, potItem, { ...propsOf(box), ...own }, o);
}

/** the first pot of the page as an item of a step */
export const potOn = (s: Sheet, box: Box, own: Record<string, number> = {}, o: Base = {}): string => potAs(s, "pot", box, own, o);

/** the paper of the page as an item of a step, in its box */
export function paperOn(s: Sheet, box: Box, own: Record<string, number>, o: Base = {}): string {
  return s.use("paper", paperItem, { ...propsOf(box), ...own }, o);
}

/** the heat of the pot an act sets, by the place of the heating in the list */
export function heatAct(s: Sheet, act: string, pot: string): void {
  s.act(act, (k) => ({ [pot]: { heat: HEATS[Math.round(k)], fire: FIRE[Math.round(k)] } }));
}

// --- step 1, coffee ---

function coffee(s: Sheet): string[] {
  const box = zone(s, [8, 92, 22, 80], [4, 96, 24, 66]);
  const row = heightOf(s, "label");
  const paper = paperOn(s, box, { a: PAPER_SPAN, b: PAPER_FROM, mark: 1 });
  s.cue(paper, "b", PAPER_SPAN, ENTER_AFTER + BEGIN, TYPE_OVER);
  s.label("run.first", box.x0, box.y1 + row * OVER, { tone: "one", align: "left" });
  s.label("run.second", box.x0, box.y0 - row * OVER, { tone: "two", align: "left" });
  s.label("paper.parted", splitAt(box)[0], box.y1 + row * OVER, { tone: "ink", align: "center", at: ENTER_AFTER + BEGIN + PARTED_SHARE * TYPE_OVER + PARTED_NAME });
  return [paper];
}

// --- step 2, rounding ---

function rounding(s: Sheet): string[] {
  const box = zone(s, [10, 90, 8, 40], [4, 96, 6, 38]);
  const paper = paperOn(s, box, { a: PAPER_SPAN, b: PAPER_SPAN, mark: 1 });
  const [sx] = splitAt(box);
  const cut = s.dot(sx, box.y0, { tone: "two" });
  const em = heightOf(s, "main");
  // the two numbers side by side on a wide stage and one under the other on a phone, each under its name
  const kept = zone(s, [8, 48, 50, 90], [4, 96, 46, 66]);
  const printed = zone(s, [68, 96, 50, 90], [4, 96, 72, 92]);
  const wide = (chars: number) => chars * 0.5 * em;
  // on a wide stage the number in the machine stands so that its cut digits are right under the column where the weathers part, and the tie is a short straight line down
  const keptAt: Point = s.narrow ? middle(kept) : [sx - (0.5 - TAIL_IN) * wide(8), middle(kept)[1]];
  const printedAt = middle(printed);
  s.label("round.kept", keptAt[0], keptAt[1] - em * 1.1, { align: "center" });
  s.label("round.printed", printedAt[0], printedAt[1] - em * 1.1, { align: "center" });
  const number = s.formula(() => `${plainTo(KEPT, 3)}${inColour(ROLE_TONES.two, CUT_DIGITS)}`, keptAt[0], keptAt[1], { chars: 8 });
  const printedNumber = s.formula(() => plainTo(PRINTED, 3), printedAt[0], printedAt[1], { chars: 5 });
  // the tie runs from the cut digits to the column where the weathers part
  s.tie(number, [keptAt[0] + wide(8) / 2 - TAIL_IN * wide(8), keptAt[1] + em * 0.7], cut, [sx, box.y0]);
  return [paper, number, printedNumber];
}

// --- step 3, pot ---

const POT = { wide: [28, 72, 8, 90], narrow: [14, 86, 16, 96] } as const;
// the pot of the step pot stands where the three numbers it is described by have room beside it (left on a wide stage, over it on a phone)
const POT_WITH_KEY = { wide: [36, 76, 8, 90], narrow: [20, 80, 34, 96] } as const;
// the key of the three numbers on the step pot: where its first line stands (x, y) and the step between lines, on each stage
const KEY_BESIDE: { wide: [number, number, number]; narrow: [number, number, number] } = { wide: [4, 30, 7], narrow: [4, 94, 10] };

/** the three numbers of the pot, each with its letter and what it stands for, in the colour of its axis, one under the other: the first line stands at (x, first) */
function numbersKey(s: Sheet, x: number, first: number, pitch: number): void {
  AXES.forEach((axis, k) => {
    s.book.words.add(axis.id);
    s.lit(x, first - k * pitch, `${axis.letter}: ${s.book.word(axis.id)}`, { tone: axis.tone, align: "left" });
  });
}

function pot(s: Sheet): string[] {
  const water = potOn(s, zone(s, POT_WITH_KEY.wide, POT_WITH_KEY.narrow), { fire: 1, rise: 0, swirl: 0, time: 0 });
  const [x, first, pitch] = onStage(s, KEY_BESIDE.wide, KEY_BESIDE.narrow);
  numbersKey(s, x, first, pitch);
  return [water];
}

// --- steps 4 to 6, still, roll, wild ---

/** the clock of a pot that stands over a flame by itself runs on to the end of the path */
function clock(s: Sheet, water: string): void {
  s.cue(water, "time", CLOCK_END, ENTER_AFTER, CLOCK_OVER);
}

function still(s: Sheet): string[] {
  const water = potOn(s, zone(s, POT.wide, POT.narrow), { fire: FIRE[0], rise: 1, swirl: 1, time: 0, heat: WEAK });
  heatAct(s, "heatLow", water);
  clock(s, water);
  return [water];
}

function roll(s: Sheet): string[] {
  const water = potOn(s, zone(s, POT.wide, POT.narrow), { fire: FIRE[1], rise: 1, swirl: 1, time: 0, heat: MEDIUM });
  s.use("legend", legendItem, propsOf(zone(s, [76, 98, 16, 36], [4, 96, 2, 12])));
  uses("water.warm", "water.cool");
  heatAct(s, "heatMid", water);
  clock(s, water);
  return [water];
}

function wild(s: Sheet): string[] {
  const water = potOn(s, zone(s, [24, 76, 26, 96], [10, 90, 24, 98]), { fire: 1, rise: 1, swirl: 1, time: 0, heat: STRONG });
  s.use("tapeFlip", tapeItem, { ...propsOf(zone(s, [6, 94, 4, 24], [2, 98, 2, 20])), rows: 1, names: 0, other: 0, heat: STRONG });
  uses("wing.right", "wing.left");
  heatAct(s, "heatHigh", water);
  clock(s, water);
  return [water];
}

// --- step 7, model ---

// the key of the three numbers stands in the column of the pot on a wide stage, under the space on a phone: where its first line stands (x, y) and the step between lines
const KEY: { wide: [number, number, number]; narrow: [number, number, number] } = { wide: [4, 21, 7], narrow: [4, 26, 10] };

/** the pot as the small side item beside the space of states: well under the space in size, which is the main thing of the step */
function smallPot(s: Sheet): string {
  return potOn(s, zone(s, [4, 26, 6, 32], [30, 70, 54, 69]), { fire: 1, rise: 1, swirl: 1, time: 0, heat: STRONG }, { side: 1 });
}

/**
 * the space of states in its box, with the letters of the three axes at their ends. the letters are kept off the path up to the time `upTo`, which the canvas under
 * the stage draws and no check sees, so a letter never lies on the curve; the boxes of the letters are given back, for the names that stand in the same picture
 */
function space(s: Sheet, own: Record<string, number>, upTo: number): { box: Box; space: string; taken: Box[] } {
  const box = zone(s, [36, 98, 4, 96], [2, 98, 2, 52]);
  const place = onStage(s, AXIS.wide, AXIS.narrow);
  const wanted = axisSpots(box, place.past, place.edge);
  const [hits, row] = [traceOf(box, upTo), heightOf(s, "label")];
  const size = { w: row * LETTER_WIDTH, h: row };
  const taken: Box[] = [];
  AXES.forEach((axis, k) => {
    const at = clearSpot(wanted[k], size, box, hits, taken);
    taken.push(boxAround(at, size));
    note(s, `axis_${axis.letter}`, () => axis.letter, axis.tone, "center", at[0], at[1]);
  });
  return { box, space: spaceOn(s, box, own), taken };
}

function model(s: Sheet): string[] {
  // the whole path is drawn at full strength: it is what the step is about
  const { space: layer } = space(s, { a1: 1, h1: 1, older: 1, trail: 0 }, MODEL_END);
  s.cue(layer, "tau", MODEL_END, 0.8, MODEL_OVER);
  smallPot(s);
  // each number has its letter and what it stands for, in the colour of its axis
  const [x, first, pitch] = onStage(s, KEY.wide, KEY.narrow);
  numbersKey(s, x, first, pitch);
  return [layer];
}

// --- step 8, equations ---

// the rows of text a formula of the rule takes, and the gap between two of them in stage units on each stage
const RULE_ROWS = 1.8;
const RULE_GAP = { wide: 0.6, narrow: 1 };

/** the rule in its three formulas, one under the other, with the letter of the heating tied to the flame and the first number to the arrow of the roll */
function equations(s: Sheet): string[] {
  const box = zone(s, [34, 98, 4, 94], [2, 98, 18, 92]);
  const [em, label, number] = [heightOf(s, "main"), heightOf(s, "label"), heightOf(s, "number")];
  const cx = (box.x0 + box.x1) / 2;
  const [high, gap] = [em * 1.2 * RULE_ROWS, onStage(s, RULE_GAP.wide, RULE_GAP.narrow)];
  const rows = [0, 1, 2].map((k): Point => [cx, box.y1 - high / 2 - k * (high + gap)]);
  const tex = [
    () => `${inColour(ROLE_TONES.one, "\\frac{dx}{dt}")}=\\sigma\\,(y-x)`,
    () => `\\frac{dy}{dt}=x\\,(${inColour(ROLE_TONES.two, "\\rho")}-z)-y`,
    () => "\\frac{dz}{dt}=x\\,y-\\beta\\,z",
  ];
  const formulas = tex.map((t, k) => s.formula(t, rows[k][0], rows[k][1], { chars: 16, rows: RULE_ROWS }));
  // what the fluid and the layer fix, under the formulas: their name and their numbers
  const under = rows[2][1] - high / 2 - gap;
  s.label("fluid.note", cx, under - label / 2, { align: "center" });
  s.formula(() => `\\sigma=${plainTo(SIGMA, 0)},\\ \\beta=${Math.round(BETA * 3)}/3`, cx, under - label - gap - number * 0.6, { chars: 12, px: TEXT_SIZES.number });
  // the pot beside, over a medium flame, so the water rolls and the arrow shows which way
  const potBox = zone(s, [4, 30, 6, 52], [36, 64, 2, 14]);
  const water = potOn(s, potBox, { fire: FIRE[1], rise: 1, swirl: 1, time: 0, heat: MEDIUM }, { side: 1 });
  const [flameAt, arrowAt] = [spot(potBox, 0.5, 0.18), spot(potBox, 0.7, 0.75)];
  const flame = s.dot(flameAt[0], flameAt[1], { tone: "two", size: 5 });
  // the name of the heating stands beside the pot, at the height of the flame: right of it on a wide stage, left of it on a phone
  const [beside, half] = [heightOf(s, "label") * 1.2, s.book.word("heat.name").length * GLYPH_HALF * heightOf(s, "label")];
  s.label("heat.name", onStage(s, potBox.x1 + beside + half, potBox.x0 - beside - half), flameAt[1], { tone: "two", align: "center" });
  const ring = s.dot(arrowAt[0], arrowAt[1], { tone: "one", size: 5 });
  const left = cx - (16 * 0.5 * em) / 2;
  s.tie(formulas[0], [left + em * 0.9, rows[0][1]], ring, arrowAt, { tone: "one" });
  s.tie(formulas[1], [left + em * 4.2, rows[1][1] + em * 0.2], flame, flameAt, { tone: "two" });
  return [...formulas, water];
}

// --- step 9, wings ---

function wings(s: Sheet): string[] {
  const { box, space: layer, taken } = space(s, { a1: 1, h1: 1 }, WINGS_END);
  s.cue(layer, "tau", WINGS_END, 0.8, WINGS_OVER);
  smallPot(s);
  const spots = wingSpots(WINGS_END, box);
  const wing = onStage(s, WING_NAME.wide, WING_NAME.narrow);
  // each name of a wing stands over its wing, at the edge of it nearest the middle; where the wing runs under that place the name moves to the nearest clear one
  const [hits, row] = [traceOf(box, WINGS_END), heightOf(s, "label")];
  const names: [string, "right" | "left", number][] = [["wing.right", "right", 1], ["wing.left", "left", -1]];
  for (const [id, own, side] of names) {
    s.book.words.add(id);
    const size = { w: widthOf(s, s.book.word(id)), h: row };
    const near = spots[own].near;
    const at = clearSpot([near + (side * size.w) / 2, spots[own].top + wing], size, box, hits, taken);
    taken.push(boxAround(at, size));
    say(s, id, "ink", "center", at[0], at[1], { at: WINGS_OVER });
  }
  uses("attractor.strange");
  const [x, y] = onStage(s, [4, 18], [4, 12]);
  s.label("attractor.strange", x, y, { tone: "ink", align: "left" });
  return [layer];
}

export const STEPS_ONE: Plan[] = [
  { id: "coffee", layout: "solo", build: coffee },
  { id: "rounding", layout: "pair", build: rounding },
  { id: "pot", layout: "solo", build: pot },
  { id: "still", layout: "solo", acts: ["heatLow"], build: still },
  { id: "roll", layout: "pair", acts: ["heatMid"], build: roll },
  { id: "wild", layout: "pair", acts: ["heatHigh"], build: wild },
  { id: "model", layout: "pair", build: model },
  { id: "equations", layout: "source", build: equations },
  { id: "wings", layout: "pair", build: wings },
];
