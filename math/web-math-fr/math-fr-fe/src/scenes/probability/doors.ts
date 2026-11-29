import type { Pen } from "@/components/Plot";
import { FAINT, INK, MUTED, ONE, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { lerp, ramp, sBox, sDot, sFrame, sLine, sRing, sText, stageOf, withAlpha } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import type { Fade, Set, Top } from "@/storylines/probability/doors";
import { doorsGame, pick, rngFrom } from "@/systems/probability";

type Point = [number, number];
type Rect = { x0: number; y0: number; x1: number; y1: number };
type Game = ReturnType<typeof doorsGame>;
type Mode = "swap" | "stay";
type Paced = Fade;
type Intro = { rise: number[]; mark: number; open: number };
type Look = { r: Rect; open: number; prize: number; alpha: number; sky: number };
type Mark = { r: Rect; alpha: number; res: number; win: boolean };
type Case = { prize: number; open: number; left: number; win: boolean };
type Tally = { swapN: number; swapW: number; stayN: number; stayW: number; game: Game | null; mode: Mode };
type Grid = { x0: number; top: number; cell: number; tall: number; door: number; high: number };
type Label = { at: Point; text: string; alpha: number; size: number };

export type Values = { mode: Mode; swap: number; stay: number };
export type Data = {
  values: Values;
  swapGames: Game[];
  stayGames: Game[];
  swapWins: number[];
  stayWins: number[];
  order: number[];
  blindSwap: number[];
  blindStay: number[];
};

const FEW = 3;
const MANY = 100;
const OPENED = MANY - 2;
export const ROUND = 100;
const MOST = 20 * ROUND;
const POOL = ROUND + MOST;
const FIRST = 0;
const HOST = 1;
const PICKED = 17;
const CLOSED = 63;
const KEPT = 40;
const SWAP_SEED = 3;
const STAY_SEED = 7;
const RANDOM_SEED = 99;
const BLIND_SEED = 6;
export const BLIND_ROUNDS = 300;
const SIDE = 10;

const DOORS = Array.from({ length: FEW }, (_, d) => d);
const STAY_SHARE = `1/${FEW}`;
const SWAP_SHARE = `${FEW - 1}/${FEW}`;
const LOOKS_SHARE = `1/${FEW - 1}`;

export const DEFAULTS: Values = { mode: "swap", swap: 0, stay: 0 };

// an eased fade lands when it is this close to its aim (lib/storyline approach)
const LAND = 0.002;

const THIN = 1;
const BRACKET_WEIGHT = 1.4;
const MARK_WEIGHT = 2;
const SMALL_WEIGHT = 1.2;
const SMALL_DOOR = 6;
const SHUT_ALPHA = 0.55;
const OPEN_ALPHA = 0.12;
const SWING = 0.82;
const PRIZE_R = 0.2;
const PRIZE_Y = 0.3;
const LEAST_DOT = 1.5;
const MARK_PAD = 0.1;
const DROP = 6;
const TICK = 1.6;
const STRIKE = 3.2;
const BIG_SIZE = 3.4;
const ROW_SIZE = 2.8;
const CHART_SIZE = 2.4;
const NAME_SIZE = 2.4;
const FLASH_R = 3;

const ROW_X = [26, 50, 74];
const ROW_W = 16;
const APART_X = [18, 58, 80];
const APART_W = 14;
const DOOR_Y0 = 14;
const DOOR_Y1 = 48;
const ROWS_X = [30, 56, 70];
const ROWS_W = 7;
const ROWS_H = 14;
const ROW_Y = [58, 37, 16];
const PLAY_X = [12, 26, 40];
const PLAY_W = 10;
const PLAY_Y0 = 24;
const PLAY_Y1 = 50;

const LOOKS_AT: Point = [50, 58];
const STAY_AT: Point = [26, 56];
const SWAP_AT: Point = [74, 56];
const PICK_AT: Point = [18, 56];
const OTHER_AT: Point = [69, 57];
const KEPT_AT: Point = [80, 57];
const ROW_LABEL_X = 12;
const SIDE_AT: Point = [90, 26.5];
const BRACKET_Y = 52;
const BRACKET_X = 69;
const BRACKET_HALF = 18;
const KEPT_X0 = 73;
const SIDE_X = 84;
const SIDE_TOP = 44;
const SIDE_LOW = 9;

const CHART = { x0: 56, y0: 14, x1: 94, y1: 58 };
const CHART_LABEL = 3.5;
const SWAP_X = 64;
const STAY_X = 86;
const COLUMN_W = 8;
const NAME_Y = 10;
const DASH = [4, 4];
const CHART_MID: Point = [75, 36];
const CORNER_AT: Point = [90, 68];
const CORNER_SCALE = 0.28;

const HUNDRED: Grid = { x0: 25, top: 62, cell: 5, tall: 5.6, door: 3.8, high: 4.6 };
const KNOWS: Grid = { x0: 9, top: 70, cell: 3.2, tall: 3.4, door: 2.5, high: 2.8 };
const RANDOM: Grid = { x0: 59, top: 70, cell: 3.2, tall: 3.4, door: 2.5, high: 2.8 };
const GRID_NAME_Y = 32;
const SIDE_SHIFT = 50;
const END_X = [13, 37];
const END_W = 7;
const END_BASE = 7;
const END_TALL = 20;
const END_LABEL = 2.2;
const END_NAME_Y = 3.5;
const EASE_IN = 0.25;

const RISE_EACH = 0.12;
const RISE_LEN = 0.35;
const INTRO_MARK = [0.6, 0.9];
const INTRO_OPEN = [1, 1.5];
const APPEAR_END = 0.25;
const STRIKE_FROM = 0.3;
const STRIKE_END = 0.45;
const SPLIT_FROM = 0.5;
const SPLIT_END = 0.9;
const CLOSE_END = 0.3;
const MOVE_END = 0.4;
const BRACKET_FROM = 0.4;
const BRACKET_END = 0.8;
const ROWS_END = 0.35;
const COPY_IN = 0.15;
const PRIZE_FROM = 0.35;
const PRIZE_EACH = 0.08;
const PRIZE_LEN = 0.08;
const HOST_FROM = 0.62;
const HOST_EACH = 0.12;
const HOST_LEN = 0.1;
const SLIDE_FROM = 0;
const SLIDE_EACH = 0.05;
const SLIDE_LEN = 0.3;
const SHOW_FROM = 0.42;
const SHOW_EACH = 0.18;
const SHOW_LEN = 0.14;
const GATHER_END = 0.3;
const MERGE_FROM = 0.2;
const AXES_FROM = 0.1;
const AXES_END = 0.35;
const THIRD_FROM = 0.25;
const THIRD_END = 0.4;
const ROUNDS_FROM = 0.35;
const PLAY_TIME = 1.2;
const CORNER_END = 0.3;
const SHUT_END = 0.12;
const SPAWN_FROM = 0.12;
const SPAWN_SPAN = 0.25;
const SPAWN_LEN = 0.1;
const SPAWN_SEEN = 0.4;
const PICK_FROM = 0.45;
const PICK_END = 0.55;
const WAVE_FROM = 0.55;
const WAVE_SPAN = 0.36;
const WAVE_LEN = 0.05;
const SKY_FROM = 0.93;
const FOLD_END = 0.4;
const FOLD_FROM = 0.15;
const TRAVEL_FROM = 0.35;
const TRAVEL_END = 0.6;
const GROW_FROM = 0.55;
const GROW_END = 0.7;
const SHRINK_FROM = 0.72;
const SHRINK_END = 0.95;
const LEAVE_END = 0.25;
const SPREAD_FROM = 0.1;
const SPREAD_END = 0.45;
const SPREAD_SEEN = 0.2;
const COPY_FROM = 0.4;
const COPY_END = 0.65;
const COPY_SEEN = 0.1;
const NAMES_FROM = 0.45;
const NAMES_END = 0.65;
const RANDOM_FROM = 0.65;
const RANDOM_SPAN = 0.26;
const RANDOM_LEN = 0.05;
const FLASH_LEN = 0.08;

const lerpP = (a: Point, b: Point, t: number): Point => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const lerpR = (a: Rect, b: Rect, t: number): Rect => ({ x0: lerp(a.x0, b.x0, t), y0: lerp(a.y0, b.y0, t), x1: lerp(a.x1, b.x1, t), y1: lerp(a.y1, b.y1, t) });
const box = (cx: number, w: number, y0: number, y1: number): Rect => ({ x0: cx - w / 2, y0, x1: cx + w / 2, y1 });
const rowRect = (d: number) => box(ROW_X[d], ROW_W, DOOR_Y0, DOOR_Y1);
const apartRect = (d: number) => box(APART_X[d], APART_W, DOOR_Y0, DOOR_Y1);
const rowsRect = (k: number, d: number) => box(ROWS_X[d], ROWS_W, ROW_Y[k] - ROWS_H / 2, ROW_Y[k] + ROWS_H / 2);
const playRect = (d: number) => box(PLAY_X[d], PLAY_W, PLAY_Y0, PLAY_Y1);
const chartY = (v: number) => CHART.y0 + (CHART.y1 - CHART.y0) * v;
const centre = (r: Rect): Point => [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2];
const STAY_LINE: Point = [CHART.x0 - CHART_LABEL, chartY(1 / FEW)];
const SWAP_LINE: Point = [CHART.x0 - CHART_LABEL, chartY((FEW - 1) / FEW)];

function gridRect(i: number, g: Grid): Rect {
  const x0 = g.x0 + (i % SIDE) * g.cell + (g.cell - g.door) / 2;
  const y1 = g.top - Math.floor(i / SIDE) * g.tall - (g.tall - g.high) / 2;
  return { x0, y0: y1 - g.high, x1: x0 + g.door, y1 };
}

/** the host's door when the prize is behind this door: with the prize behind the pick he opens his usual one, otherwise the one without it */
function caseOf(prize: number): Case {
  const others = DOORS.filter((d) => d !== FIRST);
  const open = prize === FIRST ? HOST : others.filter((d) => d !== prize)[0];
  const left = others.filter((d) => d !== open)[0];
  return { prize, open, left, win: left === prize };
}

export const CASES: Case[] = DOORS.map(caseOf);

/** the doors other than the pick and the one left closed, in the order of the host's wave */
const WAVE = Array.from({ length: MANY }, (_, i) => i).filter((i) => i !== PICKED && i !== CLOSED);
const WAVE_RANK = Array.from({ length: MANY }, (_, i) => WAVE.indexOf(i));

/** an eased fade read back as the share of its time passed, so steps inside one entry keep an even pace */
const paced = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : Math.min(1, Math.log(1 - v) / Math.log(LAND)));

const FULL: Paced = { even: 1, first: 1, forced: 1, cases: 1, play: 1, hundred: 1, rule: 1, end: 1 };

function pacedOf(fade?: Fade): Paced {
  if (!fade) return FULL;
  return {
    even: paced(fade.even),
    first: paced(fade.first),
    forced: paced(fade.forced),
    cases: paced(fade.cases),
    play: paced(fade.play),
    hundred: paced(fade.hundred),
    rule: paced(fade.rule),
    end: paced(fade.end),
  };
}

/** the opening, timed by the clock from the start of the story: the doors rise, the pick lands, the host opens his door */
function introAt(t?: number, playing?: boolean): Intro {
  if (t === undefined || (playing === false && t === 0)) return { rise: DOORS.map(() => 1), mark: 1, open: 1 };
  return {
    rise: DOORS.map((d) => ramp(t, RISE_EACH * d, RISE_EACH * d + RISE_LEN)),
    mark: ramp(t, INTRO_MARK[0], INTRO_MARK[1]),
    open: ramp(t, INTRO_OPEN[0], INTRO_OPEN[1]),
  };
}

export function build(values: Values): Data {
  const a = rngFrom(SWAP_SEED);
  const b = rngFrom(STAY_SEED);
  const swapGames = Array.from({ length: POOL }, () => doorsGame(FEW, a));
  const stayGames = Array.from({ length: POOL }, () => doorsGame(FEW, b));
  const swapWins = [0];
  const stayWins = [0];
  for (let i = 0; i < POOL; i += 1) {
    swapWins.push(swapWins[i] + (swapGames[i].switchWins ? 1 : 0));
    stayWins.push(stayWins[i] + (stayGames[i].stayWins ? 1 : 0));
  }
  // the host of the last picture opens doors at random: every door but the pick, shuffled
  const order = Array.from({ length: MANY }, (_, i) => i).filter((i) => i !== PICKED);
  const rng = rngFrom(RANDOM_SEED);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = pick(rng, i + 1);
    const t = order[i];
    order[i] = order[j];
    order[j] = t;
  }
  const blind = blindRounds();
  return { values, swapGames, stayGames, swapWins, stayWins, order, blindSwap: blind.swap, blindStay: blind.stay };
}

/**
 * rounds of three doors with a host who opens one of the other two at random. a round where he
 * shows the prize is left out; over the rest, the running wins of swapping and of staying
 */
function blindRounds() {
  const rng = rngFrom(BLIND_SEED);
  const swap = [0];
  const stay = [0];
  for (let i = 0; i < BLIND_ROUNDS; i += 1) {
    const car = pick(rng, FEW);
    const first = pick(rng, FEW);
    const others = DOORS.filter((d) => d !== first);
    const open = others[pick(rng, others.length)];
    if (open === car) continue;
    const left = others.filter((d) => d !== open)[0];
    swap.push(swap[swap.length - 1] + (left === car ? 1 : 0));
    stay.push(stay[stay.length - 1] + (first === car ? 1 : 0));
  }
  return { swap, stay };
}

/** one press of the button: a hundred more rounds played the chosen way */
export function playMore(values: Values): Values {
  return values.mode === "swap" ? { ...values, swap: Math.min(MOST, values.swap + ROUND) } : { ...values, stay: Math.min(MOST, values.stay + ROUND) };
}

export function canPlay(values: Values): boolean {
  return (values.mode === "swap" ? values.swap : values.stay) < MOST;
}

/** the steps switch nothing by the reader's action: the rounds are read from the values */
export function applyAct(set: Set): Set {
  return set;
}

/** the rounds already played stay from step to step */
export function onStep(values: Values): Values {
  return values;
}

// the rounds of the button as last seen, and the clock time of the last press
const played = { swap: 0, stay: 0, fromSwap: 0, fromStay: 0, at: 0, mode: "swap" as Mode };

/** the rounds added by the button so far, counted up over a moment after each press */
function extraOf(values: Values, t?: number, playing?: boolean) {
  if (t === undefined || playing === false) {
    Object.assign(played, { swap: values.swap, stay: values.stay, fromSwap: values.swap, fromStay: values.stay });
    return { swap: values.swap, stay: values.stay, moving: false, mode: played.mode };
  }
  if (values.swap !== played.swap || values.stay !== played.stay || t < played.at) {
    const fresh = t < played.at;
    played.mode = values.swap !== played.swap ? "swap" : "stay";
    played.fromSwap = fresh ? values.swap : played.swap;
    played.fromStay = fresh ? values.stay : played.stay;
    played.swap = values.swap;
    played.stay = values.stay;
    played.at = t;
  }
  const k = ramp(t - played.at, 0, PLAY_TIME);
  return { swap: lerp(played.fromSwap, played.swap, k), stay: lerp(played.fromStay, played.stay, k), moving: k < 1, mode: played.mode };
}

/** the rounds on show: a hundred of each way played as the step opens, then the presses; and the round the doors show */
function tallyOf(data: Data, p: Paced, t?: number, playing?: boolean): Tally {
  const entry = ROUND * ramp(p.play, ROUNDS_FROM, 1);
  const extra = extraOf(data.values, t, playing);
  const swapN = Math.min(POOL, Math.floor(entry + extra.swap));
  const stayN = Math.min(POOL, Math.floor(entry + extra.stay));
  const mode: Mode = extra.moving ? extra.mode : p.play < 1 ? "swap" : data.values.mode;
  const n = mode === "swap" ? swapN : stayN;
  const games = mode === "swap" ? data.swapGames : data.stayGames;
  return { swapN, swapW: data.swapWins[swapN], stayN, stayW: data.stayWins[stayN], game: n > 0 ? games[n - 1] : null, mode };
}

const casesOpen = (k: number, p: Paced) => ramp(p.cases, SHOW_FROM + SHOW_EACH * k, SHOW_FROM + SHOW_EACH * k + SHOW_LEN);
const waveOpen = (i: number, p: Paced) => (WAVE_RANK[i] < 0 ? 0 : ramp(p.hundred, WAVE_FROM + (WAVE_SPAN * WAVE_RANK[i]) / OPENED, WAVE_FROM + (WAVE_SPAN * WAVE_RANK[i]) / OPENED + WAVE_LEN));
const randomAt = (rank: number) => RANDOM_FROM + (RANDOM_SPAN * rank) / OPENED;
const keptDone = (p: Paced) => ramp(p.rule, SHRINK_FROM, SHRINK_END) >= 1;

export function topLine(top: Top, data: Data, set: Set, fade?: Fade, t?: number, playing?: boolean): string {
  const p = pacedOf(fade);
  switch (top) {
    case "setup":
      return L("Prize behind {{k}} of {{n}} doors", { k: 1, n: set.doors });
    case "even":
      if (ramp(p.even, SPLIT_FROM, SPLIT_END) < 1) return L("Looks: {{a}} in {{b}}", { a: 1, b: FEW - 1 });
      return L("Looks: {{a}} in {{b}}. Swap wins: {{c}} in {{d}}", { a: 1, b: FEW - 1, c: FEW - 1, d: FEW });
    case "first":
      if (ramp(p.first, BRACKET_FROM, BRACKET_END) < 1) return L("Picked: {{a}} in {{b}}", { a: 1, b: FEW });
      return L("Picked: {{a}} in {{b}}. Other two: {{c}} in {{d}}", { a: 1, b: FEW, c: FEW - 1, d: FEW });
    case "cases": {
      let loses = 0;
      let wins = 0;
      CASES.forEach((c, k) => {
        if (casesOpen(k, p) < 1) return;
        if (c.win) wins += 1;
        else loses += 1;
      });
      return L("Cases: {{n}}. Swap loses {{a}}, wins {{b}}", { n: CASES.length, a: loses, b: wins });
    }
    case "play": {
      const s = tallyOf(data, p, t, playing);
      return L("Swap: {{a}} of {{b}}. Stay: {{c}} of {{d}}", { a: s.swapW, b: s.swapN, c: s.stayW, d: s.stayN });
    }
    case "hundred": {
      let opened = 0;
      for (const i of WAVE) if (waveOpen(i, p) >= 1) opened += 1;
      return L("Doors: {{n}}. Opened: {{k}}", { n: set.doors, k: opened });
    }
    case "rule":
      if (!keptDone(p)) return L("Picked: {{a}} in {{b}}", { a: 1, b: FEW });
      return L("Picked: {{a}} in {{b}}. Left closed: {{c}} in {{d}}", { a: 1, b: FEW, c: FEW - 1, d: FEW });
  }
}

/** a door: its frame, the dim room behind it, the prize when there is one, and the panel that swings open */
function drawDoor(pen: Pen, st: Stage, k: Look) {
  withAlpha(pen, k.alpha, () => {
    const { r } = k;
    const w = r.x1 - r.x0;
    const h = r.y1 - r.y0;
    if (w <= 0 || h <= 0) return;
    withAlpha(pen, OPEN_ALPHA, () => sBox(pen, st, r.x0, r.y0, r.x1, r.y1, MUTED));
    sFrame(pen, st, r.x0, r.y0, r.x1, r.y1, MUTED, THIN);
    if (k.prize > 0) withAlpha(pen, k.prize, () => sDot(pen, st, (r.x0 + r.x1) / 2, r.y0 + h * PRIZE_Y, Math.max(LEAST_DOT, w * PRIZE_R * st.unit), ONE));
    withAlpha(pen, SHUT_ALPHA, () => sBox(pen, st, r.x0, r.y0, r.x0 + w * (1 - SWING * k.open), r.y1, MUTED));
    if (k.sky > 0) withAlpha(pen, k.sky, () => padded(pen, st, r, ONE));
  });
}

function padded(pen: Pen, st: Stage, r: Rect, colour: string) {
  const w = r.x1 - r.x0;
  const pad = w * MARK_PAD;
  sFrame(pen, st, r.x0 - pad, r.y0 - pad, r.x1 + pad, r.y1 + pad, colour, w > SMALL_DOOR ? MARK_WEIGHT : SMALL_WEIGHT);
}

/** the pick's outline: dark while the game is open, then the colour of a win or a loss */
function drawMark(pen: Pen, st: Stage, m: Mark) {
  withAlpha(pen, m.alpha * (1 - m.res), () => padded(pen, st, m.r, INK));
  withAlpha(pen, m.alpha * m.res, () => padded(pen, st, m.r, m.win ? ONE : TWO));
}

function drawLabel(pen: Pen, st: Stage, l: Label, colour = INK) {
  withAlpha(pen, l.alpha, () => sText(pen, st, l.text, l.at[0], l.at[1], colour, "center", l.size));
}

/** a bracket from a to b, its ends bent by the tick */
function drawBracket(pen: Pen, st: Stage, a: Point, b: Point, tick: Point) {
  sLine(pen, st, [[a[0] + tick[0], a[1] + tick[1]], a, b, [b[0] + tick[0], b[1] + tick[1]]], INK, BRACKET_WEIGHT);
}

/** a point of the chart as it stands once the chart has shrunk into the top right corner */
function mapped(pt: Point, k: number): Point {
  const f = lerp(1, CORNER_SCALE, k);
  const c = lerpP(CHART_MID, CORNER_AT, k);
  return [c[0] + (pt[0] - CHART_MID[0]) * f, c[1] + (pt[1] - CHART_MID[1]) * f];
}

function cornered(pen: Pen, st: Stage, k: number, draw: () => void) {
  if (k <= 0) {
    draw();
    return;
  }
  const f = lerp(1, CORNER_SCALE, k);
  const c = lerpP(CHART_MID, CORNER_AT, k);
  pen.ctx.save();
  pen.ctx.translate(st.px(c[0]), st.py(c[1]));
  pen.ctx.scale(f, f);
  pen.ctx.translate(-st.px(CHART_MID[0]), -st.py(CHART_MID[1]));
  draw();
  pen.ctx.restore();
}

/** the chart of the rounds: the share won by each way, with the lines of one third and two thirds */
function drawChart(pen: Pen, st: Stage, p: Paced, s: Tally, corner: number) {
  // in the last picture the columns leave the chart and the rest of it fades
  const kept = 1 - ramp(p.end, SPREAD_FROM, SPREAD_FROM + SPREAD_SEEN);
  const axes = ramp(p.play, AXES_FROM, AXES_END) * kept;
  if (axes <= 0) return;
  withAlpha(pen, axes, () => {
    sLine(pen, st, [[CHART.x0, CHART.y0], [CHART.x1, CHART.y0]], FAINT, THIN);
    sLine(pen, st, [[CHART.x0, CHART.y0], [CHART.x0, CHART.y1]], FAINT, THIN);
  });
  // the names under the columns would be too small to read in the corner, so they fade as the chart shrinks
  withAlpha(pen, axes * (1 - corner), () => {
    sText(pen, st, L("Swapping"), SWAP_X, NAME_Y, MUTED, "center", NAME_SIZE);
    sText(pen, st, L("Staying"), STAY_X, NAME_Y, MUTED, "center", NAME_SIZE);
  });
  pen.ctx.setLineDash(DASH);
  withAlpha(pen, kept, () => {
    const third = ramp(p.play, THIRD_FROM, THIRD_END);
    if (third > 0) sLine(pen, st, [[CHART.x0, STAY_LINE[1]], [lerp(CHART.x0, CHART.x1, third), STAY_LINE[1]]], MUTED, THIN);
    if (ramp(p.play, 0, GATHER_END) >= 1) sLine(pen, st, [[CHART.x0, SWAP_LINE[1]], [CHART.x1, SWAP_LINE[1]]], MUTED, THIN);
  });
  pen.ctx.setLineDash([]);
  if (p.end > 0) return;
  const column = (x: number, n: number, w: number, colour: string) => {
    if (n <= 0) return;
    sBox(pen, st, x - COLUMN_W / 2, CHART.y0, x + COLUMN_W / 2, chartY(w / n), colour);
  };
  column(SWAP_X, s.swapN, s.swapW, ONE);
  column(STAY_X, s.stayN, s.stayW, TWO);
}

/** how each of the three doors looks once the rows are gathered: the round on show, or the first case when none is played yet */
function roundOf(s: Tally, p: Paced): { prize: number; mark: number; win: boolean } {
  if (s.game && p.play >= ROUNDS_FROM) {
    const mark = s.mode === "swap" ? s.game.left : s.game.first;
    return { prize: s.game.car, mark, win: mark === s.game.car };
  }
  return { prize: CASES[0].prize, mark: CASES[0].left, win: CASES[0].win };
}

/** the three doors through the first six steps: one row, then apart, then three rows of cases, then gathered beside the chart */
function drawThree(pen: Pen, st: Stage, p: Paced, intro: Intro, s: Tally) {
  const apart = ramp(p.first, 0, MOVE_END);
  const split = ramp(p.forced, 0, ROWS_END);
  const gather = ramp(p.play, 0, GATHER_END);
  const shut = ramp(p.first, 0, CLOSE_END);
  const round = roundOf(s, p);
  const live = s.game !== null && p.play >= ROUNDS_FROM;
  const rect = (k: number, d: number) => {
    let r = lerpR(rowRect(d), apartRect(d), apart);
    r = lerpR(r, rowsRect(k, d), split);
    r = lerpR(r, playRect(d), gather);
    return { ...r, y1: lerp(r.y0, r.y1, intro.rise[d]) };
  };
  for (let k = FEW - 1; k >= 0; k -= 1) {
    const alpha = k === 0 ? 1 : ramp(p.forced, 0, COPY_IN) * (1 - ramp(p.play, MERGE_FROM, GATHER_END));
    if (alpha <= 0) continue;
    const c = CASES[k];
    for (const d of DOORS) {
      let open = d === HOST ? intro.open * (1 - shut) : 0;
      if (d === c.open) open = Math.max(open, ramp(p.forced, HOST_FROM + HOST_EACH * k, HOST_FROM + HOST_EACH * k + HOST_LEN));
      else open = Math.max(open, casesOpen(k, p));
      let prize = d === c.prize ? ramp(p.forced, PRIZE_FROM + PRIZE_EACH * k, PRIZE_FROM + PRIZE_EACH * k + PRIZE_LEN) : 0;
      if (k === 0 && live) {
        open = 1;
        prize = d === round.prize ? 1 : 0;
      }
      drawDoor(pen, st, { r: rect(k, d), open, prize, alpha, sky: 0 });
    }
    const slide = ramp(p.cases, SLIDE_FROM + SLIDE_EACH * k, SLIDE_FROM + SLIDE_EACH * k + SLIDE_LEN);
    const at = lerpR(rect(k, FIRST), rect(k, c.left), slide);
    const drop = (1 - intro.mark) * DROP;
    const mark: Mark = { r: { ...at, y0: at.y0 + drop, y1: at.y1 + drop }, alpha: alpha * intro.mark, res: casesOpen(k, p), win: c.win };
    if (k === 0 && live) {
      drawMark(pen, st, { r: rect(0, round.mark), alpha: 1, res: 1, win: round.win });
      continue;
    }
    drawMark(pen, st, mark);
  }
}

/** the hundred doors: grown out of the three, opened in a wave, gathered back into three, spread again for the last picture */
function drawHundred(pen: Pen, st: Stage, data: Data, p: Paced, s: Tally) {
  const shut = ramp(p.hundred, 0, SHUT_END);
  const fold = ramp(p.rule, 0, FOLD_END);
  const spread = ramp(p.end, SPREAD_FROM, SPREAD_END);
  const round = roundOf(s, p);
  const rects: Rect[] = [];
  for (let i = 0; i < MANY; i += 1) {
    const grow = ramp(p.hundred, SPAWN_FROM + (SPAWN_SPAN * i) / MANY, SPAWN_FROM + (SPAWN_SPAN * i) / MANY + SPAWN_LEN);
    const target = i === PICKED ? FIRST : i === CLOSED ? FEW - 1 : HOST;
    let r = lerpR(playRect(i % FEW), gridRect(i, HUNDRED), grow);
    r = lerpR(r, apartRect(target), fold);
    r = lerpR(r, gridRect(i, KNOWS), spread);
    rects.push(r);
    let alpha = i < FEW ? 1 : ramp(grow, 0, SPAWN_SEEN);
    if (i !== PICKED && i !== CLOSED && i !== KEPT) alpha *= lerp(1 - ramp(p.rule, FOLD_FROM, FOLD_END), 1, ramp(p.end, SPREAD_FROM, SPREAD_FROM + SPREAD_SEEN));
    const early = i < FEW ? 1 - shut : 0;
    const open = Math.max(early, waveOpen(i, p));
    const prize = i < FEW && i === round.prize ? early : 0;
    drawDoor(pen, st, { r, open, prize, alpha, sky: i === CLOSED ? ramp(p.hundred, SKY_FROM, 1) : 0 });
  }
  if (shut < 1) drawMark(pen, st, { r: rects[round.mark], alpha: 1 - shut, res: 1, win: round.win });
  drawMark(pen, st, { r: rects[PICKED], alpha: ramp(p.hundred, PICK_FROM, PICK_END), res: 0, win: false });
  if (p.end > 0) drawRandom(pen, st, data, p, rects);
}

/** the last picture's second game: the same doors, opened by a host who does not know, so the prize comes out behind an opened door */
function drawRandom(pen: Pen, st: Stage, data: Data, p: Paced, from: Rect[]) {
  const move = ramp(p.end, COPY_FROM, COPY_END);
  const alpha = ramp(p.end, COPY_FROM, COPY_FROM + COPY_SEEN);
  const names = ramp(p.end, NAMES_FROM, NAMES_END);
  withAlpha(pen, names, () => {
    sText(pen, st, L("Host knows"), (KNOWS.x0 + KNOWS.x0 + SIDE * KNOWS.cell) / 2, GRID_NAME_Y, MUTED, "center", NAME_SIZE);
    sText(pen, st, L("Host at random"), (RANDOM.x0 + RANDOM.x0 + SIDE * RANDOM.cell) / 2, GRID_NAME_Y, MUTED, "center", NAME_SIZE);
  });
  if (alpha <= 0) return;
  const rects = from.map((r, i) => lerpR(r, gridRect(i, RANDOM), move));
  for (let i = 0; i < MANY; i += 1) {
    const rank = data.order.indexOf(i);
    const open = rank >= 0 && rank < OPENED ? ramp(p.end, randomAt(rank), randomAt(rank) + RANDOM_LEN) : 0;
    drawDoor(pen, st, { r: rects[i], open, prize: i === CLOSED ? open : 0, alpha, sky: 0 });
  }
  drawMark(pen, st, { r: rects[PICKED], alpha, res: 0, win: false });
  const rank = data.order.indexOf(CLOSED);
  if (rank < 0 || rank >= OPENED) return;
  const flash = ramp(p.end, randomAt(rank) + RANDOM_LEN, randomAt(rank) + RANDOM_LEN + FLASH_LEN);
  if (flash <= 0) return;
  const [x, y] = centre(rects[CLOSED]);
  withAlpha(pen, 1 - flash * 0.5, () => sRing(pen, st, x, y, FLASH_R * lerp(0.4, 1, flash), ONE, MARK_WEIGHT));
}

/** a column of the corner chart as it stands in the corner */
function cornerColumn(x: number, share: number): Rect {
  const a = mapped([x - COLUMN_W / 2, CHART.y0], 1);
  const b = mapped([x + COLUMN_W / 2, chartY(share)], 1);
  return { x0: a[0], y0: a[1], x1: b[0], y1: b[1] };
}

const endColumn = (x: number, share: number): Rect => ({ x0: x - END_W / 2, y0: END_BASE, x1: x + END_W / 2, y1: END_BASE + END_TALL * share });
const shareOf = (w: number, n: number) => (n > 0 ? w / n : 0);

/**
 * the columns of the last picture. the chart's two columns leave the corner and stand under the
 * knowing host's doors with their counts; a copy slides under the random host's doors and settles
 * on the rounds where his door happened to be empty, counted up as his doors open
 */
function drawEnd(pen: Pen, st: Stage, data: Data, p: Paced, s: Tally) {
  const out = ramp(p.end, SPREAD_FROM, SPREAD_END);
  const names = ramp(p.end, NAMES_FROM, NAMES_END);
  const known = [shareOf(s.swapW, s.swapN), shareOf(s.stayW, s.stayN)];
  const knownText = [`${s.swapW}/${s.swapN}`, `${s.stayW}/${s.stayN}`];
  const colours = [ONE, TWO];
  const chartX = [SWAP_X, STAY_X];
  const all = data.blindSwap.length - 1;
  const k = ramp(p.end, RANDOM_FROM, RANDOM_FROM + RANDOM_SPAN);
  const seen = Math.floor(k * all);
  const blindW = [data.blindSwap[seen], data.blindStay[seen]];
  const settle = ramp(k, 0, EASE_IN);
  const move = ramp(p.end, COPY_FROM, COPY_END);
  const copy = ramp(p.end, COPY_FROM, COPY_FROM + COPY_SEEN);
  for (let c = 0; c < 2; c += 1) {
    const r = lerpR(cornerColumn(chartX[c], known[c]), endColumn(END_X[c], known[c]), out);
    sBox(pen, st, r.x0, r.y0, r.x1, r.y1, colours[c]);
    withAlpha(pen, names, () => {
      sText(pen, st, knownText[c], END_X[c], r.y1 + END_LABEL, INK, "center", NAME_SIZE);
      sText(pen, st, c === 0 ? L("Swapping") : L("Staying"), END_X[c], END_NAME_Y, MUTED, "center", NAME_SIZE);
    });
    if (copy <= 0) continue;
    const x = END_X[c] + SIDE_SHIFT * move;
    const share = lerp(known[c], shareOf(blindW[c], seen), settle);
    const b = endColumn(x, share);
    withAlpha(pen, copy, () => sBox(pen, st, b.x0, b.y0, b.x1, b.y1, colours[c]));
    withAlpha(pen, names * move, () => sText(pen, st, c === 0 ? L("Swapping") : L("Staying"), x, END_NAME_Y, MUTED, "center", NAME_SIZE));
    if (seen > 0) sText(pen, st, `${blindW[c]}/${seen}`, x, b.y1 + END_LABEL, INK, "center", NAME_SIZE);
  }
}

/**
 * the shares written on the picture. one share of one half over the two closed doors, struck out and
 * split into one third and two thirds; one third follows the pick and is copied onto the three rows,
 * two thirds rides the bracket over the other doors; both become the labels of the chart's lines,
 * leave the chart for the three doors of the rule, and sink into the doors at the end
 */
function drawShares(pen: Pen, st: Stage, p: Paced) {
  const appear = ramp(p.even, 0, APPEAR_END);
  if (appear <= 0) return;
  const strike = ramp(p.even, STRIKE_FROM, STRIKE_END);
  const split = ramp(p.even, SPLIT_FROM, SPLIT_END);
  const apart = ramp(p.first, 0, MOVE_END);
  const rows = ramp(p.forced, 0, ROWS_END);
  const gather = ramp(p.play, 0, GATHER_END);
  const corner = ramp(p.hundred, 0, CORNER_END);
  const travel = ramp(p.rule, TRAVEL_FROM, TRAVEL_END);
  const kept = ramp(p.rule, SHRINK_FROM, SHRINK_END);
  const leave = 1 - ramp(p.end, 0, LEAVE_END);
  // in the corner the shares would be larger than the shrunk chart, so they fade there and come back as they travel out
  const seen = Math.max(1 - corner, travel);
  const size = (s0: number) => {
    const s = lerp(lerp(s0, ROW_SIZE, rows), CHART_SIZE, gather) * lerp(1, CORNER_SCALE, corner);
    return lerp(s, BIG_SIZE, travel);
  };
  const place = (at: Point, door: Point) => lerpP(lerpP(mapped(at, corner), door, travel), [door[0], DOOR_Y1], 1 - leave);

  for (let k = 0; k < FEW; k += 1) {
    const alpha = k === 0 ? appear : appear * ramp(p.forced, 0, COPY_IN) * (1 - ramp(p.play, MERGE_FROM, GATHER_END));
    if (alpha <= 0) continue;
    let at = lerpP(LOOKS_AT, STAY_AT, split);
    at = lerpP(at, PICK_AT, apart);
    at = lerpP(at, [ROW_LABEL_X, ROW_Y[k]], rows);
    at = lerpP(at, STAY_LINE, gather);
    const where = place(at, PICK_AT);
    const s = size(BIG_SIZE);
    drawLabel(pen, st, { at: where, text: LOOKS_SHARE, alpha: alpha * (1 - split), size: s });
    drawLabel(pen, st, { at: where, text: STAY_SHARE, alpha: alpha * split * leave * seen, size: s }, TWO);
    if (k === 0 && strike > 0 && split < 1) withAlpha(pen, 1 - split, () => sLine(pen, st, [[where[0] - STRIKE, where[1]], [where[0] - STRIKE + 2 * STRIKE * strike, where[1]]], INK, BRACKET_WEIGHT));
  }

  if (split > 0) {
    let at = lerpP(LOOKS_AT, SWAP_AT, split);
    at = lerpP(at, OTHER_AT, apart);
    at = lerpP(at, SIDE_AT, rows);
    at = lerpP(at, SWAP_LINE, gather);
    const where = place(at, lerpP(OTHER_AT, KEPT_AT, kept));
    const s = size(BIG_SIZE);
    drawLabel(pen, st, { at: where, text: LOOKS_SHARE, alpha: appear * (1 - split), size: s });
    drawLabel(pen, st, { at: where, text: SWAP_SHARE, alpha: appear * split * leave * seen, size: s }, ONE);
    if (strike > 0 && split < 1) withAlpha(pen, 1 - split, () => sLine(pen, st, [[where[0] - STRIKE, where[1]], [where[0] - STRIKE + 2 * STRIKE * strike, where[1]]], INK, BRACKET_WEIGHT));
  }

  // the bracket of the other doors: over them, then down the side of the two rows where the prize is not picked, then into the chart's line of two thirds
  const half = BRACKET_HALF * ramp(p.first, BRACKET_FROM, BRACKET_END);
  if (half > 0 && gather < 1) {
    const a = lerpP(lerpP([BRACKET_X - half, BRACKET_Y], [SIDE_X, SIDE_TOP], rows), [CHART.x0, SWAP_LINE[1]], gather);
    const b = lerpP(lerpP([BRACKET_X + half, BRACKET_Y], [SIDE_X, SIDE_LOW], rows), [CHART.x1, SWAP_LINE[1]], gather);
    const tick = lerpP(lerpP([0, -TICK], [-TICK, 0], rows), [0, 0], gather);
    drawBracket(pen, st, a, b, tick);
  }
  // the bracket of the rule: grown over the other two doors, then shrunk onto the one left closed
  const grow = BRACKET_HALF * ramp(p.rule, GROW_FROM, GROW_END);
  if (grow > 0 && leave > 0) {
    const x0 = lerp(BRACKET_X - grow, KEPT_X0, kept);
    const x1 = lerp(BRACKET_X + grow, BRACKET_X + BRACKET_HALF, kept);
    withAlpha(pen, leave, () => drawBracket(pen, st, [x0, BRACKET_Y], [x1, BRACKET_Y], [0, -TICK]));
  }
}

export function draw(pen: Pen, data: Data, fade: Fade, _set: Set, t: number, playing?: boolean): void {
  const st = stageOf(pen);
  const p = pacedOf(fade);
  const intro = introAt(Math.max(0, t), playing);
  const s = tallyOf(data, p, Math.max(0, t), playing);
  const corner = ramp(p.hundred, 0, CORNER_END);
  if (p.play > 0) cornered(pen, st, corner, () => drawChart(pen, st, p, s, corner));
  if (p.hundred > 0) drawHundred(pen, st, data, p, s);
  else drawThree(pen, st, p, intro, s);
  if (p.end > 0) drawEnd(pen, st, data, p, s);
  drawShares(pen, st, p);
}
