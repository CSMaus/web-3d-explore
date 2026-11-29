import type { Pen } from "@/components/Plot";
import { FAINT, GROUND, INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { num, share } from "@/lib/storyline";
import { dieFace, lerp, ramp, sBox, sFrame, sLine, sText, stageOf, withAlpha } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import type { Act, Fade, Set, Top } from "@/storylines/probability/dice";
import { rngFrom, sumWays, throwTwo } from "@/systems/probability";

type Pair = [number, number];
type Box = { x0: number; y0: number; x1: number; y1: number };
type Die = { x: number; y: number; side: number };
type Paced = { one: number; pair: number; grid: number; edge: number; count: number; stack: number; chance: number; ghost: number };

export type Values = { sum: number; roll: number };
export const DEFAULTS: Values = { sum: 7, roll: 0 };
export type Data = { values: Values; throws: number; counts: number[]; first: Uint8Array; second: Uint8Array; rolls: Pair[] };

const THROWS = 5000;
const SEED = 7;
const ROLLS = 20;
const FACES = 6;
const CELLS = FACES * FACES;
const LOW = 2;
const HIGH = FACES * 2;
const LEAD = FACES + 1;
const SUMS = HIGH - LOW + 1;
const PER_CELL = THROWS / CELLS;

// an eased fade lands when it is this close to its aim (lib/storyline approach)
const LAND = 0.002;

const THIN = 1;
const DIGIT_SIZE = 2.4;
const COUNT_SIZE = 2.6;
const SUM_SIZE = 3;
const BAR_FILL = 0.8;
const LABEL_GAP = 3.2;
const COUNT_GAP = 2.2;

const MAIN: Box = { x0: 14, y0: 12, x1: 86, y1: 44.4 };
const CORNER: Box = { x0: 75, y0: 60, x1: 96.6, y1: 69.72 };
const RIGHT: Box = { x0: 46, y0: 12, x1: 96, y1: 44.4 };

const SLOW = 4;
const SLOW_EACH = 0.15;
const FAST_TIME = 0.9;
const SUM_Y = 54.5;
const SUM_X = 50;
const BLOCK = 2;
const FLICKER = 14;

const T1: Die = { x: 44, y: 63, side: 8 };
const T2: Die = { x: 56, y: 63, side: 8 };
const O1: Die = { x: 50, y: 52, side: 9 };
const O2: Die = { x: 8, y: 66, side: 5 };
const P1: Die = { x: 30, y: 64, side: 7 };
const P2: Die = { x: 70, y: 64, side: 7 };
const PARK_ALPHA = 0.45;
const NAME_DIE = 3;
const NAME_GAP = 2.6;
const EDGE_DIE = 5;
const EDGE_X = 18;
const EDGE_Y = 67.5;
const FACE_TIME = 0.7;

const ONE_BOX: Box = { x0: 32, y0: 14, x1: 68, y1: 38 };
const ONE_DIGIT_Y = 10;
const FACE_LEFT = 30;
const FACE_RIGHT = 70;
const FACE_TOP = 54;
const FACE_STEP = 7.6;
const FACE_SIDE = 5.6;

const CELL = 7;
const GRID_LEFT = 29;
const GRID_TOP = 58;
const INSET = 0.4;
const CELL_IN = CELL - 2 * INSET;
const CELL_MIX = 0.25;
const DIM = 0.4;
const ROW_LABEL_X = 25.5;
const COL_LABEL_Y = 61.2;
const NAME_SIZE = 2.3;
const FIRST_X = 11;
const FIRST_MID = 37;
const SECOND_X = 50;
const SECOND_Y = 72.5;
const TURN = -Math.PI / 2;

const SMALL = 4.6;
const SMALL_LEFT = 4;
const SMALL_TOP = 50;
const SMALL_IN = 4.2;
const STAGGER = 0.04;
const SLIDE = 0.6;
const GATHER = 0.5;
const LEAST_SIDE = 0.3;
const HOLE = 1.8;
const HOLE_TEXT = 0.8;
const TEXT_LEAST = 9;

const ROLL_TIME = 0.5;
const GROW_TIME = 0.3;
const FLASH_TIME = 0.2;
const HOP = 1.5;
const RUN_WEIGHT = 2;
const LINK_WEIGHT = 1.4;
const SHARE_GAP = 3.5;
const SHARE_SIZE: [number, number] = [1.2, 3.2];

const lerpBox = (a: Box, b: Box, t: number): Box => ({ x0: lerp(a.x0, b.x0, t), y0: lerp(a.y0, b.y0, t), x1: lerp(a.x1, b.x1, t), y1: lerp(a.y1, b.y1, t) });
const lerpDie = (a: Die, b: Die, t: number): Die => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), side: lerp(a.side, b.side, t) });
const slotOf = (b: Box) => (b.x1 - b.x0) / SUMS;
const columnX = (b: Box, i: number) => b.x0 + slotOf(b) * (i + 0.5);
const cellHigh = (b: Box) => (b.y1 - b.y0) / FACES;
const rowY = (a: number) => GRID_TOP - (a - 0.5) * CELL;
const colX = (b: number) => GRID_LEFT + (b - 0.5) * CELL;
const faceY = (i: number) => FACE_TOP - i * FACE_STEP;
const pairOf = (cell: number): Pair => [1 + Math.floor(cell / FACES), 1 + (cell % FACES)];
const rollOf = (data: Data, set: Set): Pair => data.rolls[((set.roll % ROLLS) + ROLLS) % ROLLS];

/** an eased fade read back as the share of its time passed, so steps inside one entry keep an even pace */
const paced = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : Math.min(1, Math.log(1 - v) / Math.log(LAND)));

// the clock time at which the last throw of the action step was made
const rolled = { roll: -1, at: 0 };

function rollAge(roll: number, t: number, playing?: boolean): number {
  if (rolled.roll !== roll || t < rolled.at) {
    rolled.roll = roll;
    rolled.at = t;
  }
  return playing === false ? ROLL_TIME + GROW_TIME + FLASH_TIME : t - rolled.at;
}

export function build(values: Values): Data {
  const rng = rngFrom(SEED);
  const counts = new Array<number>(HIGH + 1).fill(0);
  const first = new Uint8Array(THROWS);
  const second = new Uint8Array(THROWS);
  for (let i = 0; i < THROWS; i += 1) {
    const [a, b] = throwTwo(rng);
    first[i] = a;
    second[i] = b;
    counts[a + b] += 1;
  }
  const rolls = Array.from({ length: ROLLS }, (_, i): Pair => [first[i], second[i]]);
  return { values, throws: THROWS, counts, first, second, rolls };
}

export function applyAct(set: Set, values: Values, act: Act | null): Set {
  if (act === "sum") return { ...set, sum: values.sum };
  if (act === "throw") return { ...set, roll: values.roll };
  return set;
}

export function onStep(): Values {
  return DEFAULTS;
}

export function topLine(top: Top, data: Data, set: Set, _fade?: Fade, t?: number, playing?: boolean): string {
  switch (top) {
    case "throws": {
      const done = t === undefined ? THROWS : runAt(Math.max(0, t), playing).done;
      const counts = countsTo(data, done);
      return L("Throws: {{n}}. {{s}}: {{a}}. {{t}}: {{b}}", { n: num(done), s: LEAD, a: num(counts[LEAD]), t: LOW, b: num(counts[LOW]) });
    }
    case "faces":
      return L("Faces: {{n}}", { n: FACES });
    case "cells":
      return L("Cells: {{n}}", { n: CELLS });
    case "throw": {
      const [a, b] = rollOf(data, set);
      return L("Throw: {{a}} and {{b}}, sum {{s}}", { a, b, s: a + b });
    }
    case "count":
      return L("Cells for {{s}}: {{k}}. For {{t}}: {{m}}", { s: LOW, k: sumWays(LOW), t: LEAD, m: sumWays(LEAD) });
    case "share":
      return L("Sum {{s}}: {{k}} of {{n}} cells", { s: set.sum, k: sumWays(set.sum), n: CELLS });
    case "stack":
      return L("Columns: {{c}}. Throws: {{n}}", { c: SUMS, n: num(data.throws) });
    case "chance":
      return L("Sum {{s}}: {{a}}. Sum {{t}}: {{b}}", { s: LEAD, a: share(sumWays(LEAD), CELLS), t: LOW, b: share(sumWays(LOW), CELLS) });
  }
}

/** how far the opening run of throws has come: throws landed, and the share of the next one's fall */
function runAt(t: number, playing?: boolean): { done: number; flight: number } {
  if (playing === false && t === 0) return { done: THROWS, flight: 0 };
  const slow = SLOW * SLOW_EACH;
  if (t < slow) return { done: Math.floor(t / SLOW_EACH), flight: (t % SLOW_EACH) / SLOW_EACH };
  return { done: Math.min(THROWS, Math.round(SLOW * (THROWS / SLOW) ** ((t - slow) / FAST_TIME))), flight: 0 };
}

function countsTo(data: Data, n: number): number[] {
  if (n >= THROWS) return data.counts;
  const out = new Array<number>(HIGH + 1).fill(0);
  for (let i = 0; i < n; i += 1) out[data.first[i] + data.second[i]] += 1;
  return out;
}

function barOf(box: Box, i: number, count: number): Box {
  const slot = slotOf(box);
  const x0 = box.x0 + slot * (i + (1 - BAR_FILL) / 2);
  return { x0, y0: box.y0, x1: x0 + slot * BAR_FILL, y1: box.y0 + (count / PER_CELL) * cellHigh(box) };
}

function drawChart(pen: Pen, st: Stage, box: Box, counts: number[], fade: Fade) {
  for (let i = 0; i < SUMS; i += 1) {
    const bar = barOf(box, i, counts[i + LOW]);
    withAlpha(pen, 1 - fade.outline, () => sBox(pen, st, bar.x0, bar.y0, bar.x1, bar.y1, i + LOW === LEAD ? ONE : SKY));
  }
  sLine(pen, st, [[box.x0, box.y0], [box.x1, box.y0]], FAINT, THIN);
  const big = 1 - fade.corner;
  // once the grid is built, its own labels slide down and stand under the columns in place of these
  withAlpha(pen, big * (1 - fade.grid), () => {
    for (let i = 0; i < SUMS; i += 1) sText(pen, st, String(i + LOW), columnX(box, i), box.y0 - LABEL_GAP, MUTED, "center", DIGIT_SIZE);
  });
  withAlpha(pen, big * (1 - fade.outline), () => {
    for (const s of [LOW, LEAD]) sText(pen, st, num(counts[s]), columnX(box, s - LOW), barOf(box, s - LOW, counts[s]).y1 + COUNT_GAP, INK, "center", COUNT_SIZE);
  });
}

function drawOutline(pen: Pen, st: Stage, box: Box, counts: number[], fade: Fade) {
  withAlpha(pen, fade.outline, () => {
    for (let i = 0; i < SUMS; i += 1) {
      const bar = barOf(box, i, counts[i + LOW]);
      sFrame(pen, st, bar.x0, bar.y0, bar.x1, bar.y1, INK, THIN);
    }
  });
}

/** the sum under the two dice and the block it drops into its column, while the first throws are slow */
function drawDrop(pen: Pen, st: Stage, data: Data, box: Box, counts: number[], run: { done: number; flight: number }, fade: Fade) {
  const slow = run.done < SLOW;
  const at = Math.min(THROWS - 1, slow ? run.done : run.done - 1);
  const sum = data.first[Math.max(0, at)] + data.second[Math.max(0, at)];
  if (slow && run.flight < 0.5) return;
  withAlpha(pen, 1 - fade.one, () => {
    sText(pen, st, String(sum), SUM_X, SUM_Y, INK, "center", SUM_SIZE);
    if (!slow) return;
    const u = (run.flight - 0.5) / 0.5;
    const bar = barOf(box, sum - LOW, counts[sum]);
    const x = lerp(SUM_X, (bar.x0 + bar.x1) / 2, u);
    const y = lerp(SUM_Y - SUM_SIZE, bar.y1 + BLOCK / 2, u);
    sBox(pen, st, x - BLOCK / 2, y - BLOCK / 2, x + BLOCK / 2, y + BLOCK / 2, sum === LEAD ? ONE : SKY);
  });
}

/** the six equal bars of one die, which shrink into its six faces; the second die's faces; the lines from one face */
function drawFaces(pen: Pen, st: Stage, fade: Fade, p: Paced) {
  const slot = (ONE_BOX.x1 - ONE_BOX.x0) / FACES;
  const grow = ramp(p.one, 0.3, 1);
  const shrink = ramp(p.pair, 0, 0.4);
  const split = ramp(p.pair, 0.15, 0.5);
  const label = ramp(p.grid, 0, 0.35);
  for (let i = 0; i < FACES; i += 1) {
    const x0 = ONE_BOX.x0 + slot * (i + (1 - BAR_FILL) / 2);
    const x1 = x0 + slot * BAR_FILL;
    const y1 = lerp(ONE_BOX.y0, ONE_BOX.y1, grow);
    const h = FACE_SIDE / 2;
    const fy = faceY(i);
    withAlpha(pen, fade.one * (1 - shrink), () => {
      sBox(pen, st, lerp(x0, FACE_LEFT - h, shrink), lerp(ONE_BOX.y0, fy - h, shrink), lerp(x1, FACE_LEFT + h, shrink), lerp(y1, fy + h, shrink), SKY);
      sText(pen, st, String(i + 1), (x0 + x1) / 2, ONE_DIGIT_Y, MUTED, "center", DIGIT_SIZE);
    });
    withAlpha(pen, shrink * (1 - label), () => {
      const x = lerp(lerp((x0 + x1) / 2, FACE_LEFT, shrink), ROW_LABEL_X, label);
      const y = lerp(lerp((ONE_BOX.y0 + y1) / 2, fy, shrink), rowY(i + 1), label);
      dieFace(pen, st, x, y, FACE_SIDE * (1 - label / 2), i + 1, TWO);
    });
    withAlpha(pen, split * (1 - label), () => {
      const x = lerp(lerp(P2.x, FACE_RIGHT, split), colX(i + 1), label);
      const y = lerp(lerp(P2.y, fy, split), COL_LABEL_Y, label);
      dieFace(pen, st, x, y, FACE_SIDE * (1 - label / 2), i + 1, SKY);
    });
  }
  const fold = ramp(p.grid, 0, 0.3);
  withAlpha(pen, fade.pair * (1 - fold), () => {
    for (let j = 0; j < FACES; j += 1) {
      const reach = ramp(p.pair, 0.4 + 0.1 * j, 0.5 + 0.1 * j);
      if (reach <= 0) continue;
      const cx = colX(j + 1);
      const cy = rowY(1);
      const x0 = lerp(FACE_LEFT + FACE_SIDE / 2, cx, fold);
      const y0 = lerp(faceY(0), cy, fold);
      const x1 = lerp(lerp(x0, FACE_RIGHT - FACE_SIDE / 2, reach), cx, fold);
      const y1 = lerp(lerp(y0, faceY(j), reach), cy, fold);
      sLine(pen, st, [[x0, y0], [x1, y1]], MUTED, THIN);
    }
  });
}

/** where a cell stands: in the grid, slid into its sum's column, or back in the small grid of the last step */
function cellAt(cell: number, p: Paced): Die {
  const [a, b] = pairOf(cell);
  const s = a + b;
  const j = a - Math.max(1, s - FACES);
  const slid = slideOf(p, s);
  const back = ramp(p.ghost, 0, 0.5);
  const grid: Die = { x: colX(b), y: rowY(a), side: CELL_IN };
  const column: Die = { x: columnX(MAIN, s - LOW), y: MAIN.y0 + (j + 0.5) * cellHigh(MAIN), side: Math.min(slotOf(MAIN) * BAR_FILL, cellHigh(MAIN) * 0.92) };
  const small: Die = { x: SMALL_LEFT + (b - 0.5) * SMALL, y: SMALL_TOP - (a - 0.5) * SMALL, side: SMALL_IN };
  return lerpDie(lerpDie(grid, column, slid), small, back);
}

function drawCells(pen: Pen, st: Stage, fade: Fade, p: Paced, set: Set) {
  for (let cell = 0; cell < CELLS; cell += 1) {
    const [a, b] = pairOf(cell);
    const s = a + b;
    const r = a - 1;
    const show = ramp(p.grid, 0.3 + 0.1 * r, 0.4 + 0.1 * r);
    if (show <= 0) continue;
    const at = cellAt(cell, p);
    const side = at.side * lerp(0.4, 1, show);
    const diagonal = s === LEAD ? ramp(p.count, 0.3 + 0.11 * r, 0.4 + 0.11 * r) : 0;
    const lowest = s === LOW ? ramp(p.count, 0, 0.2) : 0;
    let lit = lerp(Math.max(diagonal, lowest), s === set.sum ? 1 : 0, fade.dim);
    lit = lerp(lit, s === LEAD || s === LOW ? 1 : 0, fade.chance);
    lit = lerp(lit, s === LEAD ? 1 : 0, fade.ghost);
    const dimmed = lerp(1, DIM, Math.max(fade.dim, fade.chance) * (1 - lit));
    const h = side / 2;
    withAlpha(pen, show * dimmed, () => {
      withAlpha(pen, CELL_MIX * (1 - lit), () => sBox(pen, st, at.x - h, at.y - h, at.x + h, at.y + h, MUTED));
      withAlpha(pen, lit, () => sBox(pen, st, at.x - h, at.y - h, at.x + h, at.y + h, ONE));
      sText(pen, st, String(s), at.x, at.y, lit > 0.5 ? GROUND : INK, "center", (SUM_SIZE * side) / CELL_IN);
    });
  }
}

function drawName(pen: Pen, st: Stage, name: string, x: number, y: number) {
  sText(pen, st, name, x, y, MUTED, "center", NAME_SIZE);
}

/** the width of a name in stage units, with the font the names are written in */
function nameWidth(pen: Pen, st: Stage, name: string): number {
  sText(pen, st, "", 0, 0, MUTED, "center", NAME_SIZE);
  return pen.ctx.measureText(name).width / st.unit;
}

/** a share of the slide of the cells of one sum into its column, so a label lands with its column */
const slideOf = (p: Paced, s: number) => ramp(p.stack, (s - LOW) * STAGGER, (s - LOW) * STAGGER + SLIDE);

/** a label of the grid sliding to the name of a column under the chart: its digit turns into the sum as it goes */
function slideLabel(pen: Pen, st: Stage, box: Box, digit: number, x: number, y: number, sum: number, u: number) {
  const tx = lerp(x, columnX(box, sum - LOW), u);
  const ty = lerp(y, box.y0 - LABEL_GAP, u);
  withAlpha(pen, 1 - u, () => sText(pen, st, String(digit), tx, ty, MUTED, "center", DIGIT_SIZE));
  withAlpha(pen, u, () => sText(pen, st, String(sum), tx, ty, MUTED, "center", DIGIT_SIZE));
}

/** a name drawn turned and scaled about its centre, so it can turn upright and shrink into the axis */
function drawShrunk(pen: Pen, st: Stage, name: string, x: number, y: number, angle: number, size: number) {
  if (size < 0.02) return;
  const turned: Stage = { ...st, px: (v) => v * st.unit, py: (v) => -v * st.unit };
  pen.ctx.save();
  pen.ctx.translate(st.px(x), st.py(y));
  pen.ctx.rotate(angle);
  pen.ctx.scale(size, size);
  drawName(pen, turned, name, 0, 0);
  pen.ctx.restore();
}

/**
 * the labels of the rows and columns, which slide down under the chart when the cells stack and
 * become the names of the sums 2 to 12 (rows to 2 to 7, columns to 7 to 12); the names of the two
 * dice turn upright and shrink into the middle of the axis of sums
 */
function drawLabels(pen: Pen, st: Stage, box: Box, p: Paced, first: string, second: string) {
  withAlpha(pen, ramp(p.grid, 0, 0.35), () => {
    for (let i = 1; i <= FACES; i += 1) {
      slideLabel(pen, st, box, i, ROW_LABEL_X, rowY(i), i + 1, slideOf(p, i + 1));
      slideLabel(pen, st, box, i, colX(i), COL_LABEL_Y, i + FACES, slideOf(p, i + FACES));
    }
  });
  const g = ramp(p.stack, 0, GATHER);
  const mid = (box.x0 + box.x1) / 2;
  withAlpha(pen, ramp(p.grid, 0.5, 1), () => {
    drawShrunk(pen, st, second, lerp(SECOND_X, mid, g), lerp(SECOND_Y, box.y0, g), 0, 1 - g);
    drawShrunk(pen, st, first, lerp(FIRST_X, mid, g), lerp(FIRST_MID, box.y0, g), lerp(TURN, 0, g), 1 - g);
  });
}

function drawDice(pen: Pen, st: Stage, data: Data, fade: Fade, set: Set, now: number, faces: { run: Pair; rolling: boolean; age: number }, names: { first: string; second: string; box: Box; p: Paced }) {
  const roll = rollOf(data, set);
  const n1: Die = { x: FIRST_X, y: FIRST_MID - nameWidth(pen, st, names.first) / 2 - NAME_GAP, side: NAME_DIE };
  const n2: Die = { x: SECOND_X - nameWidth(pen, st, names.second) / 2 - NAME_GAP, y: SECOND_Y, side: NAME_DIE };
  const e1: Die = { x: EDGE_X, y: rowY(roll[0]), side: EDGE_DIE };
  const e2: Die = { x: colX(roll[1]), y: EDGE_Y, side: EDGE_DIE };
  // the two dice shrink into the middle of the axis of sums with their names when the cells stack
  const axis: Die = { x: (names.box.x0 + names.box.x1) / 2, y: names.box.y0, side: 0 };
  const g = ramp(names.p.stack, 0, GATHER);
  const d1 = lerpDie(lerpDie(lerpDie(lerpDie(lerpDie(T1, O1, fade.one), P1, fade.pair), n1, fade.grid), e1, fade.edge), axis, g);
  const d2 = lerpDie(lerpDie(lerpDie(lerpDie(lerpDie(T2, O2, fade.one), P2, fade.pair), n2, fade.grid), e2, fade.edge), axis, g);
  const tumbling = fade.edge > 0.5 && faces.age < ROLL_TIME;
  const hop = tumbling ? Math.sin((faces.age / ROLL_TIME) * Math.PI) * HOP : 0;
  const spin = (k: number) => 1 + (Math.floor(now * FLICKER + k) % FACES);
  let f1 = faces.run[0];
  let f2 = faces.run[1];
  if (faces.rolling && fade.one < 0.5) {
    f1 = spin(0);
    f2 = spin(3);
  }
  if (fade.one > 0.5 && fade.pair < 0.5) f1 = 1 + (Math.floor(now / FACE_TIME) % FACES);
  if (fade.edge > 0.5) {
    f1 = tumbling ? spin(1) : roll[0];
    f2 = tumbling ? spin(4) : roll[1];
  }
  if (d1.side < LEAST_SIDE) return;
  dieFace(pen, st, d1.x, d1.y + hop, d1.side, f1, TWO);
  withAlpha(pen, lerp(lerp(1, PARK_ALPHA, fade.one), 1, fade.pair), () => dieFace(pen, st, d2.x, d2.y + hop, d2.side, f2, SKY));
}

/** a straight line from a to b along one direction, broken around the label it passes, so the label stays readable */
function holed(pen: Pen, st: Stage, a: number, b: number, label: number, at: (v: number) => [number, number], colour: string) {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  // text is never drawn below its least size, so on a small canvas the hole grows with it
  const hole = Math.max(HOLE, (TEXT_LEAST / st.unit) * HOLE_TEXT);
  for (const [u, v] of [[lo, Math.min(hi, label - hole)], [Math.max(lo, label + hole), hi]]) {
    if (v > u) sLine(pen, st, [at(u), at(v)], colour, RUN_WEIGHT);
  }
}

/** the action step: a line from each die to its row and its column, and the cell where they meet */
function drawThrow(pen: Pen, st: Stage, data: Data, fade: Fade, p: Paced, set: Set, age: number) {
  const [a, b] = rollOf(data, set);
  const grow = Math.min(ramp(p.edge, 0.5, 0.8), ramp(age, ROLL_TIME, ROLL_TIME + GROW_TIME));
  const flash = Math.min(ramp(p.edge, 0.8, 1), ramp(age, ROLL_TIME + GROW_TIME, ROLL_TIME + GROW_TIME + FLASH_TIME));
  const cx = colX(b);
  const cy = rowY(a);
  withAlpha(pen, fade.edge, () => {
    if (grow > 0) {
      const x0 = EDGE_X + EDGE_DIE / 2;
      const y0 = EDGE_Y - EDGE_DIE / 2;
      holed(pen, st, x0, lerp(x0, cx, grow), ROW_LABEL_X, (v) => [v, cy], TWO);
      holed(pen, st, y0, lerp(y0, cy, grow), COL_LABEL_Y, (v) => [cx, v], SKY);
    }
    withAlpha(pen, flash, () => {
      const h = CELL_IN / 2;
      sBox(pen, st, cx - h, cy - h, cx + h, cy + h, ONE);
      sText(pen, st, String(a + b), cx, cy, GROUND, "center", SUM_SIZE);
      sFrame(pen, st, cx - h, cy - h, cx + h, cy + h, INK, RUN_WEIGHT);
    });
  });
}

/**
 * the shares of 7 and of 2, each moving out of its column in the order the text names them: the
 * share of 7 rises above its column, the share of 2 moves out to the left of its one cell
 */
function drawShares(pen: Pen, st: Stage, counts: number[], fade: Fade, p: Paced) {
  const high = cellHigh(MAIN);
  [LEAD, LOW].forEach((s, order) => {
    const rise = ramp(p.chance, 0.1 + 0.4 * order, 0.5 + 0.4 * order);
    if (rise <= 0) return;
    const x = columnX(MAIN, s - LOW);
    const y = MAIN.y0 + (sumWays(s) * high) / 2;
    const top = Math.max(sumWays(s) * high, (counts[s] / PER_CELL) * high);
    const side = s === LOW;
    const tx = side ? lerp(x, MAIN.x0 - SHARE_GAP / 4, rise) : x;
    const ty = side ? y : lerp(y, MAIN.y0 + top + SHARE_GAP, rise);
    withAlpha(pen, fade.chance * rise, () => sText(pen, st, `${sumWays(s)}/${CELLS}`, tx, ty, INK, side ? "right" : "center", lerp(SHARE_SIZE[0], SHARE_SIZE[1], rise)));
  });
}

/** the last step: a line from each cell of the diagonal of 7 to the column of 7 */
function drawLinks(pen: Pen, st: Stage, box: Box, counts: number[], fade: Fade, p: Paced) {
  const bar = barOf(box, LEAD - LOW, counts[LEAD]);
  const tx = (bar.x0 + bar.x1) / 2;
  withAlpha(pen, fade.ghost, () => {
    for (let r = 0; r < FACES; r += 1) {
      const reach = ramp(p.ghost, 0.5 + 0.08 * r, 0.6 + 0.08 * r);
      if (reach <= 0) continue;
      const from = cellAt(r * FACES + (FACES - 1 - r), p);
      sLine(pen, st, [[from.x, from.y], [lerp(from.x, tx, reach), lerp(from.y, bar.y1, reach)]], ONE, LINK_WEIGHT);
    }
  });
}

export function draw(pen: Pen, data: Data, fade: Fade, set: Set, t: number, playing?: boolean): void {
  const st = stageOf(pen);
  const now = Math.max(0, t);
  const p: Paced = {
    one: paced(fade.one),
    pair: paced(fade.pair),
    grid: paced(fade.grid),
    edge: paced(fade.edge),
    count: paced(fade.count),
    stack: paced(fade.stack),
    chance: paced(fade.chance),
    ghost: paced(fade.ghost),
  };
  const run = runAt(now, playing);
  const counts = countsTo(data, run.done);
  const box = lerpBox(lerpBox(MAIN, CORNER, fade.corner), RIGHT, fade.ghost);
  const age = rollAge(set.roll, now, playing);
  const slow = run.done < SLOW;
  const at = Math.min(THROWS - 1, Math.max(0, slow ? run.done : run.done - 1));
  const first = L("First die");
  const second = L("Second die");

  drawChart(pen, st, box, counts, fade);
  drawDrop(pen, st, data, box, counts, run, fade);
  drawFaces(pen, st, fade, p);
  drawLinks(pen, st, box, counts, fade, p);
  drawCells(pen, st, fade, p, set);
  drawOutline(pen, st, box, counts, fade);
  drawLabels(pen, st, box, p, first, second);
  drawDice(pen, st, data, fade, set, now, { run: [data.first[at], data.second[at]], rolling: slow && run.flight < 0.5, age }, { first, second, box, p });
  drawThrow(pen, st, data, fade, p, set, age);
  drawShares(pen, st, counts, fade, p);
}
