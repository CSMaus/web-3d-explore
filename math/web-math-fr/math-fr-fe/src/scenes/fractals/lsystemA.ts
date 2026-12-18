import { ACT_START } from "@/scenes/fractals/lsystemActs";
import { chainItem, chainSide, arcItem, growthItem, joinsItem } from "@/scenes/fractals/lsystemAItems";
import {
  ALGA_PASSES,
  ALGA_RULES,
  ALGA_WORDS,
  KIND_TINT,
  KOCH,
  KOCH_PASSES,
  KOCH_WORDS,
  PEN_ARROW_PX,
  PITCH,
  SNOW_WORDS,
  boxOf,
  byStage,
  counterOf,
  countOf,
  degreesItem,
  figureIn,
  passOf,
  penItem,
  ruleOf,
  wordItem,
  wordWidth,
} from "@/scenes/fractals/lsystemKit";
import type { Tint, Where } from "@/scenes/fractals/lsystemKit";
import type { Plan, Sheet } from "@/scenes/fractals/lsystemSheet";
import { PER_LEVEL, kochOf } from "@/scenes/fractals/similarKit";
import { heightOf, nameGap, widthOf } from "@/scenes/stage/measure";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Box } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";
import { kochPoints } from "@/systems/similar";
import { parseRules } from "@/systems/lsystem";

/**
 * steps 1 to 11 of the page on rewriting systems (alga, rules, grow, all, pen, read, koch, pass, scale, angle, snow): the thread of an alga and its two rules, the rows of
 * words that grow from them, the word read by a pen as orders, and the Koch curve and its snowflake written in letters. the words are made by `expand` and the pen by `turtle` of
 * `src/systems/lsystem.ts`; the second half of the chapter (branches) is in `lsystemB.ts`
 */

// the room of the word on a stage: the whole width, in stage units
const WORD_ROOM = { wide: 94, narrow: 92 };
// the weight of the lines the pen draws
const PEN_WEIGHT = 2;
const DRAWING_WEIGHT = 1.5;

/** the centre of a box */
const middle = (box: Box): [number, number] => [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];

/** a word of a list set in letters, at a place; `solo` for a word whose lit letter follows the picture through a link */
function wordAt(s: Sheet, key: string, words: readonly string[], at: [number, number], room: number, o: { tint?: Tint; solo?: boolean } = {}): string {
  return s.own(`word_${key}`, wordItem(key, words, o.tint), { x: at[0], y: at[1], w: room, pass: 0, from: -1, to: -1 }, o.solo ? { solo: true } : {});
}

// --- step 1, alga ---

// the thread of the alga is the word of the fourth pass, eight cells; its room, and the largest side of a cell
const THREAD = ALGA_WORDS[4];
const THREAD_AREA: Where = { wide: [4, 96, 30, 72], narrow: [4, 96, 34, 66] };
const THREAD_CELL = { wide: 7, narrow: 14 };

function alga(s: Sheet): string[] {
  const area = boxOf(s, THREAD_AREA);
  const [x, y] = middle(area);
  const u = chainSide(THREAD, area.x1 - area.x0, byStage(s, THREAD_CELL.wide, THREAD_CELL.narrow));
  return [s.own(`chain_${THREAD}`, chainItem(THREAD), { x, y, u })];
}

// --- step 2, rules ---

// the two rules of the alga, as pairs of a letter and what it becomes
const ALGA_PAIRS: [string, string][] = Object.entries(parseRules(ALGA_RULES));
// the side of a cell of a rule, the centre line of a rule on each stage, and the places of its parts: the rule in letters, the cell that is rewritten, the cells it becomes
const RULE_CELL = { wide: 5.5, narrow: 11 };
const RULE_ROWS = { wide: [32, 12], narrow: [74, 31] };
const RULE_TEXT = { wide: { x: 20, ys: RULE_ROWS.wide }, narrow: { x: 50, ys: [93, 52] } };
const RULE_PARTS = { wide: { from: 52, arrow: [59, 66], to: 80 }, narrow: { from: 27, arrow: [40, 54], to: 76 } };

function rules(s: Sheet): string[] {
  const [u, rows, text, parts] = [
    byStage(s, RULE_CELL.wide, RULE_CELL.narrow),
    byStage(s, RULE_ROWS.wide, RULE_ROWS.narrow),
    byStage(s, RULE_TEXT.wide, RULE_TEXT.narrow),
    byStage(s, RULE_PARTS.wide, RULE_PARTS.narrow),
  ];
  const names = ALGA_PAIRS.flatMap(([from, to], i) => {
    // the rule in letters and the same rule in cells stand on one line on a wide stage and one under the other on a phone, the letters in the colours of their cells
    const letters = wordAt(s, `rule_${from}`, [`${from}→${to}`], [text.x, text.ys[i]], WORD_ROOM.narrow / 2, { tint: KIND_TINT });
    const before = s.own(`chain_${from}`, chainItem(from), { x: parts.from, y: rows[i], u });
    const arrow = s.arrow(parts.arrow[0], rows[i], parts.arrow[1], rows[i], { tone: "ink", weight: 2 });
    const after = s.own(`chain_${to}`, chainItem(to), { x: parts.to, y: rows[i], u });
    return [letters, before, arrow, after];
  });
  return names;
}

// --- step 3, grow ---

const GROW_AREA: Where = { wide: [3, 72, 5, 97], narrow: [4, 96, 2, 74] };
const GROW_COUNTER: Where = { wide: [76, 98, 10, 40], narrow: [4, 96, 78, 98] };

function grow(s: Sheet): string[] {
  const area = boxOf(s, GROW_AREA);
  // the step comes in with the first rewriting made: the words A and AB stand in rows of the size of the step `all`, with the lines from the letter to its descendants
  const start = ACT_START.grow;
  const rows = s.own("growth_alga", growthItem("alga", ALGA_WORDS[0], ALGA_RULES, ALGA_PASSES + 1, true), { x0: area.x0, y0: area.y0, x1: area.x1, y1: area.y1, n: start, lit: 0 });
  s.act("grow", (v) => ({ [rows]: { n: v } }));
  counterOf(s, boxOf(s, GROW_COUNTER), "word.length", ALGA_WORDS[passOf(start, ALGA_PASSES)].length, (read) => ALGA_WORDS[passOf(read.value(rows, "n"), ALGA_PASSES)].length);
  return [rows];
}

// --- step 4, all ---

const ALL_AREA: Where = { wide: [18, 82, 6, 94], narrow: [4, 96, 6, 94] };
// the second row comes in all at once, after the step has come in and the first row is seen lit
const ALL_AT = 1.4;
const ALL_OVER = 0.8;

function all(s: Sheet): string[] {
  const area = boxOf(s, ALL_AREA);
  const rows = s.own("growth_all", growthItem("all", ALGA_WORDS[2], ALGA_RULES, 2, true), { x0: area.x0, y0: area.y0, x1: area.x1, y1: area.y1, n: 0, lit: 1 });
  s.cue(rows, "n", 1, ALL_AT, ALL_OVER);
  return [rows];
}

// --- step 5, pen ---

// the three commands, each with its place: a box of the field in percent on each stage
const COMMANDS = ["F", "+", "-"];
const COMMAND_AREAS: { wide: Where["wide"]; narrow: Where["narrow"] }[] = [
  { wide: [3, 34, 8, 96], narrow: [4, 96, 2, 33] },
  { wide: [35, 66, 8, 96], narrow: [4, 96, 34, 66] },
  { wide: [67, 98, 8, 96], narrow: [4, 96, 67, 99] },
];
// the length of the arrow of the pen and of the line of a step in a picture of a command, on each stage
const PEN_ARROW = { wide: 6, narrow: 14 };
const STEP_LINE = { wide: 15, narrow: 36 };
// the arc of a turn: its radius in lengths of the arrow, and where its label stands in degrees from the right
const ARC_SHARE = 0.55;
const ARC_LABEL_GAP = 0.8;

function pen(s: Sheet): string[] {
  const [a, line] = [byStage(s, PEN_ARROW.wide, PEN_ARROW.narrow), byStage(s, STEP_LINE.wide, STEP_LINE.narrow)];
  const gap = nameGap(s);
  const arcs = arcItem(ROLE_TONES.ink, 1.5);
  const heroes: string[] = [];
  COMMANDS.forEach((command, i) => {
    const box = boxOf(s, COMMAND_AREAS[i]);
    const [cx, cy] = middle(box);
    const size = heightOf(s, "main");
    // the letter of the command stands over its picture on a wide stage and at the left of it on a phone
    const at: [number, number] = s.narrow ? [box.x0 + 4, cy] : [cx, box.y1 - size];
    s.own(`word_command_${command}`, wordItem(`command_${command}`, [command]), { x: at[0], y: at[1], w: 8, pass: 0, from: -1, to: -1 });
    const y = s.narrow ? cy : box.y0 + (box.y1 - box.y0) * 0.42;
    if (command === "F") {
      const x0 = cx - line / 2 + (s.narrow ? size * 1.5 : 0);
      s.arrow(x0, y, x0 + a, y, { tone: "muted", weight: 2 });
      heroes.push(s.seg(x0, y, x0 + line, y, { tone: "one", weight: 2 }));
      s.arrow(x0 + line, y, x0 + line + a, y, { tone: "two", weight: 2 });
      return;
    }
    // a turn: the pen stays where it is and faces another way, the angle between the two arrows is the arc with its number
    const turn = command === "+" ? KOCH.angle : -KOCH.angle;
    const px = cx - a * 0.4 + (s.narrow ? size * 1.5 : 0);
    const heading = (turn * Math.PI) / 180;
    s.arrow(px, y, px + a, y, { tone: "muted", weight: 2 });
    heroes.push(s.arrow(px, y, px + a * Math.cos(heading), y + a * Math.sin(heading), { tone: "two", weight: 2 }));
    const r = a * ARC_SHARE;
    s.own("arc", arcs, { x: px, y, r, a0: Math.min(0, turn), a1: Math.max(0, turn) });
    const half = (turn * Math.PI) / 360;
    const w = widthOf(s, "60°", "number");
    s.own("angle_mark", degreesItem("center"), { x: px + (r + gap * ARC_LABEL_GAP) * Math.cos(half) + w / 2, y: y + (r + gap * ARC_LABEL_GAP) * Math.sin(half) + (turn < 0 ? -1 : 1) * heightOf(s, "number") * 0.4, value: KOCH.angle });
  });
  return heroes;
}

// --- step 6, read ---

const READ_WORD = KOCH_WORDS[1];
const READ_WORDS = [READ_WORD];
// the area of the drawing leaves at its right the length of the arrow of the pen, which stands at the right end of the line when the word is read to its end, so the word over it is
// the middle of the drawing and its arrow together
const READ_AREA: Where = { wide: [10, 84, 30, 92], narrow: [4, 81, 46, 74] };
const READ_WORD_AT = { wide: 38, narrow: 62 };

function read(s: Sheet): string[] {
  const box = figureIn(boxOf(s, READ_AREA), READ_WORDS, KOCH.angle, 1);
  const word = wordAt(s, "koch_read", READ_WORDS, [50, byStage(s, READ_WORD_AT.wide, READ_WORD_AT.narrow)], byStage(s, WORD_ROOM.wide, WORD_ROOM.narrow), { solo: true });
  // the step comes in with the first letter done and lit; the arrow of the pen is twice the usual one, the pen being what the reader follows
  const drawing = s.own("pen_koch_read", penItem("koch_read", READ_WORDS, 1, PEN_WEIGHT, PEN_ARROW_PX), { bx0: box.x0, by0: box.y0, bx1: box.x1, by1: box.y1, angle: KOCH.angle, pass: 0, k: ACT_START.read, arrow: 1 }, { solo: true });
  s.act("read", (v) => ({ [drawing]: { k: v } }));
  // the letter lit is the one the pen is doing or has just done, so the frame and the pen can never disagree
  const lit = (reading: Read<Items>): number => Math.ceil(reading.value(drawing, "k") - 1e-9) - 1;
  s.link(word, "from", lit);
  s.link(word, "to", lit);
  return [word, drawing];
}

// --- step 7, koch ---

// the rule of the first chapter as a drawing: a segment and the broken line with a tooth, the same Koch item as there; and the same rule in letters under it
const KOCH_ITEM = kochOf(ROLE_TONES.one, 1);
const RULE_LETTERS = `F→${ruleOf(KOCH.rules, "F")}`;
// the letters F of the rule in letters: the sides of the broken line are tied to these four
const F_PLACES = [...RULE_LETTERS].flatMap((c, i) => (c === "F" && i > 0 ? [i] : []));
// the width of the broken line, in the widths of the word it is tied to, and its largest width
const POLYLINE_WORDS = 2;
const POLYLINE_MOST = { wide: 40, narrow: 64 };
type KochRows = { base: number; word: number };
const KOCH_ROWS: { wide: KochRows; narrow: KochRows } = {
  wide: { base: 19, word: 10 },
  narrow: { base: 39, word: 27 },
};
// the height of the tooth of the broken line over its base, in its widths
const TOOTH = Math.max(...kochPoints(1).map((q) => q[1]));
// the arrow between the segment and the broken line stands wholly in the space between them: this many gaps clear of the segment and of the top of the tooth, and this long
const ARROW_CLEAR = 1.5;
const ARROW_LENGTH = { wide: 5, narrow: 9 };

function koch(s: Sheet): string[] {
  const rows = byStage(s, KOCH_ROWS.wide, KOCH_ROWS.narrow);
  const width = Math.min(POLYLINE_WORDS * wordWidth(s, KOCH_WORDS[1].length), byStage(s, POLYLINE_MOST.wide, POLYLINE_MOST.narrow));
  const [cx, x0] = [50, 50 - width / 2];
  const [clear, top] = [ARROW_CLEAR * nameGap(s), rows.base + TOOTH * width];
  const arrowLength = byStage(s, ARROW_LENGTH.wide, ARROW_LENGTH.narrow);
  const segmentY = top + 2 * clear + arrowLength;
  const segment = s.own("koch_rule", KOCH_ITEM, { x0, y0: segmentY, x1: x0 + width, lv: 0 });
  s.arrow(cx, segmentY - clear, cx, top + clear, { tone: "ink", weight: 2 });
  const polyline = s.own("koch_rule", KOCH_ITEM, { x0, y0: rows.base, x1: x0 + width, lv: PER_LEVEL });
  // the word is set so that the letters of the rewritten part stand under the broken line, the whole rule being one letter and an arrow longer
  const textX = cx - PITCH * heightOf(s, "main");
  const text = wordAt(s, "koch_rule", [RULE_LETTERS], [textX, rows.word], byStage(s, WORD_ROOM.wide, WORD_ROOM.narrow));
  const sides = kochPoints(1);
  const starts = F_PLACES.map((_, i): [number, number] => [x0 + ((sides[i][0] + sides[i + 1][0]) / 2) * width, rows.base + ((sides[i][1] + sides[i + 1][1]) / 2) * width]);
  const joins: Record<string, number> = { x: textX, y: rows.word };
  starts.forEach(([a, b], i) => Object.assign(joins, { [`a${i}`]: a, [`b${i}`]: b }));
  s.own("koch_joins", joinsItem(F_PLACES, RULE_LETTERS.length), joins);
  return [segment, polyline, text];
}

// --- step 8, pass ---

const PASS_AREA: Where = { wide: [4, 72, 24, 95], narrow: [4, 96, 24, 56] };
const PASS_COUNTER: Where = { wide: [76, 98, 26, 60], narrow: [4, 96, 62, 82] };
const PASS_WORD_AT = { wide: 41, narrow: 92 };
// the step of the pen is this many times shorter with each pass, so the picture stays in its frame
const SHRINK = 3;

function pass(s: Sheet): string[] {
  const box = figureIn(boxOf(s, PASS_AREA), KOCH_WORDS, KOCH.angle, SHRINK);
  const word = wordAt(s, "koch_pass", KOCH_WORDS, [50, byStage(s, PASS_WORD_AT.wide, PASS_WORD_AT.narrow)], byStage(s, WORD_ROOM.wide, WORD_ROOM.narrow), { solo: true });
  const drawing = s.own("pen_koch_pass", penItem("koch_pass", KOCH_WORDS, SHRINK, DRAWING_WEIGHT), { bx0: box.x0, by0: box.y0, bx1: box.x1, by1: box.y1, angle: KOCH.angle, pass: 0, k: 1e9, arrow: 0 }, { solo: true });
  s.act("pass", (v) => ({ [word]: { pass: v } }));
  s.link(drawing, "pass", (read) => read.value(word, "pass"));
  counterOf(s, boxOf(s, PASS_COUNTER), "f.count", 1, (read) => countOf(KOCH_WORDS[passOf(read.value(word, "pass"), KOCH_PASSES)], "F"));
  return [word, drawing];
}

// --- step 9, scale ---

// the three drawings are the passes 0 to 2, each in a box of the same width; the caption of a drawing (the step of the pen) is beside it on a wide stage and under it on a phone
const SCALE_PASSES = [0, 1, 2];
const SCALE_STEPS = ["1", "1/3", "1/9"];
const SCALE_AREAS: Where[] = [
  { wide: [4, 56, 6, 35], narrow: [4, 96, 3, 25] },
  { wide: [4, 56, 36, 65], narrow: [4, 96, 35, 57] },
  { wide: [4, 56, 66, 95], narrow: [4, 96, 67, 89] },
];
// how far under the area of a drawing the caption stands on a phone, in stage units
const SCALE_CAPTION_DROP = 8;

function scale(s: Sheet): string[] {
  const words = KOCH_WORDS.slice(0, SCALE_PASSES.length);
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const heroes = SCALE_PASSES.map((k) => {
    const area = boxOf(s, SCALE_AREAS[k]);
    const box = figureIn(area, words, KOCH.angle, SHRINK);
    const drawing = s.own("pen_koch_scale", penItem("koch_scale", words, SHRINK, DRAWING_WEIGHT), { bx0: box.x0, by0: box.y0, bx1: box.x1, by1: box.y1, angle: KOCH.angle, pass: k, k: 1e9, arrow: 0 });
    // the caption: the name of the step of the pen and its length after it; beside the drawing on a wide stage, under it on a phone
    const head = widthOf(s, s.book.word("pen.step"), "label");
    const centre = (area.y0 + area.y1) / 2;
    const [x, y] = s.narrow ? [box.x0, area.y0 - SCALE_CAPTION_DROP + 0.5 * lab] : [box.x1 + 4 * gap, centre];
    s.label("pen.step", x, y, { align: "left" });
    s.lit(x + head + 4 * gap, y, SCALE_STEPS[k], { tone: "ink", align: "left" });
    return drawing;
  });
  return heroes;
}

// --- step 10, angle ---

const ANGLE_AREA: Where = { wide: [4, 72, 24, 95], narrow: [4, 96, 22, 68] };
const ANGLE_COUNTER: Where = { wide: [76, 98, 26, 60], narrow: [4, 96, 72, 92] };

function angle(s: Sheet): string[] {
  const text = [KOCH_WORDS[KOCH_PASSES]];
  const box = boxOf(s, ANGLE_AREA);
  const word = wordAt(s, "koch_angle", text, [50, byStage(s, PASS_WORD_AT.wide, PASS_WORD_AT.narrow)], byStage(s, WORD_ROOM.wide, WORD_ROOM.narrow));
  const drawing = s.own("pen_koch_angle", penItem("koch_angle", text, 1, DRAWING_WEIGHT), { bx0: box.x0, by0: box.y0, bx1: box.x1, by1: box.y1, angle: KOCH.angle, pass: 0, k: 1e9, arrow: 0 }, { solo: true });
  s.act("angle", (v) => ({ [drawing]: { angle: v } }));
  counterOf(s, boxOf(s, ANGLE_COUNTER), "angle.slider", KOCH.angle, (read) => read.value(drawing, "angle"), { degrees: true });
  return [drawing, word];
}

// --- step 11, snow ---

const SNOW_AREA: Where = { wide: [20, 80, 22, 96], narrow: [4, 96, 20, 92] };

function snow(s: Sheet): string[] {
  const box = figureIn(boxOf(s, SNOW_AREA), SNOW_WORDS, KOCH.angle, SHRINK);
  const word = wordAt(s, "snow", SNOW_WORDS, [50, byStage(s, PASS_WORD_AT.wide, PASS_WORD_AT.narrow)], byStage(s, WORD_ROOM.wide, WORD_ROOM.narrow), { solo: true });
  const drawing = s.own("pen_snow", penItem("snow", SNOW_WORDS, SHRINK, DRAWING_WEIGHT), { bx0: box.x0, by0: box.y0, bx1: box.x1, by1: box.y1, angle: KOCH.angle, pass: 0, k: 1e9, arrow: 0 }, { solo: true });
  s.act("snow", (v) => ({ [word]: { pass: v } }));
  s.link(drawing, "pass", (read) => read.value(word, "pass"));
  return [word, drawing];
}

export const FIRST_STEPS: Plan[] = [
  { id: "alga", layout: "solo", build: alga },
  { id: "rules", layout: "pair", build: rules },
  { id: "grow", layout: "pair", acts: ["grow"], build: grow },
  { id: "all", layout: "solo", build: all },
  { id: "pen", layout: "solo", build: pen },
  { id: "read", layout: "pair", acts: ["read"], build: read },
  { id: "koch", layout: "pair", build: koch },
  { id: "pass", layout: "pair", acts: ["pass"], build: pass },
  { id: "scale", layout: "solo", build: scale },
  { id: "angle", layout: "pair", acts: ["angle"], build: angle },
  { id: "snow", layout: "pair", acts: ["snow"], build: snow },
];
