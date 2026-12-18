import { arcItem } from "@/scenes/fractals/lsystemAItems";
import { ACT_RANGE_B, ACT_START_B } from "@/scenes/fractals/lsystemBActs";
import {
  ALL,
  BRANCH_WORD,
  BUSH_ANGLE,
  BUSH_SHRINK,
  BUSH_WORDS,
  CHANCE_WORD,
  CURVE_KEYS,
  GAME_LAYER,
  PLANT,
  PLANT_ASPECT,
  PEN_ARROW_PX,
  PLANT_LAYER,
  TRIANGLE_HEIGHT,
  heavyLayer,
  TWIG,
  boundsOf,
  bushItem,
  bushPicture,
  fitBush,
  ruleRows,
  stateAt,
  turtleItem,
  uprightRot,
} from "@/scenes/fractals/lsystemBItems";
import { PITCH, boxOf, byStage, counterOf, countOf, degreesItem, passOf, wordItem } from "@/scenes/fractals/lsystemKit";
import type { Tint, Where } from "@/scenes/fractals/lsystemKit";
import type { Plan, Sheet } from "@/scenes/fractals/lsystemSheet";
import { clusterLayerOf, layerAt, MAIN } from "@/scenes/fractals/dlaKit";
import { fitFigure } from "@/scenes/fractals/similarKit";
import { TEXT_SIZES, frameBox, unitPx } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { heightOf, lineMark, nameGap, widthOf } from "@/scenes/stage/measure";
import type { Mark } from "@/scenes/stage/place";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { splitEven } from "@/scenes/stage/sheet";
import type { Base, Box } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";
import { COUNTS } from "@/systems/aggregate";
import { LSYS_PRESETS, expand, parseRules } from "@/systems/lsystem";

/**
 * steps 12 to 21 of the page on rewriting systems (branch, stack, twig, bush, self, bud, chance, curves, same, next): the two brackets that give the pen a memory, the word with
 * brackets read letter by letter, the rule that makes a stem with two twigs, the bush that grows from it, a branch of the bush enlarged to the bush of the pass before, the bud
 * that only rewrites, the plants a chance shakes, three other curves, the triangle of the game of chance beside the one of the pen, and the bush beside a cluster that chance grows.
 * the acts are named like their steps (`lsystemBActs.ts`); the first half of the chapter is in `lsystemA.ts`
 */

// the room of the word on a stage, in stage units, and the line of the word at the top of the field
const WORD_ROOM = { wide: 94, narrow: 92 };
const WORD_Y = { wide: 41, narrow: 92 };
// the weight of the thin lines of a drawing
const THIN = 1;
const ONE = ROLE_TONES.one;
const TWO = ROLE_TONES.two;

const mid = (box: Box): Point => [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

/** a word of a list set in letters at a place; `solo` for a word whose lit letter follows the picture through a link */
function wordAt(s: Sheet, key: string, words: readonly string[], at: Point, o: { tint?: Tint; solo?: boolean; lit?: number } = {}): string {
  const room = byStage(s, WORD_ROOM.wide, WORD_ROOM.narrow);
  const lit = o.lit ?? -1;
  return s.own(`word_${key}`, wordItem(key, words, o.tint), { x: at[0], y: at[1], w: room, pass: 0, from: lit, to: lit }, o.solo ? { solo: true } : {});
}

/** a word of one row that starts at `left` and not at its middle */
function rowAt(s: Sheet, key: string, text: string, left: number, y: number, o: { tint?: Tint; lit?: number; off?: boolean } = {}): string {
  const width = text.length * PITCH * heightOf(s, "main");
  const lit = o.lit ?? -1;
  return s.own(`word_${key}`, wordItem(key, [text], o.tint), { x: left + width / 2, y, w: width + 1, pass: 0, from: lit, to: lit }, o.off ? { off: true } : {});
}

/** a label of the table that stands in `rows` lines with its left edge at `left` and its middle at the height `y` */
function captionAt(s: Sheet, id: string, left: number, y: number, rows: number, o: Base = {}): string {
  const lines = splitEven(s.book.word(id), rows);
  const width = Math.max(...lines.map((line) => widthOf(s, line, "label")));
  return s.caption(id, left + width / 2, y, rows, { tone: "ink", ...o });
}

/** the letter of a word that the pen is doing or has just done, from the number of letters it has read: the frame and the pen can never disagree */
const litOf = (k: number): number => Math.ceil(k - 1e-9) - 1;
/** the colour of the letter X, the bud: the colour of the comparison, so the letter that is not drawn stands out from the letters that are */
const BUD_TINT: Tint = (letter) => (letter === "X" ? TWO() : ROLE_TONES.ink());

// --- step 12, branch ---

// on a phone the top of the area stands lower than the word over it by the arrow of the pen, so the stem does not meet the letters
const BRANCH_AREA: Where = { wide: [34, 54, 20, 97], narrow: [12, 40, 24, 86] };
const BRANCH_STEPS = [
  { k: 1, at: 0.8, over: 0.8 },
  { k: 2, at: 1.8, over: 0.4 },
  { k: 4, at: 2.4, over: 1.2 },
  { k: 5, at: 3.8, over: 0.4 },
  { k: BRANCH_WORD.length, at: 4.4, over: 0.8 },
];
const BRANCH_NOTE_AT = 2;

function branch(s: Sheet): string[] {
  const fit = fitBush([BRANCH_WORD], BUSH_ANGLE, 1, boxOf(s, BRANCH_AREA));
  const word = wordAt(s, "branch", [BRANCH_WORD], [50, byStage(s, WORD_Y.wide, WORD_Y.narrow)], { solo: true });
  const drawing = s.own("bush_branch", bushItem("branch", [BRANCH_WORD], 1, { weight: 2, tone: ONE, memo: true }), { x: fit.x, y: fit.y, s0: fit.s0, rot: 0, angle: BUSH_ANGLE, pass: 0, k: 0, arrow: 1 }, { solo: true });
  for (const { k, at, over } of BRANCH_STEPS) s.cue(drawing, "k", k, at, over);
  const lit = (read: Read<Items>): number => litOf(read.value(drawing, "k"));
  s.link(word, "from", lit);
  s.link(word, "to", lit);
  // the note stands beside the ring of the place that was remembered, on the side the twig does not go to
  captionAt(s, "remember.note", fit.x + 3 * nameGap(s), fit.y + fit.s0, byStage(s, 1, 3), { at: BRANCH_NOTE_AT });
  return [drawing, word];
}

// --- step 13, stack ---

// the top of the area leaves the length of the arrow of the pen under the word, which the arrow reaches when the pen stands at the top of the stem
const STACK_AREA: Where = { wide: [30, 70, 32, 97], narrow: [10, 90, 32, 90] };

function stack(s: Sheet): string[] {
  const fit = fitBush([TWIG], BUSH_ANGLE, 1, boxOf(s, STACK_AREA));
  const word = wordAt(s, "stack", [TWIG], [50, byStage(s, WORD_Y.wide, WORD_Y.narrow)], { solo: true });
  // the step comes in with the first letter done and lit
  const drawing = s.own("bush_stack", bushItem("stack", [TWIG], 1, { weight: 2, tone: ONE, memo: true, arrowPx: PEN_ARROW_PX }), { x: fit.x, y: fit.y, s0: fit.s0, rot: 0, angle: BUSH_ANGLE, pass: 0, k: ACT_START_B.stack, arrow: 1 }, { solo: true });
  s.act("stack", (v) => ({ [drawing]: { k: v } }));
  const lit = (read: Read<Items>): number => litOf(read.value(drawing, "k"));
  s.link(word, "from", lit);
  s.link(word, "to", lit);
  return [drawing, word];
}

// --- step 14, twig ---

const TWIG_AREAS: Where[] = [
  { wide: [14, 38, 22, 97], narrow: [6, 38, 18, 92] },
  { wide: [58, 82, 22, 97], narrow: [58, 90, 18, 92] },
];
const TWIG_ARROW = { wide: [41, 55], narrow: [42, 54] };
const TWIG_RULE = `F→${TWIG}`;
// the arc of the angle at the first twig stands this share of a twig out, and the number of degrees is set where there is room beside it
const TWIG_ARC = 0.45;

function twig(s: Sheet): string[] {
  const words = [BUSH_WORDS[0], TWIG];
  const [left, right] = TWIG_AREAS.map((where) => boxOf(s, where));
  const [fitL, fitR] = [fitBush(words, BUSH_ANGLE, BUSH_SHRINK, left), fitBush(words, BUSH_ANGLE, BUSH_SHRINK, right)];
  const [one, rule] = [bushItem("twig_one", words, BUSH_SHRINK, { weight: 2, tone: ONE }), bushItem("twig_rule", words, BUSH_SHRINK, { weight: 2, tone: ONE })];
  const text = wordAt(s, "twig_rule", [TWIG_RULE], [50, byStage(s, WORD_Y.wide, WORD_Y.narrow)]);
  const segment = s.own("bush_twig_one", one, { x: fitL.x, y: fitL.y, s0: fitL.s0, rot: 0, angle: BUSH_ANGLE, pass: 0, k: ALL, arrow: 0 });
  const [ax, ay] = [byStage(s, TWIG_ARROW.wide, TWIG_ARROW.narrow), (left.y0 + left.y1) / 2];
  s.arrow(ax[0], ay, ax[1], ay, { tone: "ink", weight: 2 });
  const stem = s.own("bush_twig_rule", rule, { x: fitR.x, y: fitR.y, s0: fitR.s0, rot: 0, angle: BUSH_ANGLE, pass: 1, k: ALL, arrow: 0 });
  // the angle of the first twig: an arc from the stem to the twig, and its number at the nearest place the lines of the drawing leave free
  const step = fitR.s0 / BUSH_SHRINK;
  const at: Point = [fitR.x, fitR.y + step];
  const r = step * TWIG_ARC;
  s.own("arc", arcItem(ROLE_TONES.ink, 1.5), { x: at[0], y: at[1], r, a0: 90, a1: 90 + BUSH_ANGLE });
  const picture = bushPicture(words, BUSH_SHRINK, { x: fitR.x, y: fitR.y, s0: fitR.s0, rot: 0, angle: BUSH_ANGLE, pass: 1, k: ALL, arrow: 0 }, 0);
  const unit = unitPx(s.narrow);
  const avoid: Mark[] = [...picture.runs.map((run) => lineMark(run, { unit }, 2)), { pts: Array.from({ length: 9 }, (_, i): Point => [at[0] + r * Math.cos(((90 + (BUSH_ANGLE * i) / 8) * Math.PI) / 180), at[1] + r * Math.sin(((90 + (BUSH_ANGLE * i) / 8) * Math.PI) / 180)]), r: 1 / unit }];
  const half = ((90 + BUSH_ANGLE / 2) * Math.PI) / 180;
  const place = s.room(`${BUSH_ANGLE}°`, [at[0] + (r + nameGap(s)) * Math.cos(half), at[1] + (r + nameGap(s)) * Math.sin(half)], { role: "number", avoid });
  s.own("angle_mark", degreesItem("center"), { x: place[0], y: place[1], value: BUSH_ANGLE });
  return [stem, segment, text];
}

// --- step 15, bush ---

const BUSH_AREA: Where = { wide: [8, 68, 22, 98], narrow: [8, 92, 14, 80] };
const BUSH_COUNTER: Where = { wide: [74, 98, 26, 60], narrow: [4, 96, 82, 99] };

function bush(s: Sheet): string[] {
  const fit = fitBush(BUSH_WORDS, BUSH_ANGLE, BUSH_SHRINK, boxOf(s, BUSH_AREA));
  const word = wordAt(s, "bush", BUSH_WORDS, [50, byStage(s, WORD_Y.wide, WORD_Y.narrow)], { solo: true });
  const drawing = s.own("bush_bush", bushItem("bush", BUSH_WORDS, BUSH_SHRINK, { weight: THIN + 0.5, tone: ONE }), { x: fit.x, y: fit.y, s0: fit.s0, rot: 0, angle: BUSH_ANGLE, pass: 0, k: ALL, arrow: 0 }, { solo: true });
  s.act("bush", (v) => ({ [word]: { pass: v } }));
  s.link(drawing, "pass", (read) => read.value(word, "pass"));
  counterOf(s, boxOf(s, BUSH_COUNTER), "f.count", 1, (read) => countOf(BUSH_WORDS[passOf(read.value(word, "pass"), ACT_RANGE_B.bush.max)], "F"));
  return [word, drawing];
}

// --- step 16, self ---

// the bush of the third pass with its frame, the branch the frame holds enlarged, and the bush of the pass before it: the last two stand at one scale
// each picture has its caption under it, so the areas stop above the bottom of the field by the room of a caption
const SELF_AREAS: { big: Where; enlarged: Where; before: Where } = {
  big: { wide: [3, 35, 6, 86], narrow: [4, 96, 2, 42] },
  enlarged: { wide: [38, 67, 6, 86], narrow: [4, 48, 54, 78] },
  before: { wide: [70, 98, 6, 86], narrow: [52, 96, 54, 78] },
};
// the five parts the bush of the third pass is made of, by the bush of the second pass: the pen draws a stem part, a twig to the left, a stem part, a twig to the right, a stem part
const THIRD = BUSH_WORDS.slice(0, 4);
const PART_END = stateAt(BUSH_WORDS[2], BUSH_ANGLE, BUSH_WORDS[2].length);
const PARTS: { at: Point; rot: number }[] = [
  { at: [0, 0], rot: 0 },
  { at: [PART_END.x, PART_END.y], rot: BUSH_ANGLE },
  { at: [PART_END.x, PART_END.y], rot: 0 },
  { at: [2 * PART_END.x, 2 * PART_END.y], rot: -BUSH_ANGLE },
  { at: [2 * PART_END.x, 2 * PART_END.y], rot: 0 },
];
// the room round a branch that its frame keeps, in stage units
const FRAME_PAD = 0.6;

/** where everything of the step stands on a stage: the bush and the box of each branch in it, and the enlarged branch in its room */
export function selfPlan(narrow: boolean) {
  const frame = (where: Where): Box => frameBox(narrow, narrow ? where.narrow : where.wide);
  const [big, enlarged, before] = [frame(SELF_AREAS.big), frame(SELF_AREAS.enlarged), frame(SELF_AREAS.before)];
  const fit = fitBush(THIRD, BUSH_ANGLE, BUSH_SHRINK, big);
  const unit3 = fit.s0 * BUSH_SHRINK ** -3;
  const second = BUSH_WORDS[2];
  const boxes = PARTS.map((part): Box => {
    const b = boundsOf(second, BUSH_ANGLE, part.rot);
    return { x0: fit.x + (part.at[0] + b.x0) * unit3 - FRAME_PAD, y0: fit.y + (part.at[1] + b.y0) * unit3 - FRAME_PAD, x1: fit.x + (part.at[0] + b.x1) * unit3 + FRAME_PAD, y1: fit.y + (part.at[1] + b.y1) * unit3 + FRAME_PAD };
  });
  // the enlarged branch is turned back upright, stem up, whichever branch of the bush it is, so it stands as the bush of the pass before does: one scale for both, the largest at which
  // the one in the smaller room still fits
  const b = boundsOf(second, BUSH_ANGLE, 0);
  const unit2 = Math.min(...[enlarged, before].map((room) => Math.min((room.x1 - room.x0) / (b.x1 - b.x0), (room.y1 - room.y0) / (b.y1 - b.y0))));
  const placed = (room: Box) => {
    const [mx, my] = mid(room);
    return { x: mx - ((b.x0 + b.x1) / 2) * unit2, y: my - ((b.y0 + b.y1) / 2) * unit2, s0: unit2 * BUSH_SHRINK ** 2, rot: 0 };
  };
  // `turns` is how far each branch is turned in the bush: the enlarged one is drawn turned back by that much
  return { big, fit, unit3, unit2, boxes, centres: boxes.map(mid), turns: PARTS.map((part) => part.rot), rooms: { big, enlarged, before }, enlarged: placed(enlarged), before: placed(before) };
}

/** which branch of the bush a stage point is nearest to: the number of its part, from 0 to 4 */
export function branchAt(x: number, y: number, narrow: boolean): number {
  const { centres } = selfPlan(narrow);
  return centres.reduce((best, c, i) => (Math.hypot(c[0] - x, c[1] - y) < Math.hypot(centres[best][0] - x, centres[best][1] - y) ? i : best), 0);
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

function self(s: Sheet): string[] {
  const plan = selfPlan(s.narrow);
  const start = ACT_START_B.self;
  const props = (x: number, y: number, s0: number, rot: number, pass: number) => ({ x, y, s0, rot, angle: BUSH_ANGLE, pass, k: ALL, arrow: 0 });
  const bigOne = s.own("bush_self_big", bushItem("self_big", BUSH_WORDS, BUSH_SHRINK, { weight: THIN, tone: ONE }), props(plan.fit.x, plan.fit.y, plan.fit.s0, 0, 3));
  const frame = s.frame(plan.boxes[start].x0, plan.boxes[start].y0, plan.boxes[start].x1, plan.boxes[start].y1, { tone: "two", weight: 2 });
  const first = plan.enlarged;
  const zoomed = s.own("bush_self_zoom", bushItem("self_zoom", BUSH_WORDS, BUSH_SHRINK, { weight: THIN + 0.5, tone: TWO }), props(first.x, first.y, first.s0, first.rot, 2), { solo: true });
  const earlier = s.own("bush_self_before", bushItem("self_before", BUSH_WORDS, BUSH_SHRINK, { weight: THIN + 0.5, tone: ONE }), props(plan.before.x, plan.before.y, plan.before.s0, 0, 2));
  // the branch the frame is on is the value of the act; a value between two whole ones is the frame on its way
  s.act("self", (v) => {
    const k = Math.max(0, Math.min(PARTS.length - 1, Math.floor(v)));
    const [a, b, t] = [k, Math.min(PARTS.length - 1, k + 1), clamp01(v - k)];
    const [boxA, boxB] = [plan.boxes[a], plan.boxes[b]];
    return { [frame]: { x0: lerp(boxA.x0, boxB.x0, t), y0: lerp(boxA.y0, boxB.y0, t), x1: lerp(boxA.x1, boxB.x1, t), y1: lerp(boxA.y1, boxB.y1, t) } };
  });
  // the three pictures are named under them, each centred on its room
  const rooms = [
    ["self.whole", plan.rooms.big],
    ["self.zoom", plan.rooms.enlarged],
    ["self.before", plan.rooms.before],
  ] as const;
  const [gap, lab] = [nameGap(s), heightOf(s, "label")];
  for (const [id, room] of rooms) {
    const rows = id === "self.whole" ? 1 : byStage(s, 1, 2);
    const [x, y] = [(room.x0 + room.x1) / 2, room.y0 - gap - lab / 2 - ((rows - 1) / 2) * lab * 1.3];
    s.caption(id, x, y, rows, { tone: "ink" });
  }
  return [bigOne, zoomed, earlier];
}

// --- step 17, bud ---

// on a phone the plant stands over the rules at the full width the height allows, and the rules, set in rows that fit the width, and the note stand under it
const BUD_AREA: Where = { wide: [52, 98, 4, 97], narrow: [4, 96, 2, 48] };
const BUD_ROWS = ruleRows(PLANT.rules);
const BUD_LEFT = { wide: 4, narrow: 4 };
const BUD_TOP = { wide: 40, narrow: 47 };
// the distance between two rows of the rules, in heights of the text
const BUD_PITCH = { wide: 1.5, narrow: 1.25 };
// the height of a line of a caption in heights of its text
const LINE_SHARE = 1.3;

function bud(s: Sheet): string[] {
  const [left, top, pitch] = [byStage(s, BUD_LEFT.wide, BUD_LEFT.narrow), byStage(s, BUD_TOP.wide, BUD_TOP.narrow), heightOf(s, "main") * byStage(s, BUD_PITCH.wide, BUD_PITCH.narrow)];
  BUD_ROWS.forEach((text, i) => rowAt(s, `bud_${i}`, text, left, top - i * pitch, { tint: BUD_TINT, lit: i === 0 ? 0 : -1 }));
  // the note of the bud is in the colour of the letter it names
  const noteRows = 2;
  const noteY = top - (BUD_ROWS.length - 1) * pitch - heightOf(s, "main") / 2 - nameGap(s) - (noteRows * heightOf(s, "label") * LINE_SHARE) / 2;
  captionAt(s, "bud.note", left, noteY, noteRows, { tone: "two" });
  const box = fitFigure(boxOf(s, BUD_AREA), PLANT_ASPECT);
  return [heavyLayer(s, "plant", PLANT_LAYER, box)];
}

// --- step 18, chance ---

const CHANCE_AREAS: Where[] = [
  { wide: [3, 33, 8, 96], narrow: [2, 33, 20, 84] },
  { wide: [35, 65, 8, 96], narrow: [35, 66, 20, 84] },
  { wide: [67, 97, 8, 96], narrow: [67, 98, 20, 84] },
];
// the three plants are the plant of the experiment at a few passes; each has its seed, and the presses of the button take three new ones
const seedOf = (press: number, plant: number): number => 3 * Math.round(press) + plant + 1;

function chance(s: Sheet): string[] {
  const item = turtleItem("chance", CHANCE_WORD, PLANT.angle, { weight: THIN, tone: ONE, base: true });
  const plants = CHANCE_AREAS.map((where, i) => {
    const box = boxOf(s, where);
    return s.own(`plant_${i}`, item, { x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1, jitter: ACT_START_B.jitter, seed: seedOf(ACT_START_B.chance, i) }, { solo: true });
  });
  s.act("jitter", (v) => Object.fromEntries(plants.map((p) => [p, { jitter: v }])));
  s.act("chance", (v) => Object.fromEntries(plants.map((p, i) => [p, { seed: seedOf(v, i) }])));
  return plants;
}

// --- step 19, curves ---

const CURVE_AREA: Where = { wide: [4, 56, 8, 97], narrow: [6, 94, 4, 64] };
const CURVE_RULES = { wide: { left: 62, top: 36 }, narrow: { left: 12, top: 30 } };
// each curve is drawn at its own number of passes: those of its preset, and the Sierpinski arrowhead one fewer, so its triangle stands on its base
const CURVE_PASSES = [LSYS_PRESETS.dragon.passes, LSYS_PRESETS["Sierpinski arrowhead"].passes, LSYS_PRESETS["Gosper flowsnake"].passes];
const CURVE_PRESETS = [LSYS_PRESETS.dragon, LSYS_PRESETS["Sierpinski arrowhead"], LSYS_PRESETS["Gosper flowsnake"]];
export const CURVE_WORDS: string[] = CURVE_PRESETS.map((p, i) => expand(p.axiom, parseRules(p.rules), CURVE_PASSES[i], 1_000_000).word);
const shownBy = (v: number, k: number): number => clamp01(1 - Math.abs(v - k));

function curves(s: Sheet): string[] {
  const box = boxOf(s, CURVE_AREA);
  const { left, top } = byStage(s, CURVE_RULES.wide, CURVE_RULES.narrow);
  const pitch = heightOf(s, "main") * 1.5;
  const rules = CURVE_PRESETS.map((preset) => ruleRows(preset.rules));
  const figures = CURVE_PRESETS.map((preset, i) => s.own(`curve_${i}`, turtleItem(`curve_${CURVE_KEYS[i]}`, CURVE_WORDS[i], preset.angle, { weight: THIN, tone: ONE }), { x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1, jitter: 0, seed: 1 }, { off: true }));
  const rows = rules.map((list, i) => list.map((text, j) => rowAt(s, `curve_${i}_${j}`, text, left, top - j * pitch, { off: true })));
  s.act("curves", (v) => Object.fromEntries([...figures.map((f, i) => [f, { alpha: shownBy(v, i) }]), ...rows.flatMap((list, i) => list.map((r) => [r, { alpha: shownBy(v, i) }]))]));
  return figures;
}

// --- step 20, same ---

// on both stages the two triangles stand side by side at one size, each with its record under it
const SAME_AREAS: { game: Where; pen: Where } = {
  game: { wide: [4, 48, 8, 60], narrow: [3, 47, 12, 52] },
  pen: { wide: [52, 96, 8, 60], narrow: [53, 97, 12, 52] },
};
// the three maps of the game of chance, as formulas under its triangle, and the two rules of the pen under its triangle: the formulas are worked out from the maps of the preset
const SAME_FORMULAS = [
  { tex: "\\tfrac12(x,y)", chars: 8 },
  { tex: "\\tfrac12(x,y)+(\\tfrac12,0)", chars: 13 },
  { tex: "\\tfrac12(x,y)+(\\tfrac14,\\tfrac{\\sqrt3}{4})", chars: 15 },
];
// the line of the first row under each triangle, and the distance between two rows in heights of the main text; on a phone the records are centred under their triangles, and the maps
// are set in the size of a calculation, so a map is no wider than the triangle over it
const SAME_ROWS = { wide: { game: 14.5, pen: 14.5 }, narrow: { game: 38, pen: 38 } };
const SAME_PITCH = { wide: 1.6, narrow: 1.25 };
const ARROWHEAD = LSYS_PRESETS["Sierpinski arrowhead"];
const ARROWHEAD_PASSES = 6;
export const ARROWHEAD_WORD: string = expand(ARROWHEAD.axiom, parseRules(ARROWHEAD.rules), ARROWHEAD_PASSES, 1_000_000).word;
export const ARROWHEAD_TURN: number = uprightRot(ARROWHEAD_WORD, ARROWHEAD.angle, 1 / TRIANGLE_HEIGHT);

function same(s: Sheet): string[] {
  const [game, pen] = [fitFigure(boxOf(s, SAME_AREAS.game), TRIANGLE_HEIGHT), fitFigure(boxOf(s, SAME_AREAS.pen), TRIANGLE_HEIGHT)];
  const layer = heavyLayer(s, "game", GAME_LAYER, game);
  const line = s.own("arrowhead", turtleItem("arrowhead", ARROWHEAD_WORD, ARROWHEAD.angle, { weight: THIN + 0.5, tone: ONE, rot: ARROWHEAD_TURN }), { x0: pen.x0, y0: pen.y0, x1: pen.x1, y1: pen.y1, jitter: 0, seed: 1 });
  const rows = byStage(s, SAME_ROWS.wide, SAME_ROWS.narrow);
  const pitch = heightOf(s, "main") * byStage(s, SAME_PITCH.wide, SAME_PITCH.narrow);
  // a map stands at the left edge of its triangle on a wide stage and at its middle on a phone
  const mapSize = s.narrow ? { px: TEXT_SIZES.calc } : {};
  SAME_FORMULAS.forEach(({ tex, chars }, i) => {
    const width = chars * 0.5 * heightOf(s, s.narrow ? "calc" : "main");
    s.formula(() => tex, s.narrow ? (game.x0 + game.x1) / 2 : game.x0 + width / 2, rows.game - i * pitch, { chars, ...mapSize }, { tone: "ink" });
  });
  ruleRows(ARROWHEAD.rules).forEach((text, i) => {
    const width = text.length * PITCH * heightOf(s, "main");
    rowAt(s, `same_${i}`, text, s.narrow ? (pen.x0 + pen.x1) / 2 - width / 2 : pen.x0, rows.pen - i * pitch);
  });
  return [layer, line];
}

// --- step 21, next ---

// on a phone the two pictures stand side by side, each the width of half the field, with its note in two lines under it
const NEXT_AREAS: { bush: Where; cluster: Where } = {
  bush: { wide: [6, 44, 4, 80], narrow: [3, 49, 12, 62] },
  cluster: { wide: [56, 94, 4, 80], narrow: [51, 97, 12, 62] },
};
/** the window of the cluster in cells: a cluster of 2000 particles stays inside it, and the grid is drawn as in the chapter on the cluster */
export const NEXT_COLS = 167;
export const NEXT_LAYER = clusterLayerOf({ cols: NEXT_COLS, data: MAIN });

function next(s: Sheet): string[] {
  const fit = fitBush(BUSH_WORDS.slice(0, 4), BUSH_ANGLE, BUSH_SHRINK, boxOf(s, NEXT_AREAS.bush));
  const drawing = s.own("bush_next", bushItem("next", BUSH_WORDS, BUSH_SHRINK, { weight: THIN, tone: ONE }), { x: fit.x, y: fit.y, s0: fit.s0, rot: 0, angle: BUSH_ANGLE, pass: 3, k: ALL, arrow: 0 });
  const view = fitFigure(boxOf(s, NEXT_AREAS.cluster), 1);
  const layer = layerAt(s, NEXT_LAYER, view, COUNTS.thousand);
  // the note of each picture stands under the room of its picture, centred on it: in one line on a wide stage, in two on a phone
  const rows = byStage(s, 1, 2);
  const put = (id: string, room: Where): string => {
    const box = boxOf(s, room);
    const y = box.y0 - nameGap(s) - (rows * heightOf(s, "label") * LINE_SHARE) / 2;
    return s.caption(id, (box.x0 + box.x1) / 2, y, rows, { tone: "ink" });
  };
  put("same.note", NEXT_AREAS.bush);
  put("other.note", NEXT_AREAS.cluster);
  return [drawing, layer];
}

export const SECOND: Plan[] = [
  { id: "branch", layout: "solo", build: branch },
  { id: "stack", layout: "pair", acts: ["stack"], build: stack },
  { id: "twig", layout: "solo", build: twig },
  { id: "bush", layout: "pair", acts: ["bush"], build: bush },
  { id: "self", layout: "solo", acts: ["self"], build: self },
  { id: "bud", layout: "solo", build: bud },
  { id: "chance", layout: "solo", acts: ["jitter", "chance"], build: chance },
  { id: "curves", layout: "solo", acts: ["curves"], build: curves },
  { id: "same", layout: "solo", build: same },
  { id: "next", layout: "solo", build: next },
];

export const SECOND_START: Record<string, number> = { ...ACT_START_B };
