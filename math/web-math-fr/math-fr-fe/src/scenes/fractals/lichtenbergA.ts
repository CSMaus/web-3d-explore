import { ACT_RANGE } from "@/scenes/fractals/lichtenbergActs";
import {
  LEVELS,
  LONG,
  ROLLS,
  SHORT,
  SIDE_AT,
  STORY_TRACK,
  boxOf,
  cellNumber,
  drawnMarks,
  figureOf,
  heightOf,
  nameBeside,
  nameGap,
  widthOf,
  putBlock,
  putLevels,
  storyCandidates,
  storyGrid,
  stripIn,
  trackFor,
} from "@/scenes/fractals/lichtenbergKit";
import type { Grid, Where } from "@/scenes/fractals/lichtenbergKit";
import type { Plan, Sheet } from "@/scenes/fractals/lichtenbergSheet";
import type { Box } from "@/scenes/stage/sheet";
import { frameOf, numberOf } from "@/scenes/stage/items";
import { unitPx } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { fitFigure } from "@/scenes/stage/measure";
import type { Mark } from "@/scenes/stage/place";
import { plainTo } from "@/scenes/stage/plain";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Items, Read } from "@/scenes/stage/types";
import { BLOCK, SETTLED, branchesOf, colOf, growPoint, growTrail, levelAtSide, pickCandidate, potentialAfter, rowOf, settledPotential } from "@/systems/breakdown";

/**
 * steps 1 to 10 of the page on dielectric breakdown (ask, dielectric, grid, potential, average, levels, field, tip, candidates, lottery): the pattern Lichtenberg found and the lightning that
 * branches like it, the block of material between two plates, the block cut into cells, the potential as a number in each cell, the rule that a cell's potential is the mean of its four
 * neighbours (a button runs rounds of it), the lines of equal potential, the field as the steepness of the potential, the field that is strongest at the tip of a burnt track, the cells beside the
 * track that may burn, and the lottery among them. the numbers are worked out in `src/systems/breakdown.ts`, the model of the experiment under the story; the parts they share with the second half
 * of the chapter are in `lichtenbergKit.ts`
 */

// the cell where the spark starts, and the cell the rule of averaging is shown on
const START = STORY_TRACK[0];
const MEAN_AT = { row: 3, col: 2 } as const;

// --- step 1, ask ---

// the room of the figure of Lichtenberg and of the small lightning beside it (under it on a phone), in percent of the field
const FIGURE_AT: Where = { wide: [3, 58, 4, 96], narrow: [4, 96, 1, 68] };
const BOLT_AT: Where = { wide: [66, 96, 8, 92], narrow: [34, 66, 70, 99] };
const FIGURE_WEIGHT = 1.5;
// the figure grows from a point in a block of this many cells each way, 600 cells at the power 1; the lightning grows across a gap in a block 41 wide and 70 tall at the power 3
const FIGURE_BLOCK = { rows: 61, cols: 61 };
const FIGURE_CELLS = 600;
const FIGURE_SEED = 4;
const BOLT_BLOCK = { rows: 70, cols: 41 };
const BOLT_CELLS = 120;
const BOLT_SEED = 11;

const POINT_TRAIL = growPoint(1, FIGURE_CELLS, FIGURE_SEED, FIGURE_BLOCK);
const BOLT_TRAIL = growTrail(3, BOLT_CELLS, BOLT_SEED, BOLT_BLOCK);
const FIGURE_ITEM = figureOf(branchesOf(POINT_TRAIL), POINT_TRAIL.cols, POINT_TRAIL.rows, ROLE_TONES.one, FIGURE_WEIGHT);
const BOLT_ITEM = figureOf(branchesOf(BOLT_TRAIL), BOLT_TRAIL.cols, BOLT_TRAIL.rows, ROLE_TONES.sky, FIGURE_WEIGHT);

function ask(s: Sheet): string[] {
  const figure = fitFigure(boxOf(s, FIGURE_AT), FIGURE_BLOCK.rows / FIGURE_BLOCK.cols);
  const bolt = fitFigure(boxOf(s, BOLT_AT), BOLT_BLOCK.rows / BOLT_BLOCK.cols);
  const main = s.own("figure", FIGURE_ITEM, { x0: figure.x0, y0: figure.y0, x1: figure.x1 });
  s.own("bolt", BOLT_ITEM, { x0: bolt.x0, y0: bolt.y0, x1: bolt.x1 });
  return [main];
}

// --- step 2, dielectric ---

// the needle at the top is this wide, in cells of the block, and the burnt track runs down from its tip through these points, in cells across and down from the tip
const NEEDLE_HALF = 0.2;
const TRACK_WAY: [number, number][] = [[0, 0], [0.25, 0.7], [-0.15, 1.5], [0.2, 2.3], [-0.1, 3]];
const TRACK_WEIGHT = 3;
const PLATE_WEIGHT = 3;

function dielectric(s: Sheet): string[] {
  const g = storyGrid(s);
  const { box, cw, ch } = g;
  const cx = (box.x0 + box.x1) / 2;
  // the material is the block less the rows of the two plates; the needle stands in the room of the top plate, the far plate under the material
  const material = s.frame(box.x0, box.y0 + ch, box.x1, box.y1 - ch, { tone: "ink" });
  const tip = box.y1 - ch;
  s.seg(cx - NEEDLE_HALF * cw, box.y1, cx, tip, { tone: "ink", weight: 2 });
  s.seg(cx + NEEDLE_HALF * cw, box.y1, cx, tip, { tone: "ink", weight: 2 });
  s.seg(box.x0, box.y0 + ch * 0.5, box.x1, box.y0 + ch * 0.5, { tone: "ink", weight: PLATE_WEIGHT });
  const way = TRACK_WAY.map(([dx, dy]): [number, number] => [cx + dx * cw, tip - dy * ch]);
  const track = way.slice(1).map((to, i) => s.seg(way[i][0], way[i][1], to[0], to[1], { tone: "two", weight: TRACK_WEIGHT }));
  const gap = nameGap(s);
  s.free("dielectric.name", [box.x0 + 1.2 * cw, (box.y0 + box.y1) / 2], { bounds: { x0: box.x0, y0: box.y0 + ch, x1: cx - 1.2 * cw, y1: box.y1 - ch } });
  s.free("breakdown.name", [cx + 1.4 * cw, tip - 1.5 * ch - gap], { bounds: { x0: cx + 0.6 * cw, y0: box.y0 + ch, x1: box.x1, y1: box.y1 - ch } });
  return [material, ...track];
}

// --- step 3, grid ---

function grid(s: Sheet): string[] {
  const g = storyGrid(s);
  const block = putBlock(s, g, { burnt: SHORT });
  nameBeside(s, g, "burnt.name", g.at(rowOf(BLOCK, START), colOf(BLOCK, START))[1], "under", 0.25);
  nameBeside(s, g, "far.edge", g.at(BLOCK.rows - 1, 0)[1], "under", 0.75);
  return [block];
}

// --- step 4, potential ---

const cellsOfRows = (rows: readonly number[]): number[] => rows.flatMap((row) => Array.from({ length: BLOCK.cols }, (_, col) => row * BLOCK.cols + col));
const PLATE_CELLS = cellsOfRows([0]);
const FAR_CELLS = cellsOfRows([BLOCK.rows - 1]);
const ALL_CELLS = cellsOfRows(Array.from({ length: BLOCK.rows }, (_, r) => r));

function potential(s: Sheet): string[] {
  const g = storyGrid(s);
  const block = putBlock(s, g, { burnt: SHORT });
  // the cells whose potential is given: the plate at the top, the burnt cell and the far edge; the others are empty until the averaging fills them
  for (const cell of [...PLATE_CELLS, START, ...FAR_CELLS]) cellNumber(s, g, cell);
  nameBeside(s, g, "potential.name", g.at(3, 0)[1], "under");
  return [block];
}

// --- step 5, average ---

// the room of the five cells of the rule and of its formula, in the room beside the block; the cells and the gaps between them for the arrows, in stage units on each stage
const CROSS = { wide: { cw: 11, ch: 7.2, gx: 4, gy: 4 }, narrow: { cw: 20, ch: 8.5, gx: 3, gy: 2 } };
const FORMULA_PX = 20;
const ARROW_WEIGHT = 1.5;
const FORMULA_CHARS = 24;

/** the potentials of the four neighbours of the cell the rule is shown on, after `rounds` rounds, as they are written on the picture, and their mean written the same way */
function neighbours(rounds: number): { values: number[]; mean: number } {
  const phi = potentialAfter(trackFor(SHORT), rounds);
  const [r, c] = [MEAN_AT.row, MEAN_AT.col];
  const cells = [(r - 1) * BLOCK.cols + c, (r + 1) * BLOCK.cols + c, r * BLOCK.cols + c - 1, r * BLOCK.cols + c + 1];
  const values = cells.map((cell) => Number(phi[cell].toFixed(2)));
  return { values, mean: Number((values.reduce((a, b) => a + b, 0) / 4).toFixed(2)) };
}

const texOf = (rounds: number): string => {
  const { values, mean } = neighbours(rounds);
  return `\\frac{${values.map((v) => String(v)).join("+")}}{4}=${mean}`;
};

function average(s: Sheet): string[] {
  const g = storyGrid(s);
  const block = putBlock(s, g, { burnt: SHORT, tint: true, rounds: ACT_RANGE.average.start });
  s.act("average", (v) => ({ [block]: { rounds: v } }));
  for (const cell of ALL_CELLS) cellNumber(s, g, cell);
  // the ring on the cell of the rule in the block, in the colour of the cell in the cross that stands for it
  const own = g.cell(MEAN_AT.row, MEAN_AT.col);
  s.frame(own.x0, own.y0, own.x1, own.y1, { tone: "sky", weight: 2 });
  // the cross: the cell and its four neighbours, each with its number, and an arrow from each neighbour to the cell
  const side = boxOf(s, SIDE_AT);
  const k = s.narrow ? CROSS.narrow : CROSS.wide;
  const [px, py] = [k.cw + k.gx, k.ch + k.gy];
  const [cx, cy] = [(side.x0 + side.x1) / 2, side.y1 - 1 - k.gy - 1.5 * k.ch];
  const slots: [number, number][] = [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([i, j]) => [cx + i * px, cy - j * py]);
  const here = (x: number, y: number): Box => ({ x0: x - k.cw / 2, y0: y - k.ch / 2, x1: x + k.cw / 2, y1: y + k.ch / 2 });
  s.frame(...(Object.values(here(cx, cy)) as [number, number, number, number]), { tone: "sky", weight: 2 });
  slots.forEach(([x, y]) => s.frame(...(Object.values(here(x, y)) as [number, number, number, number]), { tone: "muted" }));
  // each arrow runs from the edge of a neighbour that faces the cell to the edge of the cell that faces it
  slots.forEach(([x, y]) => {
    const vertical = x === cx;
    const sign = vertical ? Math.sign(cy - y) : Math.sign(cx - x);
    const [from, to] = vertical ? [y + (sign * k.ch) / 2, cy - (sign * k.ch) / 2] : [x + (sign * k.cw) / 2, cx - (sign * k.cw) / 2];
    if (vertical) s.arrow(x, from, cx, to, { tone: "ink", weight: ARROW_WEIGHT });
    else s.arrow(from, y, to, cy, { tone: "ink", weight: ARROW_WEIGHT });
  });
  const start = neighbours(ACT_RANGE.average.start);
  const rounds = (read: Read<Items>): number => read.value(block, "rounds");
  slots.forEach(([x, y], i) => {
    const n = s.num(x, y, start.values[i], { digits: 2, solo: true });
    s.link(n, "value", (read) => neighbours(rounds(read)).values[i]);
  });
  const mean = s.num(cx, cy, start.mean, { digits: 2, solo: true });
  s.link(mean, "value", (read) => neighbours(rounds(read)).mean);
  const formula = s.record((value) => texOf(Math.round(value)), ACT_RANGE.average.start, rounds, cx, side.y0 + 4, { chars: FORMULA_CHARS, px: FORMULA_PX });
  return [block, mean, formula];
}

// --- steps 6, 7 and 8: the lines of equal potential, the arrows of the field ---

// the number of a line stands at the right side of the block, this far from it; the mark of a number of a line: one digit
const LEVEL_DIGITS = 1;
// the gap between the right side of the block and a number of a line, in stage units: the clear space and the margin of the number's plate
const LEVEL_GAP = 1.8;

/**
 * the numbers of the lines of equal potential, at the right side of the block where each line ends, one under another and never nearer than a number is high; the same items on the
 * steps that show them, so they stay or glide. a line that does not reach the right side has no number
 */
function levelNumbers(s: Sheet, g: Grid, burnt: number): string[] {
  const phi = settledPotential(trackFor(burnt));
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  const width = widthOf(s, "0,0", "number");
  const ends = LEVELS.flatMap((level, k) => {
    const v = levelAtSide(phi, BLOCK, level, "right");
    return v === null ? [] : [{ level, k, y: g.box.y1 - v * g.ch }];
  });
  // from the top down, each number a number's height and a gap under the one above it at the least
  let floor = Infinity;
  return ends
    .sort((a, b) => b.y - a.y)
    .map((end) => {
      const y = Math.min(end.y, floor - num - 2 * gap);
      floor = y;
      return s.use(`g_level_${end.k}`, numberOf(ROLE_TONES.ink, "center", (value) => plainTo(value, LEVEL_DIGITS)), { x: g.box.x1 + LEVEL_GAP + width / 2, y, value: end.level });
    });
}

function levels(s: Sheet): string[] {
  const g = storyGrid(s);
  const block = putBlock(s, g, { burnt: SHORT, tint: true, rounds: SETTLED });
  const lines = putLevels(s, g, { rounds: SETTLED, burnt: SHORT });
  levelNumbers(s, g, SHORT);
  return [lines, block];
}

// the length of an arrow of the field is this many cells for a change of the potential of 1
const FIELD_LENGTH = 2.4;
const FIELD_ARROW = 2;

type Pair = { from: number; to: number };
/** an arrow of the field between two neighbouring cells, along the line between their centres, as long as the change of the potential between them times `FIELD_LENGTH` cells, pointing from the higher potential to the lower; and the number of the change beside it */
function fieldArrow(s: Sheet, g: Grid, burnt: number, pair: Pair, avoid: Mark[]): { arrow: string; near: Point; change: number } {
  const phi = settledPotential(trackFor(burnt));
  const [a, b] = [phi[pair.from], phi[pair.to]];
  const [high, low] = a >= b ? [pair.from, pair.to] : [pair.to, pair.from];
  const centre = (cell: number): [number, number] => g.at(rowOf(BLOCK, cell), colOf(BLOCK, cell));
  const [h, l] = [centre(high), centre(low)];
  const step = Math.hypot(h[0] - l[0], h[1] - l[1]);
  // one unit of length for every arrow, whichever way it lies, so the lengths are the changes in one scale
  const length = Math.abs(a - b) * FIELD_LENGTH * g.ch;
  const [mx, my] = [(h[0] + l[0]) / 2, (h[1] + l[1]) / 2];
  const [ux, uy] = [(l[0] - h[0]) / step, (l[1] - h[1]) / step];
  const [x0, y0, x1, y1] = [mx - (ux * length) / 2, my - (uy * length) / 2, mx + (ux * length) / 2, my + (uy * length) / 2];
  const arrow = s.arrow(x0, y0, x1, y1, { tone: "ink", weight: FIELD_ARROW });
  avoid.push({ pts: [[x0, y0], [x1, y1]], r: FIELD_ARROW / 2 / unitPx(s.narrow) });
  return { arrow, near: [mx, my], change: Math.abs(a - b) };
}

const cellOf = (row: number, col: number): number => row * BLOCK.cols + col;

/** the block with its lines of equal potential and their numbers, and the arrows of the field between the pairs of cells, each with its number; `burnt` cells of the track are burnt */
function fieldPicture(s: Sheet, burnt: number, pairs: Pair[]): string[] {
  const g = storyGrid(s);
  const block = putBlock(s, g, { burnt, tint: true, rounds: SETTLED });
  const lines = putLevels(s, g, { rounds: SETTLED, burnt });
  const labelled = levelNumbers(s, g, burnt);
  nameBeside(s, g, "field.name", g.at(0, 0)[1], "under");
  const avoid = drawnMarks(g, burnt);
  // the numbers of the lines, with a clear space round each
  const [lw, lh, pad] = [widthOf(s, "0,0", "number") / 2, heightOf(s, "number") / 2, nameGap(s)];
  for (const name of labelled) avoid.push({ box: { x0: Number(s.pose[name].x) - lw - pad, y0: Number(s.pose[name].y) - lh - pad, x1: Number(s.pose[name].x) + lw + pad, y1: Number(s.pose[name].y) + lh + pad } });
  // the arrows first, so every number keeps clear of all of them; each number then stands at the free place nearest its arrow
  const drawn = pairs.map((pair) => fieldArrow(s, g, burnt, pair, avoid));
  for (const { near, change } of drawn) {
    const [nx, ny] = s.room(plainTo(change, 2), near, { role: "number", avoid });
    s.num(nx, ny, change, { digits: 2, tone: "ink" });
    // (the box a number takes is kept clear of by the next)
    avoid.push({ box: { x0: nx - widthOf(s, "0,00", "number") / 2, y0: ny - heightOf(s, "number") / 2, x1: nx + widthOf(s, "0,00", "number") / 2, y1: ny + heightOf(s, "number") / 2 } });
  }
  return [...drawn.map((d) => d.arrow), lines, block];
}

// three places: under the burnt cell, and two far from it
const field = (s: Sheet): string[] =>
  fieldPicture(s, SHORT, [
    { from: cellOf(1, 2), to: cellOf(2, 2) },
    { from: cellOf(3, 1), to: cellOf(4, 1) },
    { from: cellOf(3, 4), to: cellOf(4, 4) },
  ]);

// the tip of the track, and two places at its side
const tip = (s: Sheet): string[] =>
  fieldPicture(s, LONG, [
    { from: cellOf(4, 2), to: cellOf(3, 2) },
    { from: cellOf(3, 1), to: cellOf(3, 2) },
    { from: cellOf(2, 3), to: cellOf(2, 2) },
  ]);

// --- steps 9 and 10, candidates and lottery ---

// the ring of a candidate lies on the lines of its cell: the number inside has no room to spare for a ring drawn inside them
const RING_INSET = 0;
const CANDIDATE_WEIGHT = 2;
const WINNER_WEIGHT = 3.5;

/** the block with the long track and a ring round each candidate, each with the field of its cell as its number */
function candidateRings(s: Sheet, g: Grid): { block: string; rings: string[]; cells: number[] } {
  const found = storyCandidates();
  const block = putBlock(s, g, { burnt: LONG, tint: true, rounds: SETTLED });
  const rings = found.map((k) => {
    const c = g.cell(k.row, k.col);
    const [dx, dy] = [RING_INSET * g.cw, RING_INSET * g.ch];
    return s.use(`g_ring_${k.cell}`, frameOf(ROLE_TONES.sky, CANDIDATE_WEIGHT), { x0: c.x0 + dx, y0: c.y0 + dy, x1: c.x1 - dx, y1: c.y1 - dy });
  });
  found.forEach((k) => cellNumber(s, g, k.cell));
  return { block, rings, cells: found.map((k) => k.cell) };
}

function candidates(s: Sheet): string[] {
  const g = storyGrid(s);
  const { block, rings } = candidateRings(s, g);
  nameBeside(s, g, "candidates.name", g.at(2, 0)[1], "under");
  return [...rings, block];
}

// the strip of the lottery: its height, the arrow that points at it from above and how long it is, in stage units
const STRIP_HIGH = 7;
const POINTER = 6;

function lottery(s: Sheet): string[] {
  const g = storyGrid(s);
  const { block, rings } = candidateRings(s, g);
  const found = storyCandidates();
  const side = boxOf(s, SIDE_AT);
  const strip = stripIn(s, { x0: side.x0, y0: side.y0, x1: side.x1, y1: s.narrow ? side.y1 - 5 : side.y1 - 12 }, found, STRIP_HIGH);
  // a bar over the share that wins, drawn by the act; the ring of the winning cell and the line between the two
  const top = strip.y + STRIP_HIGH / 2;
  const pointer = s.arrow(strip.at(0), top + POINTER, strip.at(0), top + 0.4, { tone: "ink", weight: 2, off: true });
  const winners = strip.edges.map((e) => s.bar((e.from + e.to) / 2, strip.y - STRIP_HIGH / 2, STRIP_HIGH, e.to - e.from, { tone: "two", off: true }));
  const lit = found.map((k) => {
    const c = g.cell(k.row, k.col);
    const [dx, dy] = [RING_INSET * g.cw, RING_INSET * g.ch];
    return s.frame(c.x0 + dx, c.y0 + dy, c.x1 - dx, c.y1 - dy, { tone: "two", weight: WINNER_WEIGHT, off: true });
  });
  const ties = found.map((_, i) => s.tie(lit[i], g.at(found[i].row, found[i].col), strip.bars[i], [(strip.edges[i].from + strip.edges[i].to) / 2, strip.y], { tone: "two", weight: 1.5, off: true }));
  s.act("lottery", (v) => {
    const draws = Math.round(v);
    const roll = draws > 0 ? ROLLS[draws - 1] : 0;
    const win = draws > 0 ? pickCandidate(found, roll) : -1;
    return {
      [pointer]: { alpha: draws > 0 ? 1 : 0, x0: strip.at(roll), x1: strip.at(roll) },
      ...Object.fromEntries([...winners, ...lit, ...ties].map((name, k) => [name, { alpha: k % found.length === win ? 1 : 0 }])),
    };
  });
  return [...strip.bars, ...rings, block, pointer];
}

export const FIRST: Plan[] = [
  { id: "ask", layout: "pair", build: ask },
  { id: "dielectric", layout: "solo", build: dielectric },
  { id: "grid", layout: "solo", build: grid },
  { id: "potential", layout: "solo", build: potential },
  { id: "average", layout: "pair", acts: ["average"], build: average },
  { id: "levels", layout: "solo", build: levels },
  { id: "field", layout: "solo", build: field },
  { id: "tip", layout: "solo", build: tip },
  { id: "candidates", layout: "solo", build: candidates },
  { id: "lottery", layout: "pair", acts: ["lottery"], build: lottery },
];
