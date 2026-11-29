import type { Pen } from "@/components/Plot";
import { FAINT, INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { num } from "@/lib/storyline";
import { dieFace, lerp, ramp, sBox, sFrame, sLine, sText, stageOf, withAlpha } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import type { Fade, Set, Top } from "@/storylines/probability/game";
import { expectedGain, rngFrom, round } from "@/systems/probability";

type Point = [number, number];
type Span = [number, number];
type Key = keyof Fade;
type Paced = Fade;
type View = { n: number; span: Span };
type Player = { seed: number; sixes: Int32Array };
type Track = { count: number; from: number; at: number };
type Moved = { from: number; to: number; age: number };

export type Values = { played: number; prize: number };
export type Data = { values: Values };

const COST = 2;
const PRIZE = 10;
const FACES = 6;
export const SHORT = 20;
export const LONG = 1000;
export const PLAYERS = 12;
// the players of the short and the long games take the seeds SEED_BASE + 1 to SEED_BASE + PLAYERS
const SEED_BASE = 40;
// the one player of the long step: the first seed from SEED_FROM whose score ends inside the window
const SEED_FROM = 5;
const SEED_MOST = 500;
const END_LOW = -450;
const END_HIGH = -220;
// the lines drawn on entering the short step, before any press
export const BASE = 3;
export const PRIZE_LEAST = 6;
export const PRIZE_MOST = 14;
const MINUS = "−";

export const DEFAULTS: Values = { played: 0, prize: 12 };

// an eased fade lands when it is this close to its aim (lib/storyline approach)
const LAND = 0.002;
const KEYS: Key[] = ["long", "six", "pay", "mean", "short", "drift", "end"];
const LAST: Record<Top, number> = { rules: -1, long: 0, six: 1, pay: 2, mean: 3, short: 4, drift: 5, fair: 5 };

// the coins, the bank and the die of the first step
const COIN = { w: 7, h: 1.5, step: 1.9 };
const HOME: Point = [24, 12];
const IN_BANK: Point = [68, 12];
const OUT_BANK: Point = [82, 12];
const BANK = { x0: 58, y0: 8, x1: 90, y1: 38, label: 41 };
const DIE = { x: 44, y: 56, side: 11, from: 28, turns: 1.5, faces: 9 };
const CORNER = { x: 93, y: 69, side: 5 };
const LABEL_DOWN = 3;

// the six dice in a row, the coins under and over them, and the two columns
const COLUMNS = [15, 29, 43, 57, 71, 85];
const ROW_Y = 50;
const ROW_SIDE = 7;
const UNDER_Y = 43.5;
const OVER_Y = 55.5;
const COST_X = 40;
const PRIZE_X = 60;
const COLUMN_Y = 8;
const COLUMN_LABEL = 5;
const SLICE_Y = 43;
const SLICE_LABEL = 39.5;
const SLICE_GAP = 1.2;
const THIRDS = 3;
const BLINK = { rate: 6, low: 0.35 };

// the plot of the score
const PLOT = { x0: 14, y0: 10, x1: 92, y1: 62 };
const CLIP_OVER = 1;
const TIME_Y = 6;
const SCORE_X = 12.5;
const PAD = 0.08;
const TICKS = [10, 20, 50, 100, 200, 500];
const TICK_MOST = 4;
const LINE_DIM = 0.18;
const SCORE_WEIGHT = 1.4;
const LINES_WEIGHT = 1;
const MEAN_WEIGHT = 2.2;
const DASH = [5, 4];
const SIZE = 2.4;
const AXIS_SIZE = 2.2;

// the clock of the first step, in seconds: the stake goes in, the die rolls, the prize comes out
const STAKE_GO = { from: 0.1, to: 0.5 };
const ROLL = { from: 0.5, to: 1 };
const PRIZE_GO = { from: 1, to: 1.4 };
// a press of the button and a move of the slider, in seconds
const RUN = 0.8;
const MOVE = 0.8;
// the share of the drift step in which the lines not yet played are drawn over 20 rounds
const MISSING_TO = 0.25;

const paced = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : Math.min(1, Math.log(1 - v) / Math.log(LAND)));
const FULL_P: Paced = { long: 1, six: 1, pay: 1, mean: 1, short: 1, drift: 1, end: 1 };
const ease = (v: number) => v * v * (3 - 2 * v);

function pacedOf(fade?: Fade): Paced {
  if (!fade) return FULL_P;
  return Object.fromEntries(KEYS.map((k) => [k, paced(fade[k])])) as Paced;
}

/** the parts as they stand on the step named by a top line: the parts of later steps are not counted */
function upTo(p: Paced, top: Top): Paced {
  return Object.fromEntries(KEYS.map((k, i) => [k, i <= LAST[top] ? p[k] : 0])) as Paced;
}

/** one player's throws: the count of sixes after each round, so the score at any prize is one product */
function playerOf(seed: number): Player {
  const rng = rngFrom(seed);
  const sixes = new Int32Array(LONG + 1);
  for (let i = 0; i < LONG; i += 1) sixes[i + 1] = sixes[i] + (round(rng, PRIZE, COST).face === FACES ? 1 : 0);
  return { seed, sixes };
}

/** a player's score after n rounds, n allowed between whole rounds */
export function scoreOf(player: Player, n: number, prize = PRIZE): number {
  const k = Math.max(0, Math.min(LONG, n));
  const a = Math.floor(k);
  const b = Math.min(LONG, a + 1);
  return lerp(player.sixes[a] * prize - COST * a, player.sixes[b] * prize - COST * b, k - a);
}

function longOf(): Player {
  let player = playerOf(SEED_FROM);
  for (let seed = SEED_FROM + 1; seed <= SEED_MOST; seed += 1) {
    const end = scoreOf(player, LONG);
    if (end >= END_LOW && end <= END_HIGH) break;
    player = playerOf(seed);
  }
  return player;
}

export const ONE_PLAYER = longOf();
export const CROWD = Array.from({ length: PLAYERS }, (_, i) => playerOf(SEED_BASE + 1 + i));

function spanOf(list: Player[], rounds: number, prize: number): Span {
  let lo = Math.min(0, expectedGain(prize, COST) * rounds);
  let hi = Math.max(0, expectedGain(prize, COST) * rounds);
  for (const player of list) {
    for (let n = 0; n <= rounds; n += 1) {
      const v = scoreOf(player, n, prize);
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
  }
  const pad = (hi - lo) * PAD;
  return [lo - pad, hi + pad];
}

const LONG_VIEW: View = { n: LONG, span: spanOf([ONE_PLAYER], LONG, PRIZE) };
export const SHORT_VIEW: View = { n: SHORT, span: spanOf(CROWD, SHORT, PRIZE) };
let wide: { prize: number; span: Span } | null = null;

/** the span of all twelve long games at a prize, kept for the last prize asked */
function wideSpan(prize: number): Span {
  if (wide && wide.prize === prize) return wide.span;
  wide = { prize, span: spanOf(CROWD, LONG, prize) };
  return wide.span;
}

export function build(values: Values): Data {
  return { values };
}

const countOf = (values: Values) => Math.min(PLAYERS, BASE + values.played);

export function canPlay(values: Values): boolean {
  return countOf(values) < PLAYERS;
}

export function playMore(values: Values): Values {
  return { ...values, played: Math.min(PLAYERS - BASE, values.played + 1) };
}

export function setPrize(values: Values, prize: number): Values {
  return { ...values, prize: Math.max(PRIZE_LEAST, Math.min(PRIZE_MOST, Math.round(prize))) };
}

export function applyAct(set: Set): Set {
  return set;
}

/** the games played and the reader's prize stay from step to step */
export function onStep(values: Values): Values {
  return values;
}

/** the expected gain of a round as a fraction in lowest terms: −1/3, 0, +1/6 */
export function gainText(prize: number): string {
  const k = Math.round(expectedGain(Math.round(prize), COST) * FACES);
  if (k === 0) return "0";
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const g = gcd(Math.abs(k), FACES);
  const top = Math.abs(k) / g;
  const below = FACES / g;
  return `${k > 0 ? "+" : MINUS}${below === 1 ? top : `${top}/${below}`}`;
}

export function signed(v: number): string {
  const r = Math.round(v);
  if (r === 0) return "0";
  return `${r > 0 ? "+" : MINUS}${num(Math.abs(r))}`;
}

/** the clock from the start of the story; a stopped clock at zero shows the first step whole */
function clockOf(t?: number, playing?: boolean): number {
  return t === undefined || (playing === false && t === 0) ? Infinity : t;
}

// a press of the button or a move of the slider as last seen, and the clock time of its last change
const ran: Track = { count: BASE, from: BASE, at: -Infinity };
const moved: Track = { count: PRIZE, from: PRIZE, at: -Infinity };

function trackOf(track: Track, count: number, t?: number, playing?: boolean): Moved {
  if (t === undefined || playing === false) {
    Object.assign(track, { count, from: count, at: -Infinity });
    return { from: count, to: count, age: Infinity };
  }
  if (count !== track.count || t < track.at) {
    track.from = t < track.at ? count : track.count;
    track.count = count;
    track.at = t;
  }
  return { from: track.from, to: track.count, age: t - track.at };
}

/** the prize the picture shows: 10, or the reader's on the steps that let it stand, moved there over MOVE */
function prizeOf(data: Data, set: Set, t?: number, playing?: boolean): number {
  const m = trackOf(moved, set.own ? data.values.prize : PRIZE, t, playing);
  return lerp(m.from, m.to, ease(ramp(m.age, 0, MOVE)));
}

const logLerp = (a: number, b: number, s: number) => Math.exp(lerp(Math.log(a), Math.log(b), s));
const spanLerp = (a: Span, b: Span, s: number): Span => [lerp(a[0], b[0], s), lerp(a[1], b[1], s)];

/** the plot's rounds and scores: one long game, then zoomed into 20 rounds, then stretched to 1000 */
function viewOf(p: Paced, prize: number): View {
  if (p.drift > 0) {
    const s = ease(ramp(p.drift, MISSING_TO, 1));
    return { n: logLerp(SHORT, LONG, s), span: spanLerp(SHORT_VIEW.span, wideSpan(prize), s) };
  }
  const z = ease(ramp(p.short, 0, 0.4));
  return { n: logLerp(LONG, SHORT, z), span: spanLerp(LONG_VIEW.span, SHORT_VIEW.span, z) };
}

const xOf = (v: View, n: number) => lerp(PLOT.x0, PLOT.x1, n / v.n);
const yOf = (v: View, s: number) => lerp(PLOT.y0, PLOT.y1, (s - v.span[0]) / (v.span[1] - v.span[0]));

// the parts of each step, as shares of its paced fade
const shrinkOf = (p: Paced) => ease(ramp(p.long, 0, 0.3));
const axesOf = (p: Paced) => ramp(p.long, 0.15, 0.35);
const longShare = (p: Paced) => ramp(p.long, 0.3, 1);
const dimOf = (p: Paced) => ramp(p.six, 0, 0.3) * (1 - ramp(p.short, 0, 0.3));
const splitOf = (p: Paced, i: number) => ease(ramp(p.six, 0.1 + 0.1 * i, 0.4 + 0.1 * i));
const underOf = (p: Paced, i: number, j: number) => ramp(ramp(p.pay, 0.05 + 0.06 * i, 0.11 + 0.06 * i), 0.5 * j, 0.5 * j + 0.5);
const overOf = (p: Paced, k: number) => ramp(ramp(p.pay, 0.42, 0.56), 0.05 * k, 0.05 * k + 0.5);
const stackOf = (p: Paced, k: number) => ease(ramp(ramp(p.pay, 0.58, 0.85), 0.03 * k, 0.03 * k + 0.6));
const columnsOf = (p: Paced) => ramp(p.pay, 0.58, 0.85);
const columnLabels = (p: Paced) => ramp(p.pay, 0.82, 0.95);
const openOf = (p: Paced) => ease(ramp(p.mean, 0, 0.25));
const sliceOf = (p: Paced, i: number) => ease(ramp(p.mean, 0.3 + 0.06 * i, 0.6 + 0.06 * i));
const gatherOf = (p: Paced) => ease(ramp(p.short, 0, 0.4));
const dashOf = (p: Paced) => ramp(p.drift, 0.15, 0.35);
const mergeOf = (p: Paced) => ease(ramp(p.end, 0, 0.6));
const slopeOf = (p: Paced) => ramp(p.end, 0.6, 0.9);

/** how much of each of the twelve lines is drawn on the short step, by the entry and by a press */
function shortShare(i: number, p: Paced, press: Moved): number {
  const k = Math.min(i, BASE - 1);
  const enter = ramp(p.short, 0.4 + 0.15 * k, 0.7 + 0.15 * k);
  const pressed = i >= press.from ? ramp(press.age, 0, RUN) : 1;
  return Math.min(enter, pressed);
}

/** the rounds drawn of line i: part of 20 on the short step, the whole view once the drift starts */
function roundsOf(i: number, p: Paced, count: number, press: Moved, view: View): number {
  if (p.short <= 0) return 0;
  if (p.drift <= 0) return i < count ? SHORT * shortShare(i, p, press) : 0;
  const grown = i < count ? 1 : ramp(p.drift, 0, MISSING_TO);
  return grown < 1 ? SHORT * grown : view.n;
}

type Scene = { p: Paced; prize: number; view: View; count: number; press: Moved; time: number };

function sceneOf(data: Data, set: Set, fade?: Fade, t?: number, playing?: boolean): Scene {
  const p = pacedOf(fade);
  const prize = prizeOf(data, set, t, playing);
  const count = countOf(data.values);
  const press = trackOf(ran, count, t, playing);
  return { p, prize, view: viewOf(p, prize), count, press, time: clockOf(t, playing) };
}

export function topLine(top: Top, data: Data, set: Set, fade?: Fade, t?: number, playing?: boolean): string {
  const s = sceneOf(data, set, fade, t, playing);
  const p = upTo(s.p, top);
  switch (top) {
    case "rules":
      if (s.time < PRIZE_GO.to) return L("Stake: {{c}}", { c: COST });
      return L("Stake: {{c}}. Six pays: {{p}} = {{k}} × {{c}}", { c: COST, p: PRIZE, k: PRIZE / COST });
    case "long": {
      const n = Math.round(LONG * longShare(p));
      return L("Round: {{n}}. Score: {{s}}", { n: num(n), s: signed(scoreOf(ONE_PLAYER, n)) });
    }
    case "six":
      return L("Throws: {{n}}", { n: COLUMNS.filter((_, i) => splitOf(p, i) >= 1).length });
    case "pay": {
      let paid = 0;
      COLUMNS.forEach((_, i) => {
        for (let j = 0; j < COST; j += 1) if (underOf(p, i, j) >= 1) paid += 1;
      });
      if (paid < FACES * COST || overOf(p, PRIZE - 1) < 1) return L("Paid: {{n}}", { n: paid });
      if (columnsOf(p) < 1) return L("Paid: {{n}}. Won: {{w}}", { n: paid, w: PRIZE });
      return L("Paid: {{n}}. Won: {{w}}. Lost: {{d}}", { n: paid, w: PRIZE, d: FACES * COST - PRIZE });
    }
    case "mean": {
      const a = `${MINUS}${FACES * COST - PRIZE}/${FACES}`;
      if (sliceOf(p, FACES - 1) < 1) return L("Expected gain: {{a}}", { a });
      return L("Expected gain: {{a}} = {{v}}", { a, v: gainText(PRIZE) });
    }
    case "short": {
      let games = 0;
      let above = 0;
      for (let i = 0; i < s.count; i += 1) {
        if (shortShare(i, p, s.press) < 1) continue;
        games += 1;
        if (scoreOf(CROWD[i], SHORT) > 0) above += 1;
      }
      return L("Games: {{n}}. Above zero: {{k}}", { n: games, k: above });
    }
    case "drift": {
      const view = viewOf(p, s.prize);
      let lines = 0;
      let below = 0;
      CROWD.forEach((player, i) => {
        if (roundsOf(i, p, s.count, s.press, view) < SHORT) return;
        lines += 1;
        if (scoreOf(player, view.n, s.prize) < 0) below += 1;
      });
      return L("Rounds: {{n}}. Below zero: {{k}} of {{m}}", { n: num(view.n), k: below, m: lines });
    }
    case "fair":
      return L("Prize: {{p}}. Expected gain: {{e}}", { p: Math.round(s.prize), e: gainText(s.prize) });
  }
}

/** draw scaled about a stage point: at 0 everything has gathered into that point */
function shrunk(pen: Pen, st: Stage, about: Point, scale: number, draw: () => void) {
  if (scale <= 0.01) return;
  const ctx = pen.ctx;
  const x = st.px(about[0]);
  const y = st.py(about[1]);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.translate(-x, -y);
  draw();
  ctx.restore();
}

/** the die turned about its centre */
function turned(pen: Pen, st: Stage, c: Point, angle: number, draw: () => void) {
  const ctx = pen.ctx;
  const x = st.px(c[0]);
  const y = st.py(c[1]);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.translate(-x, -y);
  draw();
  ctx.restore();
}

function coin(pen: Pen, st: Stage, x: number, y: number, colour: string, w = COIN.w) {
  sBox(pen, st, x - w / 2, y, x + w / 2, y + COIN.h, colour);
}

function stack(pen: Pen, st: Stage, at: Point, coins: number, colour: string) {
  for (let k = 0; k < coins; k += 1) coin(pen, st, at[0], at[1] + k * COIN.step, colour);
}

const along = (a: Point, b: Point, s: number): Point => [lerp(a[0], b[0], s), lerp(a[1], b[1], s)];

/** the first step: the stake goes into the bank, the die rolls, the prize comes out of the bank */
function drawRules(pen: Pen, st: Stage, p: Paced, time: number) {
  const first = p.long <= 0;
  const go = first ? ease(ramp(time, STAKE_GO.from, STAKE_GO.to)) : 1;
  const out = first ? ease(ramp(time, PRIZE_GO.from, PRIZE_GO.to)) : 1;
  const point: Point = [PLOT.x0, yOf(LONG_VIEW, 0)];
  shrunk(pen, st, point, 1 - shrinkOf(p), () => {
    sFrame(pen, st, BANK.x0, BANK.y0, BANK.x1, BANK.y1, MUTED, 1.4);
    sText(pen, st, L("Bank"), (BANK.x0 + BANK.x1) / 2, BANK.label, MUTED, "center", SIZE);
    const stake = along(HOME, IN_BANK, go);
    stack(pen, st, stake, COST, TWO);
    sText(pen, st, String(COST), stake[0], stake[1] - LABEL_DOWN, TWO, "center", SIZE);
    if (out > 0) {
      const prize = along(OUT_BANK, HOME, out);
      withAlpha(pen, ramp(out, 0, 0.2), () => {
        stack(pen, st, prize, PRIZE, ONE);
        sText(pen, st, String(PRIZE), prize[0], prize[1] - LABEL_DOWN, ONE, "center", SIZE);
      });
    }
  });
}

/** where the die of the first step is: rolling in, then gone to the corner on the long step */
function drawDie(pen: Pen, st: Stage, p: Paced, time: number) {
  if (p.six > 0) return;
  const first = p.long <= 0;
  const r = first ? ramp(time, ROLL.from, ROLL.to) : 1;
  const face = r >= 1 ? FACES : 1 + (Math.floor(r * DIE.faces) % FACES);
  const g = shrinkOf(p);
  const c: Point = along([lerp(DIE.from, DIE.x, ease(r)), DIE.y], [CORNER.x, CORNER.y], g);
  const side = lerp(DIE.side, CORNER.side, g);
  turned(pen, st, c, (1 - ease(r)) * DIE.turns * 2 * Math.PI, () => dieFace(pen, st, c[0], c[1], side, face, INK));
}

/** the six dice split from the die in the corner, each with its own face */
function drawRow(pen: Pen, st: Stage, p: Paced) {
  if (p.six <= 0) return;
  COLUMNS.forEach((x, i) => {
    const m = splitOf(p, i);
    const c = along([CORNER.x, CORNER.y], [x, ROW_Y], m);
    dieFace(pen, st, c[0], c[1], lerp(CORNER.side, ROW_SIDE, m), m > 0 ? i + 1 : FACES, INK);
  });
}

const costHome = (k: number): Point => [COST_X, COLUMN_Y + k * COIN.step];
const prizeHome = (k: number): Point => [PRIZE_X, COLUMN_Y + k * COIN.step];
const blinkOf = (p: Paced, time: number) => {
  const on = ramp(p.pay, 0.85, 1) * (1 - ramp(p.mean, 0, 0.1));
  const clock = Number.isFinite(time) ? time : 0;
  return 1 - on * (1 - lerp(BLINK.low, 1, (1 + Math.cos(clock * BLINK.rate)) / 2));
};

/** the stakes under the dice and the prize over the six, then all of them slid into two columns */
function drawPay(pen: Pen, st: Stage, p: Paced, time: number) {
  if (p.pay <= 0) return;
  const extra = FACES * COST - PRIZE;
  COLUMNS.forEach((x, i) => {
    for (let j = 0; j < COST; j += 1) {
      const a = underOf(p, i, j);
      if (a <= 0) continue;
      const k = i * COST + j;
      if (k >= FACES * COST - extra && p.mean > 0) continue;
      const hung: Point = [x, lerp(ROW_Y - ROW_SIDE / 2 - COIN.h, UNDER_Y - j * COIN.step, a)];
      const at = along(hung, costHome(k), stackOf(p, k));
      withAlpha(pen, a * (k >= FACES * COST - extra ? blinkOf(p, time) : 1), () => coin(pen, st, at[0], at[1], TWO));
    }
  });
  const six = COLUMNS[FACES - 1];
  for (let k = 0; k < PRIZE; k += 1) {
    const a = overOf(p, k);
    if (a <= 0) continue;
    const up: Point = [six, lerp(ROW_Y + ROW_SIDE / 2, OVER_Y + k * COIN.step, a)];
    const at = along(up, prizeHome(k), stackOf(p, k));
    withAlpha(pen, a, () => coin(pen, st, at[0], at[1], ONE));
  }
  withAlpha(pen, columnLabels(p), () => {
    sText(pen, st, String(FACES * COST), COST_X, COLUMN_LABEL, TWO, "center", SIZE);
    sText(pen, st, String(PRIZE), PRIZE_X, COLUMN_LABEL, ONE, "center", SIZE);
  });
}

/** the two lost coins split into six thirds, and each third goes under one die */
function drawThirds(pen: Pen, st: Stage, p: Paced) {
  if (p.mean <= 0) return;
  const extra = FACES * COST - PRIZE;
  const w = COIN.w / THIRDS;
  const open = openOf(p);
  for (let e = 0; e < extra; e += 1) {
    const home = costHome(FACES * COST - extra + e);
    for (let q = 0; q < THIRDS; q += 1) {
      const i = e * THIRDS + q;
      const cut: Point = [home[0] - COIN.w / 2 + (q + 0.5) * w + (q - 1) * SLICE_GAP * open, home[1]];
      const at = along(cut, [COLUMNS[i], SLICE_Y], sliceOf(p, i));
      coin(pen, st, at[0], at[1], TWO, w * lerp(1, 0.85, open));
    }
  }
  withAlpha(pen, ramp(p.mean, 0.85, 1), () => {
    for (const x of COLUMNS) sText(pen, st, gainText(PRIZE), x, SLICE_LABEL, TWO, "center", AXIS_SIZE);
  });
}

function ticksOf(span: Span): number[] {
  const size = span[1] - span[0];
  const step = TICKS.find((s) => size / s <= TICK_MOST) ?? TICKS[TICKS.length - 1];
  const out: number[] = [];
  for (let v = Math.ceil(span[0] / step) * step; v <= span[1]; v += step) out.push(v);
  return out;
}

function drawAxes(pen: Pen, st: Stage, view: View, zero: number, labels: number) {
  withAlpha(pen, zero, () => sLine(pen, st, [[PLOT.x0, yOf(view, 0)], [PLOT.x1, yOf(view, 0)]], FAINT, 1));
  withAlpha(pen, labels, () => {
    sText(pen, st, "0", PLOT.x0, TIME_Y, MUTED, "center", AXIS_SIZE);
    sText(pen, st, num(view.n), PLOT.x1, TIME_Y, MUTED, "center", AXIS_SIZE);
    for (const v of ticksOf(view.span)) sText(pen, st, signed(v).replace("+", ""), SCORE_X, yOf(view, v), MUTED, "right", AXIS_SIZE);
  });
}

/** draw inside the plot only, a little over its edges */
function clipped(pen: Pen, st: Stage, draw: () => void) {
  const ctx = pen.ctx;
  ctx.save();
  ctx.beginPath();
  ctx.rect(st.px(PLOT.x0 - CLIP_OVER), st.py(PLOT.y1 + CLIP_OVER), st.px(PLOT.x1 + CLIP_OVER) - st.px(PLOT.x0 - CLIP_OVER), st.py(PLOT.y0 - CLIP_OVER) - st.py(PLOT.y1 + CLIP_OVER));
  ctx.clip();
  draw();
  ctx.restore();
}

function pointsOf(view: View, rounds: number, score: (n: number) => number): Point[] {
  const pts: Point[] = [];
  const whole = Math.floor(rounds);
  for (let n = 0; n <= whole; n += 1) pts.push([xOf(view, n), yOf(view, score(n))]);
  if (rounds > whole) pts.push([xOf(view, rounds), yOf(view, score(rounds))]);
  return pts;
}

/** the one long game: drawn on the long step, dimmed under the dice, faded as the plot zooms into 20 rounds */
function drawLong(pen: Pen, st: Stage, p: Paced, view: View, labels: number) {
  const share = longShare(p);
  if (share <= 0) return;
  const alpha = p.short > 0 ? LINE_DIM * (1 - ramp(p.short, 0.15, 0.4)) : 1 - (1 - LINE_DIM) * ramp(p.six, 0, 0.3);
  const rounds = Math.min(view.n, LONG * share);
  withAlpha(pen, alpha, () => clipped(pen, st, () => sLine(pen, st, pointsOf(view, rounds, (n) => scoreOf(ONE_PLAYER, n)), ONE, SCORE_WEIGHT)));
  withAlpha(pen, labels * ramp(p.long, 0.9, 1), () => sText(pen, st, signed(scoreOf(ONE_PLAYER, LONG)), PLOT.x1, yOf(view, scoreOf(ONE_PLAYER, LONG)) - LABEL_DOWN, ONE, "right", AXIS_SIZE));
}

/** the twelve players, and on the last step eleven of them merged into the first */
function drawCrowd(pen: Pen, st: Stage, s: Scene) {
  const { p, view, prize } = s;
  const merge = mergeOf(p);
  const first = (n: number) => scoreOf(CROWD[0], n, prize);
  const lines = CROWD.flatMap((player, i) => {
    const rounds = roundsOf(i, p, s.count, s.press, view);
    if (rounds <= 0) return [];
    const score = (n: number) => (i === 0 ? first(n) : lerp(scoreOf(player, n, prize), first(n), merge));
    const done = p.drift > 0 || shortShare(i, p, s.press) >= 1;
    return [{ i, rounds, score, above: done && score(rounds) > 0 }];
  });
  // the lines above zero are drawn last, so their colour is not hidden under the others
  lines.sort((a, b) => Number(a.above) - Number(b.above) || b.i - a.i);
  clipped(pen, st, () => {
    for (const { i, rounds, score, above } of lines) {
      withAlpha(pen, i === 0 ? 1 : 1 - ramp(p.end, 0.55, 0.7), () => sLine(pen, st, pointsOf(view, rounds, score), above ? ONE : SKY, i === 0 && p.end > 0 ? SCORE_WEIGHT : LINES_WEIGHT));
    }
  });
}

/** the expected score, a dashed straight line of slope the expected gain, with that slope on the last step */
function drawMean(pen: Pen, st: Stage, p: Paced, view: View, prize: number) {
  const a = dashOf(p);
  if (a <= 0) return;
  const e = prize / FACES - COST;
  withAlpha(pen, a, () =>
    clipped(pen, st, () => {
      pen.ctx.setLineDash(DASH);
      sLine(pen, st, [[xOf(view, 0), yOf(view, 0)], [xOf(view, view.n), yOf(view, e * view.n)]], INK, MEAN_WEIGHT);
      pen.ctx.setLineDash([]);
    }),
  );
  const at = Math.min(PLOT.y1, Math.max(PLOT.y0, yOf(view, e * view.n)));
  // a falling line passes above the space left of its end, so the slope is written under the end there
  const under = e < 0 && at - LABEL_DOWN - SIZE > PLOT.y0;
  withAlpha(pen, slopeOf(p), () => sText(pen, st, L("{{v}} a round", { v: gainText(prize) }), PLOT.x1, under ? at - LABEL_DOWN : at + LABEL_DOWN, INK, "right", SIZE));
}

export function draw(pen: Pen, data: Data, fade: Fade, set: Set, t: number, playing?: boolean): void {
  const st = stageOf(pen);
  const s = sceneOf(data, set, fade, Math.max(0, t), playing);
  const { p, view, time } = s;
  const axes = axesOf(p);
  const labels = axes * Math.max(1 - ramp(p.six, 0, 0.3), ramp(p.short, 0, 0.3));
  if (axes > 0) drawAxes(pen, st, view, axes * lerp(1, LINE_DIM, dimOf(p)), labels);
  if (p.short < 1) drawLong(pen, st, p, view, labels);
  if (p.long < 1) drawRules(pen, st, p, time);
  drawDie(pen, st, p, time);
  const gather: Point = [PLOT.x0, yOf(SHORT_VIEW, 0)];
  shrunk(pen, st, gather, 1 - gatherOf(p), () => {
    drawRow(pen, st, p);
    drawPay(pen, st, p, time);
    drawThirds(pen, st, p);
  });
  drawCrowd(pen, st, s);
  drawMean(pen, st, p, view, s.prize);
}
