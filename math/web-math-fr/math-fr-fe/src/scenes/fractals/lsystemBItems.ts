import { sLine, sRing } from "@/scenes/kit";
import { drawArrow } from "@/scenes/stage/arrow";
import type { Point } from "@/scenes/stage/geometry";
import { lineMark } from "@/scenes/stage/measure";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { lazyOf } from "@/scenes/stage/prepare";
import { rasterOf } from "@/scenes/stage/raster";
import type { Raster } from "@/scenes/stage/raster";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Box, Sheet } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { wordsOf } from "@/scenes/fractals/lsystemKit";
import { FIRST_DROPPED, SIERPINSKI, playGame } from "@/systems/ifs";
import { LSYS_PRESETS, expand, parseRules, penAfter, rngFrom, turtle } from "@/systems/lsystem";
import type { PenState } from "@/systems/lsystem";

/**
 * the parts of steps 12 to 21 of the page on rewriting systems that only the second half of the chapter draws: a pen that reads a word with brackets (the places it
 * remembers as rings, the returns as dashed lines), a drawing of a word that may be turned and shaken (the plants, the curves), and two layers for the heavy pictures (the plant
 * of six passes, the triangle of the game of chance). the words are made by `expand` and the pen by `turtle` and `penAfter` of `src/systems/lsystem.ts`; no rewriting and no pen of
 * this page stands beside them. every text on these pictures is made by the sheet, not by an item
 */

// --- the words of the second half ---

/** the rule of the bush: each segment becomes a stem with two twigs; the angle of the turn; the passes the button goes to; the step of the pen is this many times shorter at each pass */
export const BUSH_RULES = "F = F[+F]F[-F]F";
export const BUSH_ANGLE = 25;
export const BUSH_PASSES = 4;
export const BUSH_SHRINK = 3;
export const BUSH_WORDS: string[] = wordsOf("F", BUSH_RULES, BUSH_PASSES);
/** the word of the stem with two twigs (the first pass), and the word of the step of the brackets */
export const TWIG: string = BUSH_WORDS[1];
export const BRANCH_WORD = "F[+F]F";

/** the plant of the experiment: its rules, angle and passes are the preset's own */
export const PLANT = LSYS_PRESETS.plant;
const MOST_LETTERS = 1_000_000;
export const PLANT_WORD: string = expand(PLANT.axiom, parseRules(PLANT.rules), PLANT.passes, MOST_LETTERS).word;
/** the plants of the step of chance have this many passes, so three of them are drawn at every frame of a slider */
export const CHANCE_PASSES = 4;
export const CHANCE_WORD: string = expand(PLANT.axiom, parseRules(PLANT.rules), CHANCE_PASSES, MOST_LETTERS).word;

/** the three curves of the choice: the preset of the experiment, its name there, and its rules cut into rows short enough for a phone */
export const CURVE_KEYS = ["dragon", "Sierpinski arrowhead", "Gosper flowsnake"] as const;
const ROW_LETTERS = 12;
/** the rules of a preset as the rows they are set in: a rule longer than a row goes on in the row under it */
export function ruleRows(rulesText: string): string[] {
  return Object.entries(parseRules(rulesText)).flatMap(([from, to]) => {
    const text = `${from}→${to}`;
    return Array.from({ length: Math.ceil(text.length / ROW_LETTERS) }, (_, i) => text.slice(i * ROW_LETTERS, (i + 1) * ROW_LETTERS));
  });
}

// --- the pen with brackets ---

export type Bounds = { x0: number; x1: number; y0: number; y1: number };
const NO_JITTER = () => 0;
const EPS = 1e-9;
const CACHE_MOST = 40;
const rad = (deg: number): number => (deg * Math.PI) / 180;

const BOUNDS = new Map<string, Bounds>();
/** the box a word's picture takes with the step of the pen 1 and the picture turned by `rot` degrees about where the pen starts */
export function boundsOf(text: string, angle: number, rot = 0): Bounds {
  const key = `${angle}|${rot}|${text}`;
  const known = BOUNDS.get(key);
  if (known) return known;
  const [cr, sr] = [Math.cos(rad(rot)), Math.sin(rad(rot))];
  const pts: Point[] = [[0, 0]];
  for (const seg of turtle(text, angle, 0, NO_JITTER)) pts.push([seg.x0 * cr - seg.y0 * sr, seg.x0 * sr + seg.y0 * cr], [seg.x1 * cr - seg.y1 * sr, seg.x1 * sr + seg.y1 * cr]);
  const [xs, ys] = [pts.map((q) => q[0]), pts.map((q) => q[1])];
  if (BOUNDS.size > CACHE_MOST * 10) BOUNDS.clear();
  const made = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  BOUNDS.set(key, made);
  return made;
}

const STATES = new Map<string, Map<string, PenState>>();
/** the pen after the first `letters` letters of a word, read through `penAfter` and kept */
export function stateAt(text: string, angle: number, letters: number): PenState {
  let own = STATES.get(text);
  if (!own) {
    if (STATES.size > CACHE_MOST) STATES.clear();
    own = new Map();
    STATES.set(text, own);
  }
  const key = `${angle}|${letters}`;
  const known = own.get(key);
  if (known) return known;
  const made = penAfter(text, angle, letters);
  own.set(key, made);
  return made;
}

/** where a picture of a word of the given bounds stands in a box: the step of the pen of the last pass and the place the pen starts at, so the whole picture fills the box and is centred in it */
export function fitBush(words: readonly string[], angle: number, shrink: number, box: Box, rot = 0): { x: number; y: number; s0: number } {
  const last = words.length - 1;
  const b = boundsOf(words[last], angle, rot);
  const [w, h] = [Math.max(b.x1 - b.x0, EPS), Math.max(b.y1 - b.y0, EPS)];
  const step = Math.min((box.x1 - box.x0) / w, (box.y1 - box.y0) / h);
  const [mx, my] = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
  return { x: mx - ((b.x0 + b.x1) / 2) * step, y: my - ((b.y0 + b.y1) / 2) * step, s0: step * shrink ** last };
}

export type BushProps = "x" | "y" | "s0" | "rot" | "angle" | "pass" | "k" | "arrow";
/** a value of `k` that is more than any word has letters: the pen has read the whole word */
export const ALL = 1e9;
const DRAWN = /[A-WZ]/;

export type BushPicture = { runs: Point[][]; arrow: [Point, Point] | null; standing: Point; heading: number; rings: Point[]; returns: [Point, Point][] };

/**
 * what the pen has drawn after `k` letters of the word of the pass `pass` of a list of words (the step of the pen is `shrink` times shorter with each pass): its lines in runs of points, the
 * way it faces, where it stands, the places it remembers (an opened bracket not yet closed) and the returns it has made (a closed bracket), in stage units. the picture is turned by `rot` degrees about
 * the place the pen starts at, which is (`x`, `y`)
 */
export function bushPicture(words: readonly string[], shrink: number, p: Record<BushProps, number>, arrowLength: number): BushPicture {
  const index = Math.max(0, Math.min(words.length - 1, Math.round(p.pass)));
  const text = words[index];
  const s = p.s0 * shrink ** -index;
  const [cr, sr] = [Math.cos(rad(p.rot)), Math.sin(rad(p.rot))];
  const at = (x: number, y: number): Point => [p.x + (x * cr - y * sr) * s, p.y + (x * sr + y * cr) * s];
  const done = Math.min(text.length, Math.floor(p.k));
  const fraction = p.k >= text.length ? 0 : p.k - done;
  const state = stateAt(text, p.angle, done);
  const runs: Point[][] = [];
  let end: Point | null = null;
  for (const seg of state.segs) {
    const [a, b] = [at(seg.x0, seg.y0), at(seg.x1, seg.y1)];
    if (end && Math.hypot(seg.x0 - end[0], seg.y0 - end[1]) < EPS) runs[runs.length - 1].push(b);
    else runs.push([a, b]);
    end = [seg.x1, seg.y1];
  }
  let [x, y, heading] = [state.x, state.y, state.heading];
  const letter = fraction > 0 ? text[done] : "";
  if (DRAWN.test(letter)) {
    [x, y] = [x + Math.cos(heading) * fraction, y + Math.sin(heading) * fraction];
    const [a, b] = [at(state.x, state.y), at(x, y)];
    if (end && Math.hypot(state.x - end[0], state.y - end[1]) < EPS) runs[runs.length - 1].push(b);
    else runs.push([a, b]);
  } else if (letter === "+") heading += rad(fraction * p.angle);
  else if (letter === "-") heading -= rad(fraction * p.angle);
  const standing = at(x, y);
  const [dx, dy] = [Math.cos(heading), Math.sin(heading)];
  const arrow: [Point, Point] | null = p.arrow > 0.5 ? [standing, [standing[0] + (dx * cr - dy * sr) * arrowLength, standing[1] + (dx * sr + dy * cr) * arrowLength]] : null;
  // the brackets among the letters done: an opened one that is not closed is a remembered place, a closed one is a return from where the pen stood to the place it remembered
  const open: number[] = [];
  const returns: [Point, Point][] = [];
  for (let i = 0; i < done; i += 1) {
    if (text[i] === "[") open.push(i);
    else if (text[i] === "]" && open.length) {
      open.pop();
      const [from, to] = [stateAt(text, p.angle, i), stateAt(text, p.angle, i + 1)];
      returns.push([at(from.x, from.y), at(to.x, to.y)]);
    }
  }
  const rings = open.map((i): Point => {
    const place = stateAt(text, p.angle, i);
    return at(place.x, place.y);
  });
  return { runs, arrow, standing, heading, rings, returns };
}

// the length of the arrow of direction in pixels, the radius of a ring of a remembered place, the length of a dash of a return and the gap between two dashes
const ARROW_PX = 22;
/** the arrow of the pen on the step that reads a word with brackets letter by letter: twice the usual one, the pen being what the reader follows */
export const PEN_ARROW_PX = 2 * ARROW_PX;
const RING_PX = 7;
const DASH_PX = 6;
const DASH_GAP_PX = 5;

/** the dashes of a line from `a` to `b`, as pairs of points, the first dash from `a` */
export function dashesOf(a: Point, b: Point, dash: number, gap: number): [Point, Point][] {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (length < EPS) return [];
  const [ux, uy] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  const out: [Point, Point][] = [];
  for (let at = 0; at < length; at += dash + gap) {
    const to = Math.min(length, at + dash);
    out.push([[a[0] + ux * at, a[1] + uy * at], [a[0] + ux * to, a[1] + uy * to]]);
  }
  return out;
}

const BUSH_ITEMS = new Map<string, CustomItem<BushProps>>();

/**
 * the picture the pen makes from the word of the pass `pass` of a list of words at the turn `angle`: the lines of the first `k` letters in the colour `tone`, the arrow of the
 * pen when `arrow` is on, and with `memo` the rings of the places the pen remembers and the dashed lines of its returns (the weight of a line is `weight`). the step of the pen is `shrink` times
 * shorter with each pass; the picture stands on (`x`, `y`) with the step `s0` at the pass 0 and is turned by `rot` degrees
 */
export function bushItem(key: string, words: readonly string[], shrink: number, o: { weight: number; tone: () => string; memo?: boolean; arrowPx?: number }): CustomItem<BushProps> {
  const known = BUSH_ITEMS.get(key);
  if (known) return known;
  const arrowPx = o.arrowPx ?? ARROW_PX;
  const item: CustomItem<BushProps> = {
    kind: "custom",
    props: ["x", "y", "s0", "rot", "angle", "pass", "k", "arrow"],
    defaults: { rot: 0, pass: 0, k: ALL, arrow: 0 },
    draw: ({ pen, st }: Ctx, p: Record<BushProps, number>) => {
      const picture = bushPicture(words, shrink, p, arrowPx / st.unit);
      for (const run of picture.runs) sLine(pen, st, run, o.tone(), o.weight);
      if (o.memo) {
        for (const [a, b] of picture.returns) for (const dash of dashesOf(a, b, DASH_PX / st.unit, DASH_GAP_PX / st.unit)) sLine(pen, st, dash, ROLE_TONES.ink(), 1.5);
        for (const [rx, ry] of picture.rings) sRing(pen, st, rx, ry, RING_PX / st.unit, ROLE_TONES.two(), 2);
      }
      if (picture.arrow) drawArrow(pen, st, picture.arrow[0], picture.arrow[1], ROLE_TONES.two(), 2);
    },
    marks: ({ st }: Ctx, p: Record<BushProps, number>) => {
      const picture = bushPicture(words, shrink, p, arrowPx / st.unit);
      const marks: Mark[] = picture.runs.map((run) => lineMark(run, st, o.weight));
      if (o.memo) {
        for (const [a, b] of picture.returns) marks.push(lineMark([a, b], st, 1.5));
        for (const ring of picture.rings) marks.push({ pts: [ring], r: RING_PX / st.unit + half(st, 2) });
      }
      if (picture.arrow) marks.push({ pts: picture.arrow, r: half(st, 2) });
      return marks;
    },
  };
  BUSH_ITEMS.set(key, item);
  return item;
}

// --- a word drawn into a box: the plants that are shaken and the curves ---

export type TurtleProps = "x0" | "y0" | "x1" | "y1" | "jitter" | "seed";

/** the lines a word makes with the turn `angle` shaken by `jitter` (a share of the turn) from `seed`, turned by `rot` degrees, fitted to a box and centred in it, or standing on its bottom */
export function turtlePicture(text: string, angle: number, rot: number, p: Record<TurtleProps, number>, base: boolean): Point[][] {
  const segs = turtle(text, angle, p.jitter, rngOf(p.seed));
  if (!segs.length) return [];
  const [cr, sr] = [Math.cos(rad(rot)), Math.sin(rad(rot))];
  const turn = (x: number, y: number): Point => [x * cr - y * sr, x * sr + y * cr];
  const pts = segs.flatMap((g) => [turn(g.x0, g.y0), turn(g.x1, g.y1)]);
  const [xs, ys] = [pts.map((q) => q[0]), pts.map((q) => q[1])];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const [w, h] = [Math.max(x1 - x0, EPS), Math.max(y1 - y0, EPS)];
  const scale = Math.min(Math.abs(p.x1 - p.x0) / w, Math.abs(p.y1 - p.y0) / h);
  const ox = (p.x0 + p.x1) / 2 - ((x0 + x1) / 2) * scale;
  const oy = base ? Math.min(p.y0, p.y1) - y0 * scale : (p.y0 + p.y1) / 2 - ((y0 + y1) / 2) * scale;
  const at = (q: Point): Point => [ox + q[0] * scale, oy + q[1] * scale];
  const runs: Point[][] = [];
  let end: Point | null = null;
  for (const g of segs) {
    const [a, b] = [at(turn(g.x0, g.y0)), at(turn(g.x1, g.y1))];
    if (end && Math.hypot(g.x0 - end[0], g.y0 - end[1]) < EPS) runs[runs.length - 1].push(b);
    else runs.push([a, b]);
    end = [g.x1, g.y1];
  }
  return runs;
}

/** a random source for a seed, the one of `src/systems/lsystem.ts` */
const rngOf = (seed: number): (() => number) => rngFrom(Math.round(seed));

const TURTLE_ITEMS = new Map<string, CustomItem<TurtleProps>>();

/** a word drawn into a box with its turn shaken: the plants of the step of chance and the curves of the choice; `base` stands the picture on the bottom of its box */
export function turtleItem(key: string, text: string, angle: number, o: { weight: number; tone: () => string; rot?: number; base?: boolean }): CustomItem<TurtleProps> {
  const known = TURTLE_ITEMS.get(key);
  if (known) return known;
  const cache: { key: string; runs: Point[][] } = { key: "", runs: [] };
  const runsOf = (p: Record<TurtleProps, number>): Point[][] => {
    const now = `${p.x0}|${p.y0}|${p.x1}|${p.y1}|${p.jitter}|${Math.round(p.seed)}`;
    if (cache.key !== now) {
      cache.key = now;
      cache.runs = turtlePicture(text, angle, o.rot ?? 0, p, o.base === true);
    }
    return cache.runs;
  };
  const item: CustomItem<TurtleProps> = {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "jitter", "seed"],
    defaults: { jitter: 0, seed: 1 },
    draw: ({ pen, st }: Ctx, p: Record<TurtleProps, number>) => {
      for (const run of runsOf(p)) sLine(pen, st, run, o.tone(), o.weight);
    },
    marks: ({ st }: Ctx, p: Record<TurtleProps, number>) => runsOf(p).map((run) => lineMark(run, st, o.weight)),
  };
  TURTLE_ITEMS.set(key, item);
  return item;
}

/** the turn that stands a closed curve of a word upright: the one of four turns that makes its picture as wide over as tall as `aspect` says and keeps its weight low (the base of a triangle at the bottom) */
export function uprightRot(text: string, angle: number, aspect: number): number {
  const scored = [-90, 90, 0, 180].map((rot) => {
    const segs = turtle(text, angle, 0, NO_JITTER);
    const [cr, sr] = [Math.cos(rad(rot)), Math.sin(rad(rot))];
    const ys = segs.map((g) => ((g.y0 + g.y1) / 2) * cr + ((g.x0 + g.x1) / 2) * sr);
    const b = boundsOf(text, angle, rot);
    const mid = (b.y0 + b.y1) / 2;
    return { rot, wrong: Math.abs((b.x1 - b.x0) / (b.y1 - b.y0) - aspect), low: ys.reduce((a, y) => a + (y < mid ? 1 : -1), 0) };
  });
  scored.sort((a, b) => a.wrong - b.wrong || b.low - a.low);
  return scored[0].rot;
}

// --- the layers: the plant of six passes and the triangle of the game of chance ---

/** the bytes of a colour as the canvas reads it, so any colour the theme gives is turned into the bytes of a layer */
function bytesOf(colour: string): [number, number, number] {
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

// the layers of the stage declare no frame, and a picture that declares none is not seen by the checks of the field: a layer of this page is the same layer with the line round its box declared
const WRAPPED = new WeakMap<object, Raster<unknown>["item"]>();

/** a layer for a heavy picture over a box, its data worked out a step ahead (`sheet.need`), with the line round the box as its frame; the item is the same on every step that names it */
export function heavyLayer<T>(s: Sheet, name: string, raster: Raster<T>, box: Box): string {
  s.need(raster.data);
  let item = WRAPPED.get(raster);
  if (!item) {
    item = {
      ...raster.item,
      marks: ({ st }: Ctx, p: Record<"x0" | "y0" | "x1" | "y1", number>): Mark[] => [{ pts: [[p.x0, p.y0], [p.x1, p.y0], [p.x1, p.y1], [p.x0, p.y1], [p.x0, p.y0]], r: 0.5 / st.unit }],
    };
    WRAPPED.set(raster, item);
  }
  return s.use(`lsys_layer_${name}`, item, { x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1 });
}

const PLANT_COLS = 360;
const PLANT_BOUNDS = boundsOf(PLANT_WORD, PLANT.angle);
export const PLANT_ASPECT = (PLANT_BOUNDS.y1 - PLANT_BOUNDS.y0) / (PLANT_BOUNDS.x1 - PLANT_BOUNDS.x0);
const PLANT_ROWS = Math.round(PLANT_COLS * PLANT_ASPECT);

/** the cells of the plant of six passes the pen's lines pass through, counted once, a step ahead of the reader */
export const plantCells = lazyOf(() => {
  const b = PLANT_BOUNDS;
  const k = Math.min((PLANT_COLS - 1) / (b.x1 - b.x0), (PLANT_ROWS - 1) / (b.y1 - b.y0));
  const cells = new Uint8Array(PLANT_COLS * PLANT_ROWS);
  const cellOf = (x: number, y: number): [number, number] => [Math.round((x - b.x0) * k), PLANT_ROWS - 1 - Math.round((y - b.y0) * k)];
  for (const g of turtle(PLANT_WORD, PLANT.angle, 0, NO_JITTER)) {
    const steps = Math.max(1, Math.ceil(Math.hypot(g.x1 - g.x0, g.y1 - g.y0) * k * 2));
    for (let i = 0; i <= steps; i += 1) {
      const [c, r] = cellOf(g.x0 + ((g.x1 - g.x0) * i) / steps, g.y0 + ((g.y1 - g.y0) * i) / steps);
      if (c >= 0 && c < PLANT_COLS && r >= 0 && r < PLANT_ROWS) cells[r * PLANT_COLS + c] = 1;
    }
  }
  return cells;
});

export const PLANT_LAYER = rasterOf<Uint8Array>({
  cols: PLANT_COLS,
  rows: PLANT_ROWS,
  compute: () => plantCells(),
  colour: (cells, out) => {
    const [r, g, b] = bytesOf(ROLE_TONES.one());
    cells.forEach((on, i) => {
      if (on) out.set([r, g, b, 255], i * 4);
    });
  },
  stamp: () => ROLE_TONES.one(),
});

/** the game of chance of the Sierpinski triangle: how many throws, from which seed and which start, as the preset of the experiment of the third chapter plays it */
export const GAME_THROWS = 60000;
const GAME_SEED = 5;
const GAME_COLS = 240;
export const TRIANGLE_HEIGHT = Math.sqrt(3) / 2;
const GAME_ROWS = Math.round(GAME_COLS * TRIANGLE_HEIGHT);

/** the cells that a point of the game falls in, counted once */
export const gameCells = lazyOf(() => {
  const played = playGame(SIERPINSKI, { throws: GAME_THROWS, seed: GAME_SEED, startx: 0.3, starty: 0.2 });
  const cells = new Uint8Array(GAME_COLS * GAME_ROWS);
  for (let i = FIRST_DROPPED; i < played.xs.length; i += 1) {
    const [c, r] = [Math.floor(played.xs[i] * (GAME_COLS - 1) + 0.5), GAME_ROWS - 1 - Math.floor((played.ys[i] / TRIANGLE_HEIGHT) * (GAME_ROWS - 1) + 0.5)];
    if (c >= 0 && c < GAME_COLS && r >= 0 && r < GAME_ROWS) cells[r * GAME_COLS + c] = 1;
  }
  return cells;
});

export const GAME_LAYER = rasterOf<Uint8Array>({
  cols: GAME_COLS,
  rows: GAME_ROWS,
  compute: () => gameCells(),
  colour: (cells, out) => {
    const [r, g, b] = bytesOf(ROLE_TONES.one());
    cells.forEach((on, i) => {
      if (on) out.set([r, g, b, 255], i * 4);
    });
  },
  stamp: () => ROLE_TONES.one(),
});
