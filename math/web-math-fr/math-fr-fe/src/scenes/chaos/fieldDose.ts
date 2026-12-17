import { FORMULA_GLYPH, FRACTION_LEFT, RULE_CHARS, endLetterOf, fractionOf, heightOf, nameGap, ruleSignedTex, ruleTex, unitOf, widthOf } from "@/scenes/chaos/fieldKit";
import { arrowOf } from "@/scenes/stage/arrow";
import { TEXT_SIZES, frameBox, unitsOf } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { barOf, frameOf, labelOf, numberOf } from "@/scenes/stage/items";
import { movedOf } from "@/scenes/stage/plane";
import { plain } from "@/scenes/stage/plain";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { splitEven } from "@/scenes/stage/sheet";
import type { Plan, Sheet } from "@/scenes/stage/sheet";
import { PIVOT_Y, swingItem } from "@/scenes/stage/swing";
import { inColour } from "@/scenes/stage/tex";
import { HIGH, LOW, RATE, speedOf } from "@/systems/equation";

/**
 * steps 1, 2 and 12 of the page on the differential equation (dose, equation, next): the vessel with its level and the arrow of the speed of removal, the
 * equation written from the signs of the previous chapter and tied to them, and the two records that hand the chapter on to the next. the vessel, its scale, its
 * level and the arrow stand under the same names on the first two steps, so they stay where they are
 */

// the frames of the field, in percent: the vessel with its arrow on the left, the record on the right; on a phone the vessel is on top and the record under it
const PICTURE: { wide: Frame; narrow: Frame } = { wide: [3, 43, 8, 92], narrow: [4, 96, 2, 60] };
const RECORD: { wide: Frame; narrow: Frame } = { wide: [47, 97, 12, 88], narrow: [4, 96, 62, 98] };
// how many amounts the vessel holds over the highest amount of the scale, the share of the picture it is wide, and the shares the arrow and the numbers stand at
const VESSEL_TOP = 11;
const VESSEL_WIDTH = 0.22;
const NUMBERS_ROOM = 0.14;
const ARROW_AT = 0.12;
const ARROW_FROM = HIGH;
const ARROW_TO = HIGH - speedOf(HIGH);
// the heights of the name of the speed and of its number beside the arrow, in amounts
const NAME_AT = 8.2;
const NUMBER_AT = 4.5;
// the weight of the arrow of the speed and the width of the wall of the vessel
const ARROW_WEIGHT = 2;
const WALL = 0.8;
// the rows of the name of the speed: two lines, so both stages name the same text
const NAME_ROWS = 2;
// the gap between a record and the caption under it, over half a line
const CAPTION_GAP = 1.4;
// where the minus sign of the equation stands from its right end, in heights of the text
const MINUS_FROM_END = 3.58;
// the width of the calculation 0.8 × 10 = 8 in glyphs of its text
const CALC_CHARS = 9;

const tick = numberOf(ROLE_TONES.muted, "right", (v: number) => plain(v));
const speedNumber = (unit: string) => numberOf(ROLE_TONES.two, "left", (v: number) => `${plain(v)} ${unit}`);

type Vessel = { frame: string; level: string; arrow: string; number: string; base: number; per: number; x0: number; x1: number; arrowAt: number; levelTop: Point; arrowMid: Point; arrowEnd: Point; arrowAbove: Point; arrowBelow: Point };

// the places on the arrow that a tie of the equation wants to end at, as shares of the arrow's length from its tail: near the tail and in its lower half
const NEAR_TAIL = 0.1;
const LOWER_HALF = 0.6;

/** the vessel with its scale, its level at 10 and the arrow of the speed beside it; with `side` the whole picture is a side item, with `quiet` the number of the speed is left out */
function vessel(s: Sheet, side: number, quiet = false): Vessel {
  const n = s.narrow;
  const pic = frameBox(n, n ? PICTURE.narrow : PICTURE.wide);
  const w = pic.x1 - pic.x0;
  const [label, gap] = [heightOf(s, "label"), nameGap(s)];
  const base = pic.y0 + 1;
  const per = (pic.y1 - label - gap - base) / VESSEL_TOP;
  const x0 = pic.x0 + NUMBERS_ROOM * w;
  const x1 = x0 + VESSEL_WIDTH * w;
  const arrowAt = x1 + ARROW_AT * w;
  const own = { side };
  s.book.words.add("axis.amount");
  s.words.add("axis.amount");
  s.use("vessel_title", labelOf(ROLE_TONES.muted, "left"), { x: x0, y: pic.y1 - label / 2, text: s.book.word("axis.amount") }, own);
  const frame = s.use("vessel_frame", frameOf(ROLE_TONES.muted, 1), { x0, y0: base, x1, y1: base + VESSEL_TOP * per }, own);
  const level = s.use("vessel_level", barOf(ROLE_TONES.one), { x: (x0 + x1) / 2, base, height: HIGH * per, width: x1 - x0 - 2 * WALL }, own);
  for (const [name, amount] of [["vessel_five", LOW], ["vessel_ten", HIGH]] as const) s.use(name, tick, { x: x0 - gap, y: base + amount * per, value: amount }, own);
  const arrow = s.use("vessel_arrow", arrowOf(ROLE_TONES.two, ARROW_WEIGHT), { x0: arrowAt, y0: base + ARROW_FROM * per, x1: arrowAt, y1: base + ARROW_TO * per }, own);
  // the number of the speed stands where the formula of the next step must reach the arrow, so that step leaves it out: the arrow and the level are what stays
  const number = s.use("vessel_speed", speedNumber(unitOf(s, "perHour")),{ x: arrowAt + 2 * gap, y: base + NUMBER_AT * per, value: speedOf(HIGH) }, quiet ? { ...own, off: true } : own);
  const onArrow = (share: number): Point => [arrowAt, base + (ARROW_FROM - share * (ARROW_FROM - ARROW_TO)) * per];
  return {
    frame, level, arrow, number, base, per, x0, x1, arrowAt,
    levelTop: [(x0 + x1) / 2, base + HIGH * per],
    arrowMid: [arrowAt, base + ((ARROW_FROM + ARROW_TO) / 2) * per],
    arrowEnd: [arrowAt, base + ARROW_TO * per],
    arrowAbove: onArrow(NEAR_TAIL),
    arrowBelow: onArrow(LOWER_HALF),
  };
}

// --- step 1, dose ---

function dose(s: Sheet): string[] {
  const v = vessel(s, 0);
  const longest = Math.max(...splitEven(s.book.word("rate.name"), NAME_ROWS).map((line) => widthOf(s, line, "label")));
  // the name of the speed stands right of the arrow, over its number
  s.caption("rate.name", v.arrowAt + 2 * nameGap(s) + longest / 2, v.base + NAME_AT * v.per, NAME_ROWS);
  const [x, y] = middle(s, RECORD);
  s.formula(() => `${plain(RATE)}\\times ${inColour(ROLE_TONES.one, plain(HIGH))}=${inColour(ROLE_TONES.two, plain(speedOf(HIGH)))}`, x, y, { chars: CALC_CHARS });
  return [v.frame, v.level, v.arrow];
}

/** the middle of a frame of the field on this sheet's stage */
function middle(s: Sheet, frames: { wide: Frame; narrow: Frame }): Point {
  const box = frameBox(s.narrow, s.narrow ? frames.narrow : frames.wide);
  return [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
}

// --- step 2, equation ---

// on a wide stage the equation stands right of the arrow: the clear space from the arrow to its left end, in stage units, and the height of its middle in amounts of the
// scale of the vessel, level with the upper half of the arrow, so a tie from its fraction and one from its minus sign are short and clear of the glyphs
const FORMULA_GAP = 9;
const FORMULA_AT = 7.5;
// how far the left end of the fraction stands inside the box of the formula, and how far over or under the middle line a tie leaves the minus sign, in heights of the text
const FRACTION_EDGE = 0.15;
const SIGN_SIDE = 0.55;

function equation(s: Sheet): string[] {
  const v = vessel(s, 1, true);
  const em = unitsOf(s.narrow, TEXT_SIZES.main);
  const w = RULE_CHARS * FORMULA_GLYPH * em;
  // wide: the fraction is level with the arrow and right of it; a phone: the formula is under the vessel with the arrow over the middle between its fraction and its minus sign
  const [x, y] = s.narrow ? [v.arrowAt - (FRACTION_LEFT * em + w - MINUS_FROM_END * em) / 2 + w / 2, middle(s, RECORD)[1]] : [v.arrowAt + FORMULA_GAP + w / 2, v.base + FORMULA_AT * v.per];
  const formula = s.formula(ruleSignedTex, x, y, { chars: RULE_CHARS, rows: 2 });
  const h = Number(s.pose[formula].h);
  // the name of the equation stands under it, centred
  s.label("equation.name", x, y - h / 2 - heightOf(s, "label") / 2 - CAPTION_GAP, { align: "center", tone: "ink" });
  // the fraction is tied to the arrow of the speed, the minus sign to the arrow too, which points down, and the letter at the end to the level; where the arrow stands between
  // the letter and the level the tie has no free way, and the two are joined by the colour of a quantity. the ties leave the formula where nothing of it lies on their way:
  // from the left end of the fraction on a wide stage, from the top of the formula on a phone
  const fraction: Point = s.narrow ? fractionOf(s, formula).top : [x - w / 2 + FRACTION_EDGE * em, y];
  s.tie(formula, fraction, v.arrow, s.narrow ? v.arrowEnd : v.arrowBelow, { tone: "two" });
  s.tie(formula, endLetterOf(s, formula), v.level, v.levelTop, { tone: "one" });
  s.tie(formula, [x + w / 2 - MINUS_FROM_END * em, y + SIGN_SIDE * em], v.arrow, s.narrow ? v.arrowEnd : v.arrowAbove, { tone: "two" });
  return [formula];
}

// --- step 12, next ---

// the swing of the chapter after this one, drawn by the item of that chapter: the height its beam is hung at, its size and its place across, on each stage
const SWING = { wide: { x: 75, pivot: 40, k: 0.9 }, narrow: { x: 50, pivot: 54, k: 1 } };
// the places of the equation of one quantity, of its caption, of the two empty lines of the swing and of their caption, on each stage: their middles
const RECORDS = { wide: { rule: [26, 27], caption: [26, 14], lines: [[75, 12], [75, 7.5]], pair: [75, 3] }, narrow: { rule: [50, 88], caption: [50, 74], lines: [[50, 24], [50, 16]], pair: [50, 6] } } as const;
const LINE_HALF = { wide: 12, narrow: 25 };
const CAPTION_ROWS = 2;

const hung = movedOf(swingItem);

function next(s: Sheet): string[] {
  const place = s.narrow ? RECORDS.narrow : RECORDS.wide;
  const swing = s.narrow ? SWING.narrow : SWING.wide;
  s.formula(ruleTex, place.rule[0], place.rule[1], { chars: RULE_CHARS, rows: 2 });
  s.caption("one.rule", place.caption[0], place.caption[1], CAPTION_ROWS);
  const seat = s.own("swing", hung, { x: swing.x, k: swing.k, ang: 0, vel: 0, arrow: 0, dx: 0, dy: swing.pivot - PIVOT_Y });
  const half = s.narrow ? LINE_HALF.narrow : LINE_HALF.wide;
  for (const [x, y] of place.lines) s.seg(x - half, y, x + half, y, { tone: "muted" });
  s.label("two.values", place.pair[0], place.pair[1], { align: "center", tone: "ink" });
  return [seat];
}

export const DOSE: Plan[] = [
  { id: "dose", layout: "pair", build: dose },
  { id: "equation", layout: "source", build: equation },
];

export const NEXT: Plan[] = [{ id: "next", layout: "pair", build: next }];
