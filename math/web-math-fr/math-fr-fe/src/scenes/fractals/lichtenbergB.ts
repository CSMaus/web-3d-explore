import { BIG, dimensionAt } from "@/scenes/fractals/dlaBKit";
import { MAIN, layerAt, viewOf } from "@/scenes/fractals/dlaKit";
import type { ActRange } from "@/scenes/fractals/lichtenbergActs";
import { ROLLS, STORY_TRACK, blockOf, boxOf, heightOf, nameGap, storyCandidates, storyGrid, widthOf } from "@/scenes/fractals/lichtenbergKit";
import type { Where } from "@/scenes/fractals/lichtenbergKit";
import type { Plan, Sheet } from "@/scenes/fractals/lichtenbergSheet";
import { ALL, BUSH_ANGLE, BUSH_SHRINK, BUSH_WORDS, PLANT_ASPECT, PLANT_LAYER, fitBush, heavyLayer, bushItem } from "@/scenes/fractals/lsystemBItems";
import { PER_LEVEL, kochOf } from "@/scenes/fractals/similarKit";
import { sLine } from "@/scenes/kit";
import { frameOf, numberOf } from "@/scenes/stage/items";
import { fitFigure } from "@/scenes/stage/measure";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { plainTo } from "@/scenes/stage/plain";
import { lazyOf } from "@/scenes/stage/prepare";
import type { Lazy } from "@/scenes/stage/prepare";
import { canvasSurface } from "@/scenes/stage/raster";
import type { Surface } from "@/scenes/stage/raster";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Box } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem, Items, Read } from "@/scenes/stage/types";
import { COUNTS } from "@/systems/aggregate";
import {
  BLOCK,
  SETTLED,
  SPOTS,
  TRAIL_BLOCK,
  TRAIL_CELLS,
  TRAIL_WINDOWS,
  branchesOf,
  burnsOf,
  candidatesOf,
  colOf,
  growPoint,
  potentialAfter,
  rowOf,
  settledPotential,
  snapshotAt,
  trailAt,
  trailDimensionAt,
  trailSnapshots,
} from "@/systems/breakdown";
import type { Candidate, Piece, Window } from "@/systems/breakdown";

/**
 * steps 11 to 20 of the page on dielectric breakdown (burn, run, why, eta, zero, one, three, same, name, next): the cycle of one burn (the lottery, the burn, the averaging, the new
 * candidates), a trail grown to 600 cells with the lines of equal potential round it, the three places of it the chapter names, the strip of the lottery at the powers 0, 1 and 3, the trail at
 * each of the three with its dimension, the cluster of chapter 5 beside the trail at the power 1, the rule of the walk and the rule of the potential drawn the same way, the model beside the
 * real pattern, and the figures of the topic so far beside the plane of the next chapter. the numbers are worked out in `src/systems/breakdown.ts`; the parts shared with the first half of
 * the chapter are in `lichtenbergKit.ts`; the acts of this half are in `ACT_RANGE_B` below
 */

type Eta = 0 | 1 | 3;

// --- the acts ---

/** the cells a trail starts at when a button of the second half has not been pressed: enough for its dimension to be worked out */
export const START_CELLS = 60;
/** the parts of one cycle of a burn: the lottery, the burn, the averaging, the new candidates; and how many cycles the button of step `burn` goes through */
export const PARTS = 4;
export const CYCLES = 3;
/** the powers of the switch of step `eta`, in the order of its choices */
export const ETAS: readonly Eta[] = [0, 1, 3];

export const ACT_RANGE_B = {
  /** the button that goes through the cycle of a burn one part at a time: 0 is the candidates of the first burn, then the lottery, the burn, the averaging and the new candidates of the next */
  burn: { min: 0, max: PARTS * CYCLES, step: 1, start: 0 },
  /** the button that grows the trail at the power 1: the cells burnt, from `START_CELLS` to 600 */
  run: { min: START_CELLS, max: TRAIL_CELLS, step: 1, start: START_CELLS },
  /** the switch of the power of the lottery: the index of 0, 1 or 3 in `ETAS` */
  eta: { min: 0, max: ETAS.length - 1, step: 1, start: 1 },
  /** the buttons that grow the trail at the power 0, 1 and 3 to 600 cells */
  zero: { min: START_CELLS, max: TRAIL_CELLS, step: 1, start: START_CELLS },
  one: { min: START_CELLS, max: TRAIL_CELLS, step: 1, start: START_CELLS },
  three: { min: START_CELLS, max: TRAIL_CELLS, step: 1, start: START_CELLS },
} as const satisfies Record<string, ActRange>;

export type SecondAct = keyof typeof ACT_RANGE_B;

/** the starting value of each act */
export const SECOND_START: Record<SecondAct, number> = {
  burn: ACT_RANGE_B.burn.start,
  run: ACT_RANGE_B.run.start,
  eta: ACT_RANGE_B.eta.start,
  zero: ACT_RANGE_B.zero.start,
  one: ACT_RANGE_B.one.start,
  three: ACT_RANGE_B.three.start,
};

// --- parts that only this half of the chapter uses ---

const clamp = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v));
const props = (box: Box): Record<"x0" | "y0" | "x1" | "y1", number> => ({ x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1 });

/** the bytes of a colour as the canvas reads it; black where there is no canvas to ask */
function bytesOf(colour: string): [number, number, number] {
  if (typeof document === "undefined") return [0, 0, 0];
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext("2d");
  if (!ctx) return [0, 0, 0];
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r, g, b];
}

/** the trails and what is worked out from them, each worked out the first time a step asks for it, which is a step before the reader is there (`sheet.need`) */
const TRAILS: Record<Eta, Lazy<unknown>> = { 0: lazyOf(() => trailAt(0)), 1: lazyOf(() => trailAt(1)), 3: lazyOf(() => trailAt(3)) };
const FIELDS: Lazy<unknown> = lazyOf(() => trailSnapshots(1));

type GrownProps = "x0" | "y0" | "x1" | "y1" | "count";
const grown = new Map<string, CustomItem<GrownProps>>();
const LEVEL_WEIGHT = 1;

/**
 * the trail at the power `eta` as a layer under the picture: the first `count` cells burnt, one pixel to a cell of its window, in the colour of the first role, and with `levels` the lines
 * of equal potential the model had when the last 50 cells were burnt. the bitmap is made again only when the number of cells or the colour changes, so a frame that changes nothing only lays it
 * over the canvas. the lines are not marks: a label stands outside the picture
 */
export function grownOf(eta: Eta, win: Window, levels: boolean): CustomItem<GrownProps> {
  const key = `${eta}|${win.col0}.${win.row0}.${win.cols}.${win.rows}|${levels ? 1 : 0}`;
  const known = grown.get(key);
  if (known) return known;
  let surface: Surface | null = null;
  let tried = false;
  let held = "";
  const bitmap = (n: number): Surface | null => {
    if (!tried) {
      surface = canvasSurface(win.cols, win.rows);
      tried = true;
    }
    if (!surface) return null;
    const colour = ROLE_TONES.one();
    const stamp = `${n}|${colour}`;
    if (stamp !== held) {
      held = stamp;
      const cells = new Uint8ClampedArray(win.cols * win.rows * 4);
      const [r, g, b] = bytesOf(colour);
      const trail = trailAt(eta);
      for (let i = 0; i < n; i += 1) {
        const [row, col] = [Math.floor(trail.order[i] / trail.cols) - win.row0, (trail.order[i] % trail.cols) - win.col0];
        if (row >= 0 && row < win.rows && col >= 0 && col < win.cols) cells.set([r, g, b, 255], (row * win.cols + col) * 4);
      }
      surface.put(cells);
    }
    return surface;
  };
  /** the lines of equal potential at `p.count` cells, in stage points: the pieces that lie in the window */
  const levelRuns = (p: Record<GrownProps, number>): [number, number][][] => {
    const snap = levels ? snapshotAt(trailSnapshots(eta), clamp(Math.round(p.count), 0, TRAIL_CELLS)) : null;
    if (!snap) return [];
    const [cw, ch] = [(p.x1 - p.x0) / win.cols, (p.y1 - p.y0) / win.rows];
    const inside = (u: number, v: number): boolean => u >= win.col0 && u <= win.col0 + win.cols && v >= win.row0 && v <= win.row0 + win.rows;
    return snap.pieces.flatMap((pieces) =>
      pieces
        .filter(([u0, v0, u1, v1]) => inside(u0, v0) && inside(u1, v1))
        .map(([u0, v0, u1, v1]): [number, number][] => [[p.x0 + (u0 - win.col0) * cw, p.y1 - (v0 - win.row0) * ch], [p.x0 + (u1 - win.col0) * cw, p.y1 - (v1 - win.row0) * ch]]),
    );
  };
  const item: CustomItem<GrownProps> = {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "count"],
    under: true,
    draw: ({ pen, st }: Ctx, p: Record<GrownProps, number>) => {
      const made = bitmap(clamp(Math.round(p.count), 0, TRAIL_CELLS));
      if (made && typeof pen.ctx.drawImage === "function") {
        const [left, right] = [Math.min(st.px(p.x0), st.px(p.x1)), Math.max(st.px(p.x0), st.px(p.x1))];
        const [top, bottom] = [Math.min(st.py(p.y0), st.py(p.y1)), Math.max(st.py(p.y0), st.py(p.y1))];
        pen.ctx.imageSmoothingEnabled = false;
        pen.ctx.drawImage(made.image, left, top, right - left, bottom - top);
      }
      for (const run of levelRuns(p)) sLine(pen, st, run, ROLE_TONES.ink(), LEVEL_WEIGHT);
    },
    // the line round the box, and the lines of equal potential: a label keeps clear of them, and stands over the cells
    marks: ({ st }: Ctx, p: Record<GrownProps, number>): Mark[] => [
      { pts: [[p.x0, p.y0], [p.x1, p.y0], [p.x1, p.y1], [p.x0, p.y1], [p.x0, p.y0]], r: half(st, 1), through: true },
      ...levelRuns(p).map((pts): Mark => ({ pts, r: half(st, LEVEL_WEIGHT) })),
    ],
  };
  grown.set(key, item);
  return item;
}

type FigureProps = "x0" | "y0" | "x1";

/**
 * a branching figure drawn from pieces that are worked out when it is first drawn, in units of a cell from the top left corner of a window of `cols` by `rows` cells; the figure of the kit
 * takes its pieces at once, and a trail of 600 cells at 300 rows is not grown while the scene is made
 */
function figureOfLazy(pieces: () => readonly Piece[], cols: number, rows: number, colour: () => string, weight: number): CustomItem<FigureProps> {
  const runs = (p: Record<FigureProps, number>): [number, number][][] => {
    const k = (p.x1 - p.x0) / cols;
    return pieces().map(([u0, v0, u1, v1]): [number, number][] => [[p.x0 + u0 * k, p.y0 + (rows - v0) * k], [p.x0 + u1 * k, p.y0 + (rows - v1) * k]]);
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1"],
    draw: ({ pen, st }: Ctx, p: Record<FigureProps, number>) => {
      for (const run of runs(p)) sLine(pen, st, run, colour(), weight);
    },
    marks: ({ st }: Ctx, p: Record<FigureProps, number>): Mark[] => runs(p).map((pts): Mark => ({ pts, r: half(st, weight) })),
  };
}

/** the pieces of a trail's branches in its window, from the top left corner of the window */
const piecesIn = (eta: Eta): Piece[] => {
  const w = TRAIL_WINDOWS[eta];
  return branchesOf(trailAt(eta)).map(([a, b, c, d]): Piece => [a - w.col0, b - w.row0, c - w.col0, d - w.row0]);
};

// the figure of the first step and the trail beside it on step `name`, in lines of one weight
const FIGURE_WEIGHT = 1.5;
const FIGURE_BLOCK = { rows: 61, cols: 61 };
const REAL_TRAIL = growPoint(1, TRAIL_CELLS, 4, FIGURE_BLOCK);
const REAL_ITEM = figureOfLazy(() => branchesOf(REAL_TRAIL), REAL_TRAIL.cols, REAL_TRAIL.rows, ROLE_TONES.sky, FIGURE_WEIGHT);
const MODEL_ITEM = figureOfLazy(() => piecesIn(1), TRAIL_WINDOWS[1].cols, TRAIL_WINDOWS[1].rows, ROLE_TONES.one, FIGURE_WEIGHT);

// --- the places of a step ---

// the room of a trail and of the counter beside it (under it on a phone), in percent of the field
const FIG: Where = { wide: [3, 60, 6, 94], narrow: [4, 96, 2, 72] };
const PANEL: Where = { wide: [66, 98, 20, 80], narrow: [4, 96, 74, 99] };

/** a head over its number, centred in a room: the number follows the picture, whole or with this many digits after the decimal sign */
function counter(s: Sheet, room: Box, id: string, start: number, follow: (read: Read<Items>) => number, o: { whole?: boolean; fixed?: number } = {}): { label: string; value: string } {
  const [lab, num, gap] = [heightOf(s, "label"), heightOf(s, "number"), nameGap(s)];
  const x = (room.x0 + room.x1) / 2;
  const top = (room.y0 + room.y1) / 2 + (lab + gap + num) / 2;
  const label = s.label(id, x, top - lab / 2, { align: "center" });
  const value = s.num(x, top - lab - gap - num / 2, start, { align: "center", tone: "ink", solo: true, ...(o.whole ? { whole: true } : { fixed: o.fixed ?? 2 }) });
  s.link(value, "value", follow);
  return { label, value };
}

// --- step 11, burn ---

export const BURNS = burnsOf(STORY_TRACK, ROLLS, 1, CYCLES);
/** the cells burnt after `n` burns of the lottery with the rolls of the button of step `lottery` */
export const burnTrack = (n: number): readonly number[] => {
  const k = Math.round(n);
  return k <= 0 ? STORY_TRACK : BURNS[Math.min(k, BURNS.length) - 1].after;
};
const BURN_BLOCK = blockOf(burnTrack);
const BURN_NUMBER = numberOf(ROLE_TONES.ink, "center", (v) => plainTo(v, 2));
/** the candidates before the burn `k`, with the shares of the lottery at the power 1 */
const foundAt = (k: number): Candidate[] => BURNS[k]?.found ?? candidatesOf(burnTrack(k), settledPotential(burnTrack(k)), 1);
const MOST_FOUND = Math.max(...Array.from({ length: CYCLES + 1 }, (_, k) => foundAt(k).length));
const INNER_CELLS = Array.from({ length: BLOCK.rows - 2 }, (_, r) => Array.from({ length: BLOCK.cols - 2 }, (_, c) => (r + 1) * BLOCK.cols + c + 1)).flat();

/** what the picture of step `burn` shows at a value of its act: the cycle, the part of it, the cells burnt and the rounds of averaging, the candidates and the pick of the lottery */
export function burnState(value: number) {
  const v = clamp(Math.round(value), ACT_RANGE_B.burn.min, ACT_RANGE_B.burn.max);
  const [k, p] = [Math.floor(v / PARTS), v % PARTS];
  const drawing = p < 2;
  return {
    k,
    p,
    burnt: k + (p >= 2 ? 1 : 0),
    rounds: p === 2 ? 0 : SETTLED,
    found: drawing ? foundAt(k) : [],
    pick: p === 1 ? (BURNS[k]?.pick ?? -1) : -1,
    roll: BURNS[k]?.roll ?? 0,
  };
}

const STRIP_HIGH = 7;
const POINTER = 6;
const SIDE: Where = { wide: [52, 98, 8, 92], narrow: [4, 96, 58, 99] };

function burn(s: Sheet): string[] {
  const g = storyGrid(s);
  const start = burnState(ACT_RANGE_B.burn.start);
  const block = s.use("b_block", BURN_BLOCK, { ...props(g.box), rounds: start.rounds, burnt: start.burnt, tint: 1 });
  const first = potentialAfter(burnTrack(0), SETTLED);
  const numbers = Array.from({ length: BLOCK.rows * BLOCK.cols }, (_, cell) => {
    const [x, y] = g.at(rowOf(BLOCK, cell), colOf(BLOCK, cell));
    const name = s.use(`b_cell_${cell}`, BURN_NUMBER, { x, y, value: first[cell] });
    s.link(name, "value", (read) => potentialAfter(burnTrack(read.value(block, "burnt")), read.value(block, "rounds"))[cell]);
    return name;
  });
  // a ring on each cell inside the block that may be a candidate, and a thicker one for the pick of the lottery: shown by the act
  const cellBox = (cell: number): Box => g.cell(rowOf(BLOCK, cell), colOf(BLOCK, cell));
  const rings = INNER_CELLS.map((cell) => s.use(`b_ring_${cell}`, frameOf(ROLE_TONES.sky, 2), props(cellBox(cell)), { off: true }));
  const picks = INNER_CELLS.map((cell) => s.use(`b_pick_${cell}`, frameOf(ROLE_TONES.two, 3.5), props(cellBox(cell)), { off: true }));
  // the strip of the lottery: one bar for each candidate, as wide as its share, and over the bar of the pick the same bar in the second role
  const side = boxOf(s, SIDE);
  const strip: Box = { x0: side.x0, y0: side.y0, x1: side.x1, y1: s.narrow ? side.y1 - 5 : side.y1 - 12 };
  const [y, width] = [(strip.y0 + strip.y1) / 2, strip.x1 - strip.x0];
  const bars = Array.from({ length: MOST_FOUND }, () => s.bar(strip.x0 + 0.5, y - STRIP_HIGH / 2, STRIP_HIGH, 1, { tone: "one", off: true }));
  const lit = Array.from({ length: MOST_FOUND }, () => s.bar(strip.x0 + 0.5, y - STRIP_HIGH / 2, STRIP_HIGH, 1, { tone: "two", off: true }));
  const top = y + STRIP_HIGH / 2;
  const pointer = s.arrow(strip.x0, top + POINTER, strip.x0, top + 0.4, { tone: "ink", weight: 2, off: true });
  s.act("burn", (value) => {
    const now = burnState(value);
    const edges: { mid: number; wide: number }[] = [];
    let from = strip.x0;
    for (const k of now.found) {
      edges.push({ mid: from + (k.share * width) / 2, wide: k.share * width });
      from += k.share * width;
    }
    const shown = new Set(now.found.map((k) => k.cell));
    const win = now.pick >= 0 ? now.found[now.pick].cell : -1;
    return {
      [block]: { burnt: now.burnt, rounds: now.rounds },
      ...Object.fromEntries(INNER_CELLS.map((cell, i) => [rings[i], { alpha: shown.has(cell) ? 1 : 0 }])),
      ...Object.fromEntries(INNER_CELLS.map((cell, i) => [picks[i], { alpha: cell === win ? 1 : 0 }])),
      ...Object.fromEntries(bars.map((bar, j) => [bar, edges[j] ? { alpha: 1, x: edges[j].mid, width: edges[j].wide } : { alpha: 0 }])),
      ...Object.fromEntries(lit.map((bar, j) => [bar, edges[j] && j === now.pick ? { alpha: 1, x: edges[j].mid, width: edges[j].wide } : { alpha: 0 }])),
      [pointer]: { alpha: now.pick >= 0 ? 1 : 0, x0: strip.x0 + now.roll * width, x1: strip.x0 + now.roll * width },
    };
  });
  return [block, ...numbers, ...bars];
}

// --- step 12, run ---

/** a trail window that holds the picture of a trail at a power, fitted into a box */
const fitWindow = (box: Box, win: Window): Box => fitFigure(box, win.rows / win.cols);

function trailPicture(s: Sheet, eta: Eta, name: string, levels: boolean, box: Box, start: number): string {
  s.need(TRAILS[eta]);
  if (levels) s.need(FIELDS);
  return s.use(name, grownOf(eta, TRAIL_WINDOWS[eta], levels), { ...props(fitWindow(box, TRAIL_WINDOWS[eta])), count: start });
}

function run(s: Sheet): string[] {
  const trail = trailPicture(s, 1, "t_run", true, boxOf(s, FIG), ACT_RANGE_B.run.start);
  s.act("run", (v) => ({ [trail]: { count: v } }));
  counter(s, boxOf(s, PANEL), "burnt.count", ACT_RANGE_B.run.start, (read) => Math.round(read.value(trail, "count")), { whole: true });
  return [trail];
}

// --- step 13, why ---

const WHY_FIG: Where = { wide: [3, 62, 6, 94], narrow: [4, 96, 2, 72] };
// the room of the three names: a column at the right of the picture on a wide stage, a row under it on a phone
const WHY_NAMES: Where = { wide: [68, 98, 6, 94], narrow: [4, 96, 76, 99] };
// the marker round a place of the trail is this many cells across, and the line from it to its name is this thick
const MARKER = 3;
const NAME_LINE = 1.5;
// the letters of the site's font are wider than the builder's measure of a text says, by about this share; two names in a row are this far apart, in stage units
const WIDER = 1.2;
const NAME_APART = 6;

function why(s: Sheet): string[] {
  const win = SPOTS.window;
  const box = fitWindow(boxOf(s, WHY_FIG), win);
  s.need(TRAILS[1]);
  s.need(FIELDS);
  const trail = s.use("t_why", grownOf(1, win, true), { ...props(box), count: TRAIL_CELLS });
  const [cw, ch] = [(box.x1 - box.x0) / win.cols, (box.y1 - box.y0) / win.rows];
  const spots = [
    { cell: SPOTS.grows, id: "grows.name" },
    { cell: SPOTS.fork, id: "branch.name" },
    { cell: SPOTS.stalled, id: "stopped.name" },
  ].map((spot) => ({ ...spot, at: [box.x0 + (colOf(TRAIL_BLOCK, spot.cell) - win.col0 + 0.5) * cw, box.y1 - (rowOf(TRAIL_BLOCK, spot.cell) - win.row0 + 0.5) * ch] as [number, number] }));
  // a marker round each place; the names stand in their room in the order of the places (from the top on a wide stage, from the left on a phone), and a line joins each to its marker
  for (const spot of spots) s.frame(spot.at[0] - (MARKER * cw) / 2, spot.at[1] - (MARKER * ch) / 2, spot.at[0] + (MARKER * cw) / 2, spot.at[1] + (MARKER * ch) / 2, { tone: "two", weight: 2 });
  const [room, lab, gap] = [boxOf(s, WHY_NAMES), heightOf(s, "label"), nameGap(s)];
  const order = [...spots].sort((a, b) => (s.narrow ? a.at[0] - b.at[0] : b.at[1] - a.at[1]));
  const my = (room.y0 + room.y1) / 2;
  // on a phone the three names stand in one row, side by side as wide as they are with a clear space between, the row in the middle of its room
  const wideBy = (id: string): number => WIDER * widthOf(s, s.book.word(id), "label");
  const row = order.reduce((sum, spot) => sum + wideBy(spot.id), 0) + (order.length - 1) * NAME_APART;
  const centres = new Map<string, number>();
  let cursor = (room.x0 + room.x1) / 2 - row / 2;
  for (const spot of order) {
    centres.set(spot.id, cursor + wideBy(spot.id) / 2);
    cursor += wideBy(spot.id) + NAME_APART;
  }
  for (const spot of spots) {
    const rank = order.indexOf(spot);
    if (s.narrow) {
      const x = centres.get(spot.id) as number;
      s.label(spot.id, x, my, { align: "center", tone: "ink" });
      s.seg(spot.at[0], spot.at[1] - (MARKER * ch) / 2, x, my + lab / 2 + gap, { tone: "two", weight: NAME_LINE });
    } else {
      const y = my + (1 - rank) * 6 * lab;
      s.label(spot.id, room.x0 + widthOf(s, s.book.word(spot.id), "label") / 2, y, { align: "center", tone: "ink" });
      s.seg(spot.at[0] + (MARKER * cw) / 2, spot.at[1], room.x0 - gap, y, { tone: "two", weight: NAME_LINE });
    }
  }
  return [trail];
}

// --- step 14, eta ---

const ETA_AT: Where = { wide: [4, 96, 6, 94], narrow: [4, 96, 4, 96] };
const ETA_STRIP = 6;
const ETA_CHARS = 14;

/** the formula of the lottery at the power the switch stands at: the chance of a cell is as its field to that power */
const etaTex = (value: number): string => `p\\propto E^{\\eta},\\ \\eta=${String(Math.round(value))}`;

function eta(s: Sheet): string[] {
  const area = boxOf(s, ETA_AT);
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const found = ETAS.map((power) => storyCandidates(power));
  // the power the switch stands at is a number the act sets and the formula and the rings follow
  const chosen = s.num(area.x0, area.y1, ETAS[ACT_RANGE_B.eta.start], { whole: true, off: true, solo: true });
  s.record(etaTex, ETAS[ACT_RANGE_B.eta.start], (read) => read.value(chosen, "value"), (area.x0 + area.x1) / 2, area.y1 - lab, { chars: ETA_CHARS });
  const rows = ETAS.map((power, i) => {
    const y = area.y1 - 2 * lab - (i + 0.5) * ((area.y1 - area.y0 - 3 * lab) / ETAS.length);
    const strip = { x0: area.x0 + 8 * gap, x1: area.x1 - gap, y0: y - ETA_STRIP / 2, y1: y + ETA_STRIP / 2 };
    s.num(area.x0 + 3 * gap, y, power, { whole: true, tone: "ink" });
    let from = strip.x0;
    const tip = found[i].findIndex((k) => k.row === 4 && k.col === 2);
    found[i].forEach((k, j) => {
      const w = k.share * (strip.x1 - strip.x0);
      s.bar(from + w / 2, strip.y0, ETA_STRIP, w, { tone: j === tip ? "two" : "one" });
      from += w;
    });
    return s.frame(strip.x0 - gap, strip.y0 - gap, strip.x1 + gap, strip.y1 + gap, { tone: "sky", weight: 2, off: true });
  });
  s.act("eta", (value) => ({
    [chosen]: { value: ETAS[clamp(Math.round(value), 0, ETAS.length - 1)] },
    ...Object.fromEntries(rows.map((row, i) => [row, { alpha: i === clamp(Math.round(value), 0, ETAS.length - 1) ? 1 : 0 }])),
  }));
  return rows;
}

// --- steps 15 to 17, zero, one and three ---

/** the trail at a power, grown by a button, with its dimension beside it (under it on a phone) */
function growing(s: Sheet, power: Eta, act: "zero" | "one" | "three"): string[] {
  const trail = trailPicture(s, power, `t_${act}`, false, boxOf(s, FIG), ACT_RANGE_B[act].start);
  s.act(act, (v) => ({ [trail]: { count: v } }));
  counter(s, boxOf(s, PANEL), "readout.dim", 0, (read) => trailDimensionAt(power, read.value(trail, "count")));
  return [trail];
}

const zero = (s: Sheet): string[] => growing(s, 0, "zero");
const three = (s: Sheet): string[] => growing(s, 3, "three");

// the trail at the power 1 and the cluster of chapter 5 side by side, each with its dimension under it
const ONE_TRAIL: Where = { wide: [3, 48, 6, 74], narrow: [2, 49, 2, 48] };
const ONE_CLUSTER: Where = { wide: [52, 97, 6, 74], narrow: [51, 98, 2, 48] };
const ONE_TRAIL_READ: Where = { wide: [3, 48, 76, 96], narrow: [2, 49, 50, 66] };
const ONE_CLUSTER_READ: Where = { wide: [52, 97, 76, 96], narrow: [51, 98, 50, 66] };

function one(s: Sheet): string[] {
  const trail = trailPicture(s, 1, "t_one", false, boxOf(s, ONE_TRAIL), ACT_RANGE_B.one.start);
  s.act("one", (v) => ({ [trail]: { count: v } }));
  counter(s, boxOf(s, ONE_TRAIL_READ), "readout.dim", 0, (read) => trailDimensionAt(1, read.value(trail, "count")));
  // the cluster of chapter 5, the same 2000 particles and the same seed, with its own dimension
  s.need(MAIN);
  const view = viewOf(fitFigure(boxOf(s, ONE_CLUSTER), 1), 167);
  const cluster = layerAt(s, BIG, view.box, COUNTS.thousand);
  counter(s, boxOf(s, ONE_CLUSTER_READ), "readout.dim", 0, () => dimensionAt(MAIN, COUNTS.thousand));
  return [trail, cluster];
}

// --- step 18, same ---

const SAME_AT: Where = { wide: [0, 100, 4, 96], narrow: [0, 100, 2, 98] };
// the cells of a cross and the gaps between them, in stage units on each stage
const CROSS = { wide: { cw: 9, ch: 6, gx: 4, gy: 3 }, narrow: { cw: 18, ch: 7, gx: 4, gy: 3 } };
const CROSS_ARROW = 1.5;

/** a cell and its four neighbours, each a frame, with an arrow between each neighbour and the cell: out of the cell for the step of the walk, into it for the mean */
function cross(s: Sheet, cx: number, cy: number, into: boolean): { bottom: number } {
  const k = s.narrow ? CROSS.narrow : CROSS.wide;
  const [px, py] = [k.cw + k.gx, k.ch + k.gy];
  const here = (x: number, y: number): [number, number, number, number] => [x - k.cw / 2, y - k.ch / 2, x + k.cw / 2, y + k.ch / 2];
  s.frame(...here(cx, cy), { tone: "sky", weight: 2 });
  const slots: [number, number][] = [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([i, j]) => [cx + i * px, cy - j * py]);
  slots.forEach(([x, y]) => s.frame(...here(x, y), { tone: "muted" }));
  slots.forEach(([x, y]) => {
    const vertical = x === cx;
    const sign = vertical ? Math.sign(cy - y) : Math.sign(cx - x);
    const [a, b] = vertical ? [y + (sign * k.ch) / 2, cy - (sign * k.ch) / 2] : [x + (sign * k.cw) / 2, cx - (sign * k.cw) / 2];
    const [from, to] = into ? [a, b] : [b, a];
    if (vertical) s.arrow(x, from, cx, to, { tone: "ink", weight: CROSS_ARROW });
    else s.arrow(from, y, to, cy, { tone: "ink", weight: CROSS_ARROW });
  });
  return { bottom: cy - py - k.ch / 2 };
}

function same(s: Sheet): string[] {
  const f = boxOf(s, SAME_AT);
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const [wide, high] = [f.x1 - f.x0, f.y1 - f.y0];
  // two crosses side by side with the sign between them on a wide stage, one over the other on a phone
  const centres: [number, number][] = s.narrow ? [[f.x0 + wide / 2, f.y1 - 12.5], [f.x0 + wide / 2, f.y0 + 23]] : [[f.x0 + 0.24 * wide, f.y0 + 0.58 * high], [f.x0 + 0.76 * wide, f.y0 + 0.58 * high]];
  const walk = cross(s, centres[0][0], centres[0][1], false);
  const mean = cross(s, centres[1][0], centres[1][1], true);
  s.label("walk.note", centres[0][0], walk.bottom - gap - lab / 2, { align: "center", tone: "ink" });
  s.label("mean.note", centres[1][0], mean.bottom - gap - lab / 2, { align: "center", tone: "ink" });
  // the sign of equality between the two, and under it the name of what the two have in common
  const mx = (centres[0][0] + centres[1][0]) / 2;
  const [signAt, ruleAt] = s.narrow ? [f.y0 + 54, f.y0 + 43] :[(centres[0][1] + centres[1][1]) / 2, walk.bottom - gap - lab / 2 - 3 * lab];
  const sign = s.lit(mx, signAt, "=", { tone: "ink", align: "center", role: "main" });
  s.label("one.rule", mx, ruleAt, { align: "center", tone: "ink" });
  return [sign];
}

// --- step 19, name ---

const NAME_MODEL: Where = { wide: [4, 48, 6, 76], narrow: [2, 49, 2, 46] };
const NAME_REAL: Where = { wide: [52, 96, 6, 76], narrow: [51, 98, 2, 46] };
const NAME_MODEL_READ: Where = { wide: [4, 48, 78, 96], narrow: [2, 49, 48, 66] };
const NAME_REAL_NOTE: Where = { wide: [52, 96, 78, 96], narrow: [51, 98, 48, 66] };

function name(s: Sheet): string[] {
  s.need(TRAILS[1]);
  // both pictures are as wide as the narrower of the two would be in its room, so they stand side by side at one size, each in the middle of its room
  const [modelRoom, realRoom] = [boxOf(s, NAME_MODEL), boxOf(s, NAME_REAL)];
  const w = TRAIL_WINDOWS[1];
  const aspect = w.rows / w.cols;
  const side = Math.min(...[fitFigure(modelRoom, aspect), fitFigure(realRoom, 1)].map((b) => b.x1 - b.x0));
  const inMiddle = (room: Box, shape: number): Box => {
    const [cx, cy] = [(room.x0 + room.x1) / 2, (room.y0 + room.y1) / 2];
    return { x0: cx - side / 2, y0: cy - (side * shape) / 2, x1: cx + side / 2, y1: cy + (side * shape) / 2 };
  };
  const [model, real] = [inMiddle(modelRoom, aspect), inMiddle(realRoom, 1)];
  const figure = s.own("model", MODEL_ITEM, { x0: model.x0, y0: model.y0, x1: model.x1 });
  s.own("real", REAL_ITEM, { x0: real.x0, y0: real.y0, x1: real.x1 });
  counter(s, boxOf(s, NAME_MODEL_READ), "readout.dim", 0, () => trailDimensionAt(1, TRAIL_CELLS));
  const note = boxOf(s, NAME_REAL_NOTE);
  s.caption("real.note", (note.x0 + note.x1) / 2, (note.y0 + note.y1) / 2 + (s.narrow ? heightOf(s, "label") / 2 : 0), s.narrow ? 2 : 1, { tone: "ink" });
  return [figure];
}

// --- step 20, next ---

const NEXT_DONE: Where = { wide: [3, 62, 6, 78], narrow: [3, 97, 2, 54] };
const NEXT_DONE_NOTE: Where = { wide: [3, 62, 82, 96], narrow: [3, 97, 55, 63] };
const NEXT_PLANE: Where = { wide: [68, 97, 6, 78], narrow: [12, 88, 66, 92] };
const NEXT_PLANE_NOTE: Where = { wide: [68, 97, 82, 96], narrow: [3, 97, 93, 99] };
const KOCH_ASPECT = Math.sqrt(3) / 6;
const KOCH_ITEM = kochOf(ROLE_TONES.one, 1.5);
const KOCH_LEVEL = 4;
const BUSH_PASS = BUSH_WORDS.length - 1;

function next(s: Sheet): string[] {
  s.need(TRAILS[1]);
  s.need(MAIN);
  const room = boxOf(s, NEXT_DONE);
  const [cols, rows] = [3, 2];
  const cell = (i: number): Box => {
    const [col, row] = [i % cols, Math.floor(i / cols)];
    const [w, h] = [(room.x1 - room.x0) / cols, (room.y1 - room.y0) / rows];
    const inset = nameGap(s);
    return { x0: room.x0 + col * w + inset, y0: room.y1 - (row + 1) * h + inset, x1: room.x0 + (col + 1) * w - inset, y1: room.y1 - row * h - inset };
  };
  // the five figures of the topic so far, each in its cell: the curve of Koch, the fern, the bush, the cluster and the trail of a spark
  const koch = fitFigure(cell(0), KOCH_ASPECT);
  const curve = s.own("koch", KOCH_ITEM, { x0: koch.x0, y0: (koch.y0 + koch.y1) / 2 - (KOCH_ASPECT * (koch.x1 - koch.x0)) / 2, x1: koch.x1, lv: KOCH_LEVEL * PER_LEVEL });
  const fern = heavyLayer(s, "plant", PLANT_LAYER, fitFigure(cell(1), PLANT_ASPECT));
  const fit = fitBush(BUSH_WORDS, BUSH_ANGLE, BUSH_SHRINK, cell(2));
  const bush = s.own("bush", bushItem("lichtenberg_bush", BUSH_WORDS, BUSH_SHRINK, { weight: 1.5, tone: ROLE_TONES.one }), { x: fit.x, y: fit.y, s0: fit.s0, rot: 0, angle: BUSH_ANGLE, pass: BUSH_PASS, k: ALL, arrow: 0 });
  const cluster = layerAt(s, BIG, viewOf(fitFigure(cell(3), 1), 167).box, COUNTS.thousand);
  const spark = s.use("t_next", grownOf(1, TRAIL_WINDOWS[1], false), { ...props(fitWindow(cell(4), TRAIL_WINDOWS[1])), count: TRAIL_CELLS });
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const done = boxOf(s, NEXT_DONE_NOTE);
  s.label("built.note", (done.x0 + done.x1) / 2, done.y1 - lab / 2 - gap, { align: "center", tone: "ink" });
  // the plane: two axes, a point and the arrow to the point the step takes it to
  const plane = boxOf(s, NEXT_PLANE);
  const [cx, cy] = [(plane.x0 + plane.x1) / 2, (plane.y0 + plane.y1) / 2];
  const [rx, ry] = [(plane.x1 - plane.x0) / 2, (plane.y1 - plane.y0) / 2];
  s.arrow(cx - rx, cy, cx + rx, cy, { tone: "muted", weight: 1.5 });
  s.arrow(cx, cy - ry, cx, cy + ry, { tone: "muted", weight: 1.5 });
  const [from, to] = [[cx - 0.45 * rx, cy - 0.35 * ry], [cx + 0.4 * rx, cy + 0.5 * ry]];
  s.arrow(from[0], from[1], to[0], to[1], { tone: "ink", weight: 2 });
  s.dot(from[0], from[1], { tone: "one" });
  s.dot(to[0], to[1], { tone: "two" });
  const stepNote = boxOf(s, NEXT_PLANE_NOTE);
  s.label("point.note", (stepNote.x0 + stepNote.x1) / 2, (stepNote.y0 + stepNote.y1) / 2, { align: "center", tone: "ink" });
  return [curve, fern, bush, cluster, spark];
}

export const SECOND: Plan[] = [
  { id: "burn", layout: "pair", acts: ["burn"], build: burn },
  { id: "run", layout: "pair", acts: ["run"], build: run },
  { id: "why", layout: "pair", build: why },
  { id: "eta", layout: "pair", acts: ["eta"], build: eta },
  { id: "zero", layout: "pair", acts: ["zero"], build: zero },
  { id: "one", layout: "pair", acts: ["one"], build: one },
  { id: "three", layout: "pair", acts: ["three"], build: three },
  { id: "same", layout: "solo", build: same },
  { id: "name", layout: "pair", build: name },
  { id: "next", layout: "pair", build: next },
];
