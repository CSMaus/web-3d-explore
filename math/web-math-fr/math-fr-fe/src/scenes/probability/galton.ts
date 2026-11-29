import type { Pen } from "@/components/Plot";
import { FAINT, INK, MUTED, ONE, SKY } from "@/lib/draw";
import { L } from "@/lib/lang";
import { num } from "@/lib/storyline";
import { lerp, ramp, sBox, sDot, sFrame, sLine, sText, stageOf, withAlpha } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import type { Act, Fade, Set, Top } from "@/storylines/probability/galton";
import { choose, dropBall, rngFrom } from "@/systems/probability";

type Point = [number, number];
type Board = { rows: number; dx: number; dy: number };
type Paced = Fade;
type Pile = { counts: number[]; first: number[] };
type Stream = { bins: Uint8Array; paths: Uint8Array };
type Flow = { lo: number; size: number; q: number; landed: number; scale: number };
type Bell = { cx: number; base: number; sx: number; h: number; span: number };

export type Values = { drops: number; rows: number };
export type Data = { values: Values; free: Pile };

const FULL = 12;
const CELLS = FULL + 1;
export const BALLS = 2000;
export const MOST = 9;
const TOTAL = BALLS * (1 + MOST);
const SEED = 9;
const EVEN = 0.5;
const ALL = 2 ** FULL;

export const DEFAULTS: Values = { drops: 0, rows: FULL };
export const RANGE = { min: 2, max: 40 };

// an eased fade lands when it is this close to its aim (lib/storyline approach)
const LAND = 0.002;

const MID_X = 50;
const TOP_Y = 68;
const START_UP = 4;
const SPAN_X = 78;
const DX_MOST = 6;
const DY_SPAN = 30;
const DY_MOST = 3;
const BIN_Y0 = 5;
const BIN_Y1 = 32;
const PILE_H = 21;
const BAR_FILL = 0.8;
const PEG_R = 0.6;
const PEG_SHARE = 0.12;
const LEAST_DOT = 1;
const BALL_R = 1.1;
const FLY_R = 0.45;

const THIN = 1;
const TRACE_WEIGHT = 2;
const BELL_WEIGHT = 2;
const FAN_ALPHA = 0.12;
const DIM = 0.25;
const PEG_DIM = 0.2;
const EDGE_KEEP = 0.45;

const NUM_SIZE = 2.2;
const NUM_UP = 1.8;
// the width of a number of three digits, in font sizes, and the smallest font in pixels (scenes/kit sText)
const NUM_CHARS = 1.9;
const MIN_FONT = 9;
const LABEL_SIZE = 2.3;
const LABEL_DOWN = 3.2;
const BELL_POINTS = 80;
const SMALL: Bell[] = [
  { cx: 22, base: 46, sx: 2.6, h: 12, span: 9 },
  { cx: 50, base: 46, sx: 3.4, h: 12, span: 11 },
  { cx: 78, base: 46, sx: 3, h: 12, span: 10 },
];

const FALL_FROM = 0.1;
const FALL_TIME = 1.5;
const FALL_SHARE = 0.3;
const FLY_MOST = 160;
const DROP_TIME = 1.4;
const REBUILD = 0.45;

const TRACE_END = 0.3;
const BALL_FROM = 0.1;
const DIM_END = 0.3;
const EDGE_FROM = 0.15;
const EDGE_END = 0.9;
const KEEP_END = 0.2;
const FAN_FROM = 0.15;
const FAN_END = 0.9;
const NUM_FROM = 0.1;
const NUM_EACH = 0.035;
const NUM_LEN = 0.06;
const BAR_FROM = 0.55;
const BAR_END = 0.92;
const MATCH_END = 0.5;
const LINE_FROM = 0.2;
const LINE_END = 0.7;
const UNDIM_END = 0.4;
const FILL_END = 0.4;
const NUMS_END = 0.3;
const CURVE_FROM = 0.25;
const CURVE_END = 0.85;
const SPLIT_END = 0.6;
const LABEL_FROM = 0.55;
const LABEL_END = 0.8;
const GATHER_END = 0.4;
const PILE_FROM = 0.1;
const PILE_END = 0.5;
const END_FROM = 0.35;
const END_END = 0.95;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerpP = (a: Point, b: Point, t: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

/** an eased fade read back as the share of its time passed, so steps inside one entry keep an even pace */
const paced = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : Math.min(1, Math.log(1 - v) / Math.log(LAND)));

const FULL_P: Paced = { many: 1, edge: 1, middle: 1, paths: 1, match: 1, rows: 1, where: 1, end: 1 };

function pacedOf(fade?: Fade): Paced {
  if (!fade) return FULL_P;
  return {
    many: paced(fade.many),
    edge: paced(fade.edge),
    middle: paced(fade.middle),
    paths: paced(fade.paths),
    match: paced(fade.match),
    rows: paced(fade.rows),
    where: paced(fade.where),
    end: paced(fade.end),
  };
}

/** balls one after another from one seed: the cell of each and its path, rows + 1 numbers a ball */
function streamOf(rows: number, n: number): Stream {
  const rng = rngFrom(SEED);
  const bins = new Uint8Array(n);
  const paths = new Uint8Array(n * (rows + 1));
  for (let i = 0; i < n; i += 1) {
    const ball = dropBall(rows, EVEN, rng);
    bins[i] = ball.bin;
    paths.set(ball.path, i * (rows + 1));
  }
  return { bins, paths };
}

function countsOf(bins: Uint8Array, n: number, cells: number): number[] {
  const out = new Array<number>(cells).fill(0);
  for (let i = 0; i < n; i += 1) out[bins[i]] += 1;
  return out;
}

/** every path with 6 lefts and 6 rights, from the leftmost to the rightmost */
function fanOf(): number[][] {
  const out: number[][] = [];
  for (let code = 0; code < ALL; code += 1) {
    const path = [0];
    for (let r = 0; r < FULL; r += 1) path.push(path[r] + ((code >> r) & 1));
    if (path[FULL] === FULL / 2) out.push(path);
  }
  const area = (p: number[]) => p.reduce((s, v) => s + v, 0);
  return out.sort((a, b) => area(a) - area(b));
}

const STREAM = streamOf(FULL, TOTAL);
const MAXES = Array.from({ length: MOST + 1 }, (_, b) => Math.max(...countsOf(STREAM.bins, BALLS * (b + 1), CELLS)));
const FAN = fanOf();
const EDGE = new Array<number>(CELLS).fill(0);
const WAYS = Array.from({ length: CELLS }, (_, k) => choose(FULL, k));
const pathOf = (i: number) => Array.from(STREAM.paths.subarray(i * CELLS, (i + 1) * CELLS));

/** the pile of all the balls dropped so far on a board of this many rows, and the path of its first ball */
function pileOf(rows: number, n: number): Pile {
  if (rows === FULL) return { counts: countsOf(STREAM.bins, n, CELLS), first: pathOf(0) };
  const s = streamOf(rows, n);
  return { counts: countsOf(s.bins, n, rows + 1), first: Array.from(s.paths.subarray(0, rows + 1)) };
}

const totalOf = (values: Values) => BALLS * (1 + values.drops);

export function build(values: Values): Data {
  return { values, free: pileOf(values.rows, totalOf(values)) };
}

/** one press of the button: 2000 more balls */
export function dropMore(values: Values): Values {
  return { ...values, drops: Math.min(MOST, values.drops + 1) };
}

export function canDrop(values: Values): boolean {
  return values.drops < MOST;
}

/** the slider sets the rows on its own step, and the later steps keep the reader's number */
export function applyAct(set: Set, values: Values, act: Act | null): Set {
  return act === "rows" || set.own === 1 ? { ...set, rows: values.rows } : set;
}

/** the balls dropped and the rows chosen stay from step to step */
export function onStep(values: Values): Values {
  return values;
}

// the presses of the button as last seen, and the clock time of the last press
const dropped = { count: 0, from: 0, at: 0 };

function pressOf(values: Values, t?: number, playing?: boolean) {
  if (t === undefined || playing === false) {
    Object.assign(dropped, { count: values.drops, from: values.drops });
    return { from: values.drops, to: values.drops, age: Infinity };
  }
  if (values.drops !== dropped.count || t < dropped.at) {
    dropped.from = t < dropped.at ? values.drops : dropped.count;
    dropped.count = values.drops;
    dropped.at = t;
  }
  return { from: dropped.from, to: dropped.count, age: t - dropped.at };
}

// the rows of the board as last seen, and the clock time of the last change
const built = { rows: FULL, from: FULL, at: 0 };

function boardOf(rows: number): Board {
  return { rows, dx: Math.min(DX_MOST, SPAN_X / (rows + 1)), dy: Math.min(DY_MOST, DY_SPAN / rows) };
}

/** the board, rebuilt over a short time when its number of rows changes: pegs and cells spread or close in */
function boardAt(rows: number, t?: number, playing?: boolean): Board {
  if (t === undefined || playing === false) {
    Object.assign(built, { rows, from: rows });
    return boardOf(rows);
  }
  if (rows !== built.rows || t < built.at) {
    built.from = t < built.at ? rows : built.rows;
    built.rows = rows;
    built.at = t;
  }
  const f = ramp(t - built.at, 0, REBUILD);
  if (f >= 1 || built.from === rows) return boardOf(rows);
  const a = boardOf(built.from);
  const b = boardOf(rows);
  return { rows, dx: lerp(a.dx, b.dx, f), dy: lerp(a.dy, b.dy, f) };
}

/** how far the single ball of the first step has fallen, timed by the clock from the start of the story */
function fallOf(t?: number, playing?: boolean): number {
  if (t === undefined || (playing === false && t === 0)) return 1;
  return ramp(t, FALL_FROM, FALL_FROM + FALL_TIME);
}

/** balls landed out of a stream of `size` at progress q: each starts a little after the one before and falls for a share of the time */
function landedIn(q: number, size: number): number {
  if (q < FALL_SHARE) return 0;
  return Math.min(size, Math.floor(((q - FALL_SHARE) / (1 - FALL_SHARE)) * size) + 1);
}

/** the stream in view: on entering the step all the balls so far, after a press the 2000 new ones */
function flowOf(p: Paced, values: Values, t?: number, playing?: boolean): Flow {
  const total = totalOf(values);
  if (p.many < 1) {
    const landed = Math.max(1, landedIn(p.many, total));
    return { lo: 0, size: total, q: p.many, landed, scale: MAXES[values.drops] };
  }
  const press = pressOf(values, t, playing);
  const hi = BALLS * (1 + press.to);
  if (press.from === press.to || press.age >= DROP_TIME) return { lo: hi, size: 0, q: 1, landed: hi, scale: MAXES[press.to] };
  const lo = BALLS * (1 + press.from);
  const q = ramp(press.age, 0, DROP_TIME);
  return { lo, size: hi - lo, q, landed: lo + landedIn(q, hi - lo), scale: lerp(MAXES[press.from], MAXES[press.to], q) };
}

const pegAt = (b: Board, r: number, k: number): Point => [MID_X + (k - r / 2) * b.dx, TOP_Y - r * b.dy];
const binX = (b: Board, k: number) => MID_X + (k - b.rows / 2) * b.dx;

/** a ball's way: from above the top peg through one peg a row, then down into its cell to the height `land` */
function wayOf(b: Board, path: ArrayLike<number>, land: number): Point[] {
  const pts: Point[] = [[MID_X, TOP_Y + START_UP]];
  for (let r = 0; r < b.rows; r += 1) pts.push(pegAt(b, r, path[r]));
  const x = binX(b, path[b.rows]);
  pts.push([x, TOP_Y - b.rows * b.dy], [x, land]);
  return pts;
}

/** the first share f of a way, its points walked at an even pace */
function partOf(way: Point[], f: number): Point[] {
  const at = clamp(f, 0, 1) * (way.length - 1);
  const i = Math.floor(at);
  const pts = way.slice(0, i + 1);
  if (i < way.length - 1) pts.push(lerpP(way[i], way[i + 1], at - i));
  return pts;
}

const tipOf = (pts: Point[]) => pts[pts.length - 1];
const numberAt = (k: number) => NUM_FROM + NUM_EACH * k;
const numberOf = (k: number, p: Paced) => ramp(p.paths, numberAt(k), numberAt(k) + NUM_LEN);

/** the chance of each cell of a board of n rows: its paths out of 2^n */
function chancesOf(n: number): number[] {
  return Array.from({ length: n + 1 }, (_, k) => choose(n, k) / 2 ** n);
}

export function topLine(top: Top, data: Data, set: Set, fade?: Fade, t?: number, playing?: boolean): string {
  const p = pacedOf(fade);
  switch (top) {
    case "one":
      return L("Rows: {{n}}", { n: FULL });
    case "many": {
      const flow = flowOf(p, data.values, t, playing);
      return L("Balls: {{n}}. Cells: {{c}}", { n: num(flow.landed), c: CELLS });
    }
    case "edge": {
      const grow = ramp(p.edge, EDGE_FROM, EDGE_END);
      if (grow >= 1) return L("Lefts: {{k}}. Paths: {{p}}", { k: FULL, p: 1 });
      const at = grow * (FULL + 2);
      return L("Lefts: {{k}}", { k: clamp(Math.floor(at) - 1, 0, FULL) });
    }
    case "middle": {
      const m = Math.round(ramp(p.middle, FAN_FROM, FAN_END) * FAN.length);
      return L("Lefts: {{a}}. Rights: {{b}}. Paths: {{p}}", { a: FULL / 2, b: FULL / 2, p: num(m) });
    }
    case "paths": {
      const sum = WAYS.reduce((s, w, k) => s + (numberOf(k, p) >= 1 ? w : 0), 0);
      return L("All paths: {{n}}", { n: num(sum) });
    }
    case "rows":
      return L("Rows: {{n}}", { n: set.rows });
  }
}

function drawDot(pen: Pen, st: Stage, at: Point, r: number, colour: string) {
  sDot(pen, st, at[0], at[1], Math.max(LEAST_DOT, r * st.unit), colour);
}

/** the pegs of the board and the walls of its cells */
function drawBoard(pen: Pen, st: Stage, b: Board) {
  const r = Math.min(PEG_R, b.dx * PEG_SHARE);
  for (let row = 0; row < b.rows; row += 1) {
    for (let k = 0; k <= row; k += 1) drawDot(pen, st, pegAt(b, row, k), r, MUTED);
  }
  const left = binX(b, 0) - b.dx / 2;
  for (let k = 0; k <= b.rows + 1; k += 1) sLine(pen, st, [[left + k * b.dx, BIN_Y0], [left + k * b.dx, BIN_Y1]], FAINT, THIN);
  sLine(pen, st, [[left, BIN_Y0], [binX(b, b.rows) + b.dx / 2, BIN_Y0]], FAINT, THIN);
}

/** the pile: one bar a cell, its height the balls in it against `scale` */
function drawPile(pen: Pen, st: Stage, b: Board, counts: number[], scale: number) {
  const w = (b.dx * BAR_FILL) / 2;
  counts.forEach((n, k) => {
    if (n > 0) sBox(pen, st, binX(b, k) - w, BIN_Y0, binX(b, k) + w, BIN_Y0 + (PILE_H * n) / Math.max(1, scale), SKY);
  });
}

/** the balls on their way down: every few balls of the stream drawn where they are */
function drawFlow(pen: Pen, st: Stage, b: Board, flow: Flow) {
  if (flow.size <= 0 || flow.q >= 1) return;
  const from = flow.landed - flow.lo;
  const to = Math.min(flow.size - 1, Math.floor((flow.q / (1 - FALL_SHARE)) * flow.size));
  const stride = Math.max(1, Math.ceil((flow.size * FALL_SHARE) / (1 - FALL_SHARE) / FLY_MOST));
  for (let j = Math.max(from, flow.lo === 0 ? 1 : 0); j <= to; j += 1) {
    if (j % stride !== 0) continue;
    const u = (flow.q - (j / flow.size) * (1 - FALL_SHARE)) / FALL_SHARE;
    if (u < 0 || u >= 1) continue;
    drawDot(pen, st, tipOf(partOf(wayOf(b, pathOf(flow.lo + j), BIN_Y1), u)), FLY_R, SKY);
  }
}

/** a trace of one ball and the ball at its tip */
function drawTrace(pen: Pen, st: Stage, way: Point[], f: number, trace: number, ball: number) {
  const pts = partOf(way, f);
  if (pts.length > 1) withAlpha(pen, trace, () => sLine(pen, st, pts, ONE, TRACE_WEIGHT));
  withAlpha(pen, ball, () => drawDot(pen, st, tipOf(pts), BALL_R, ONE));
}

/** the bars from counting paths, with the numbers of paths over them on a board of 12 rows */
function drawBars(pen: Pen, st: Stage, b: Board, p: Paced, total: number, scale: number, pile: number[]) {
  const chances = chancesOf(b.rows);
  const top = Math.max(...chances);
  const grow = ramp(p.paths, BAR_FROM, BAR_END);
  const toPile = ramp(p.match, 0, MATCH_END) * (1 - ramp(p.rows, 0, FILL_END));
  const line = ramp(p.match, LINE_FROM, LINE_END) * (1 - ramp(p.rows, 0, FILL_END));
  const keep = lerp(1, DIM, ramp(p.where, 0, DIM_END)) * (1 - ramp(p.end, PILE_FROM, PILE_END));
  const w = (b.dx * BAR_FILL) / 2;
  const heights = chances.map((c) => grow * lerp((PILE_H * c) / top, (PILE_H * total * c) / Math.max(1, scale), toPile));
  withAlpha(pen, keep, () => {
    heights.forEach((h, k) => {
      const x = binX(b, k);
      withAlpha(pen, 1 - line, () => sBox(pen, st, x - w, BIN_Y0, x + w, BIN_Y0 + h, ONE));
      withAlpha(pen, line, () => sFrame(pen, st, x - w, BIN_Y0, x + w, BIN_Y0 + h, ONE, TRACE_WEIGHT));
    });
  });
  if (b.rows !== FULL) return;
  const shown = 1 - ramp(p.rows, 0, NUMS_END);
  // once matched, a number stands over the taller of its bar and the pile; on a narrow picture every second number stands under its cell
  const font = Math.max(MIN_FONT, Math.round(NUM_SIZE * st.unit));
  const crowded = NUM_CHARS * font > b.dx * st.unit;
  WAYS.forEach((n, k) => {
    const h = lerp(heights[k], Math.max(heights[k], (PILE_H * pile[k]) / Math.max(1, scale)), toPile);
    const y = crowded && k % 2 === 1 ? BIN_Y0 - NUM_UP : BIN_Y0 + h + NUM_UP;
    withAlpha(pen, numberOf(k, p) * shown, () => sText(pen, st, String(n), binX(b, k), y, INK, "center", NUM_SIZE));
  });
}

/** the bell over a board: the normal curve with the spread of its cells, scaled like the bars */
function bigBell(b: Board): Bell {
  const sigma = Math.sqrt(b.rows) / 2;
  const top = Math.max(...chancesOf(b.rows));
  const peak = 1 / (sigma * Math.sqrt(2 * Math.PI));
  return { cx: MID_X, base: BIN_Y0, sx: sigma * b.dx, h: (PILE_H * peak) / top, span: ((b.rows + 1) / 2) * b.dx };
}

const lerpBell = (a: Bell, c: Bell, t: number): Bell => ({
  cx: lerp(a.cx, c.cx, t),
  base: lerp(a.base, c.base, t),
  sx: lerp(a.sx, c.sx, t),
  h: lerp(a.h, c.h, t),
  span: lerp(a.span, c.span, t),
});

/** a bell drawn from its left end to the share `upTo` of its width */
function drawBell(pen: Pen, st: Stage, bell: Bell, upTo: number) {
  const pts: Point[] = [];
  for (let i = 0; i <= BELL_POINTS; i += 1) {
    const u = i / BELL_POINTS;
    if (u > upTo) break;
    const x = bell.cx - bell.span + 2 * bell.span * u;
    pts.push([x, bell.base + bell.h * Math.exp(-(((x - bell.cx) / bell.sx) ** 2) / 2)]);
  }
  if (pts.length > 1) sLine(pen, st, pts, INK, BELL_WEIGHT);
}

/** the bell drawn over the bars, split into three small bells with their names, and gathered back */
function drawBells(pen: Pen, st: Stage, b: Board, p: Paced) {
  const draw = ramp(p.rows, CURVE_FROM, CURVE_END);
  if (draw <= 0) return;
  const split = ramp(p.where, 0, SPLIT_END) * (1 - ramp(p.end, 0, GATHER_END));
  const big = bigBell(b);
  const names = [L("Dice sums"), L("Errors"), L("Heights")];
  SMALL.forEach((small, i) => {
    if (split <= 0 && i > 0) return;
    const bell = lerpBell(big, small, split);
    drawBell(pen, st, bell, draw);
    withAlpha(pen, ramp(p.where, LABEL_FROM, LABEL_END) * (1 - ramp(p.end, 0, GATHER_END)), () => sText(pen, st, names[i], small.cx, small.base - LABEL_DOWN, MUTED, "center", LABEL_SIZE));
  });
}

export function draw(pen: Pen, data: Data, fade: Fade, set: Set, t: number, playing?: boolean): void {
  const st = stageOf(pen);
  const p = pacedOf(fade);
  const time = Math.max(0, t);
  const rows = Math.max(1, Math.round(set.rows));
  const b = boardAt(rows, time, playing);
  const twelve = b.rows === FULL;
  const flow = flowOf(p, data.values, time, playing);
  const total = totalOf(data.values);

  const pegs = lerp(1, PEG_DIM, ramp(p.where, 0, DIM_END) * (1 - ramp(p.end, 0, GATHER_END)));
  withAlpha(pen, pegs, () => drawBoard(pen, st, b));

  // the pile of real balls: dimmed while the paths are counted, bright again to be matched, merged into the bars when the rows change, back at the end
  let pile = lerp(1, DIM, ramp(p.edge, 0, DIM_END) * (1 - ramp(p.match, 0, UNDIM_END)));
  pile *= 1 - ramp(p.rows, 0, FILL_END);
  pile = lerp(pile, 1, ramp(p.end, PILE_FROM, PILE_END));
  const own = data.free.counts.length === b.rows + 1;
  const landed = countsOf(STREAM.bins, flow.landed, CELLS);
  if (p.many > 0) {
    if (p.rows <= 0 && twelve) withAlpha(pen, pile, () => drawPile(pen, st, b, landed, flow.scale));
    else if (own) withAlpha(pen, pile, () => drawPile(pen, st, b, data.free.counts, Math.max(...data.free.counts)));
  }

  if (twelve && p.middle > 0) {
    const m = Math.round(ramp(p.middle, FAN_FROM, FAN_END) * FAN.length);
    withAlpha(pen, FAN_ALPHA * (1 - numberOf(FULL / 2, p)), () => {
      for (let i = 0; i < m; i += 1) sLine(pen, st, wayOf(b, FAN[i], BIN_Y1), ONE, THIN);
    });
  }
  if (twelve && p.edge > 0) {
    const grow = ramp(p.edge, EDGE_FROM, EDGE_END);
    const keep = lerp(1, EDGE_KEEP, ramp(p.middle, 0, KEEP_END)) * (1 - numberOf(0, p));
    drawTrace(pen, st, wayOf(b, EDGE, BIN_Y1), grow, keep, grow < 1 ? 1 : 0);
  }
  if (p.paths > 0) drawBars(pen, st, b, p, total, MAXES[data.values.drops], landed);
  drawBells(pen, st, b, p);

  if (twelve && p.rows <= 0) drawFlow(pen, st, b, flow);
  if (twelve && p.rows <= 0) {
    const fall = fallOf(time, playing);
    const way = wayOf(b, pathOf(0), BIN_Y0 + BALL_R);
    drawTrace(pen, st, way, fall, 1 - ramp(p.many, 0, TRACE_END), 1 - ramp(p.many, BALL_FROM, TRACE_END));
  }
  if (p.end > 0 && own) {
    const first = data.free.first;
    const most = Math.max(1, ...data.free.counts);
    const land = BIN_Y0 + (PILE_H * data.free.counts[first[b.rows]]) / most + BALL_R;
    drawTrace(pen, st, wayOf(b, first, land), ramp(p.end, END_FROM, END_END), 1, ramp(p.end, END_FROM, END_FROM + NUM_LEN));
  }
}
