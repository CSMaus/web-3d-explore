import type { Pen } from "@/components/Plot";
import { GROUND, INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { L } from "@/lib/lang";
import { toned } from "@/lib/panes";
import { num } from "@/lib/storyline";
import { lerp, ramp, sBox, sDot, sLine, sRing, sText, stageOf, withAlpha } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import type { Fade, Set, Top } from "@/storylines/probability/ruin";
import { expectedBets, playRuin, reachChance, rngFrom } from "@/systems/probability";

type Point = [number, number];
type Kind = "fair" | "unfair";
type Game = { path: number[]; won: boolean };
type Paced = Fade;
type Key = keyof Fade;
type Fan = { at: number; front: number; old: number; longest: number };
type View = { p: Paced; c: number; fair: Fan; unfair: Fan; span: number; time: number };

export type Values = { fair: number; unfair: number; p: number };
export type Data = { values: Values };

const START = 10;
const GOAL = 20;
const BET = 1;
const FAIR = 0.5;
export const TILT = 0.49;
export const GAMES = 100;
const BATCHES = 10;
export const MOST_PLAYED = BATCHES - 1;
// the seed of batch 0 of each coin; batch b takes the next seed
const SEED = 81;
const OF = 100;
const ROUND_TO = 10;
const COIN_LEAST = 0.4;
const COIN_MOST = 0.6;
const MINUS = "−";

export const DEFAULTS: Values = { fair: 0, unfair: 0, p: 0.45 };

// the length of a game the text names, rounded to tens: about 100 tosses
export const SHORT = Math.round(expectedBets(START, GOAL, TILT) / ROUND_TO) * ROUND_TO;
const DRIFT = 2 * TILT - 1;

// an eased fade lands when it is this close to its aim (lib/storyline approach)
const LAND = 0.002;
const KEYS: Key[] = ["fair", "hundred", "tilt", "push", "result", "bold", "slide", "end"];

const PLOT = { x0: 12, x1: 68, y0: 10, y1: 64 };
const LEVEL_X = 10;
const TOSS_Y = 6.5;
const SIZE = 2.2;
const SHARE_SIZE = 2.2;
const UNDER_SIZE = 2;
const SINGLE = { cx: 84, half: 6 };
const BOLD_SLOT = { cx: 77, half: 5 };
const SMALL_SLOT = { cx: 91, half: 5 };
const UNDER_Y = PLOT.y1 + 3;
const THIN_HALF = 0.4;
const COIN = { x: 24, y: 52, r: 6 };
const GAP = 1.5;
const HEAD = { w: 1, h: 1.6 };
const WALL_WEIGHT = 2.5;
const FLASH_WEIGHT = 3;
const LINE_WEIGHT = 1;
const ONE_WEIGHT = 2;
const ARROW_WEIGHT = 2;
const DASH = [4, 3];
const DASH_WEIGHT = 1.8;
const LINES_ALPHA = 0.6;
const DIM = 0.3;
const DOT_R = 4;
const HIT_R = 3;
const RING_GROW = 5;
const COIN_TEXT = 0.45;
const COIN_LABELS = 0.6;

// the clock of the first step, in seconds: the walls grow, the line runs, the wall it meets flashes
const GROW = { from: 0.1, to: 0.4 };
const DRAW = { from: 0.4, to: 1.4 };
const FLASH = { from: 1.4, to: 2 };
// a press of a button or a move of the slider, in seconds
const RUN = 1.2;
const OLD = 0.3;
const STRETCH = 0.4;
const MOVE = 0.45;

/** an eased fade read back as the share of its time passed, so steps inside one entry keep an even pace */
const paced = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : Math.min(1, Math.log(1 - v) / Math.log(LAND)));

const FULL_P: Paced = { fair: 1, hundred: 1, tilt: 1, push: 1, result: 1, bold: 1, slide: 1, end: 1 };

function pacedOf(fade?: Fade): Paced {
  if (!fade) return FULL_P;
  return Object.fromEntries(KEYS.map((k) => [k, paced(fade[k])])) as Paced;
}

/** the parts as they stand on the step named by a top line: the parts of later steps are not counted */
function upTo(p: Paced, top: Top): Paced {
  const last = KEYS.findIndex((k) => k === top);
  return Object.fromEntries(KEYS.map((k, i) => [k, i <= last ? p[k] : 0])) as Paced;
}

/** 100 games a batch for each coin, every batch from its own seed */
function playAll(p: number): Game[][] {
  return Array.from({ length: BATCHES }, (_, b) => {
    const rng = rngFrom(SEED + b);
    return Array.from({ length: GAMES }, () => {
      const g = playRuin(START, GOAL, p, rng, true);
      return { path: g.path, won: g.won };
    });
  });
}

const PLAYED: Record<Kind, Game[][]> = { fair: playAll(FAIR), unfair: playAll(TILT) };
const tossesOf = (g: Game) => g.path.length - 1;
const LONGEST: Record<Kind, number[]> = {
  fair: PLAYED.fair.map((b) => Math.max(...b.map(tossesOf))),
  unfair: PLAYED.unfair.map((b) => Math.max(...b.map(tossesOf))),
};
const wonOf = (b: Game[]) => b.filter((g) => g.won).length;
const BEFORE: Record<Kind, number[]> = {
  fair: PLAYED.fair.map((_, b) => PLAYED.fair.slice(0, b).reduce((s, x) => s + wonOf(x), 0)),
  unfair: PLAYED.unfair.map((_, b) => PLAYED.unfair.slice(0, b).reduce((s, x) => s + wonOf(x), 0)),
};

// the one fair game of the first step and the one unfair game of the push step: the first game of batch 0
const ONE_FAIR = PLAYED.fair[0][0];
const ONE_UNFAIR = PLAYED.unfair[0][0];
export const FIRST_TOSSES = { fair: tossesOf(ONE_FAIR), unfair: tossesOf(ONE_UNFAIR) };

/** the games of all batches up to and including batch b that reached the goal */
export function wonUpTo(kind: Kind, b: number): number {
  return BEFORE[kind][b] + wonOf(PLAYED[kind][b]);
}

/** the tosses of the longest game of a batch: every line of the batch ends at a wall by then */
export function longest(kind: Kind, b: number): number {
  return LONGEST[kind][b];
}

/** the end of every game of a batch: true when it stopped at a wall */
export function atWalls(kind: Kind, b: number): boolean {
  return PLAYED[kind][b].every((g) => {
    const last = g.path[g.path.length - 1];
    return last === 0 || last === GOAL;
  });
}

export function build(values: Values): Data {
  return { values };
}

export function canPlay(values: Values, kind: Kind): boolean {
  return values[kind] < MOST_PLAYED;
}

export function playMore(values: Values, kind: Kind): Values {
  return { ...values, [kind]: Math.min(MOST_PLAYED, values[kind] + 1) };
}

export function setCoin(values: Values, p: number): Values {
  return { ...values, p: Math.max(COIN_LEAST, Math.min(COIN_MOST, Math.round(p * OF) / OF)) };
}

export function applyAct(set: Set): Set {
  return set;
}

/** the games played and the reader's coin stay from step to step */
export function onStep(values: Values): Values {
  return values;
}

/** the clock from the start of the story; a stopped clock at zero shows the first step whole */
function clockOf(t?: number, playing?: boolean): number {
  return t === undefined || (playing === false && t === 0) ? Infinity : t;
}

// a press of a button or a move of the slider as last seen, and the clock time of its last change
type Track = { count: number; from: number; at: number };
const fairRun: Track = { count: 0, from: 0, at: -Infinity };
const unfairRun: Track = { count: 0, from: 0, at: -Infinity };
const moved: Track = { count: DEFAULTS.p, from: DEFAULTS.p, at: -Infinity };

function trackOf(track: Track, count: number, t?: number, playing?: boolean): { from: number; to: number; age: number } {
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

const fairArrowOf = (p: Paced) => ramp(p.fair, 0.3, 0.6) * (1 - ramp(p.hundred, 0, 0.25));
const fairMorphOf = (p: Paced) => ramp(p.fair, 0.6, 0.85);
const fairLabelOf = (p: Paced) => ramp(p.fair, 0.85, 1);
const dimOf = (p: Paced) => ramp(p.tilt, 0, 0.35) * (1 - ramp(p.result, 0.8, 1));
const coinInOf = (p: Paced) => ramp(p.tilt, 0.35, 0.7) * (1 - ramp(p.push, 0, 0.25)) + ramp(p.slide, 0.35, 0.6) * (1 - ramp(p.end, 0, 0.25));
const pushFrontOf = (p: Paced) => SHORT * ramp(p.push, 0.25, 0.9);
const boldArrowOf = (p: Paced) => ramp(p.bold, 0.3, 0.55) * (1 - ramp(p.slide, 0.2, 0.4));
const boldMorphOf = (p: Paced) => ramp(p.bold, 0.55, 0.85) * (1 - ramp(p.slide, 0, 0.25));
const asideOf = (p: Paced) => ramp(p.bold, 0.45, 0.7) * (1 - ramp(p.slide, 0, 0.35));
const underOf = (p: Paced) => ramp(p.bold, 0.8, 1) * (1 - ramp(p.slide, 0, 0.2));
const fairCountOf = (p: Paced) => ramp(p.hundred, 0.2, 0.4) * (1 - ramp(p.tilt, 0, 0.35));
const unfairCountOf = (p: Paced) => ramp(p.result, 0.15, 0.35) * (1 - ramp(p.bold, 0, 0.3));

/** the coin shown: fair, then 49 in 100, then the reader's coin on the slide step, then 49 in 100 again */
function coinOf(p: Paced, values: Values, t?: number, playing?: boolean): number {
  const m = trackOf(moved, values.p, t, playing);
  const reader = lerp(m.from, m.to, ramp(m.age, 0, MOVE));
  let c = lerp(FAIR, TILT, ramp(p.tilt, 0.7, 1));
  c = lerp(c, reader, ramp(p.slide, 0.6, 1));
  return lerp(c, TILT, ramp(p.end, 0, 0.4));
}

/** the newest batch of a coin as far as it has run: on entering its step, or since the last press of its button */
function fanOf(kind: Kind, p: Paced, values: Values, t?: number, playing?: boolean): Fan {
  const run = trackOf(kind === "fair" ? fairRun : unfairRun, values[kind], t, playing);
  const own = LONGEST[kind][run.to];
  const entry = kind === "fair" ? ramp(p.hundred, 0.2, 1) * (1 - ramp(p.tilt, 0, 0.35)) : ramp(p.result, 0.15, 1) * (1 - ramp(p.bold, 0, 0.3)) + ramp(p.end, 0.25, 1);
  const pressing = kind === "fair" ? p.hundred >= 1 && p.tilt <= 0 : p.result >= 1 && p.bold <= 0;
  if (run.from === run.to || !pressing) return { at: run.to, front: own * entry, old: 0, longest: own };
  return {
    at: run.to,
    front: own * ramp(run.age, 0, RUN),
    old: 1 - ramp(run.age, 0, OLD),
    longest: lerp(LONGEST[kind][run.from], own, ramp(run.age, 0, STRETCH)),
  };
}

function spanOf(p: Paced, fair: Fan, unfair: Fan): number {
  let s = lerp(SHORT, fair.longest, ramp(p.hundred, 0.2, 0.5));
  s = lerp(s, SHORT, ramp(p.tilt, 0, 0.35));
  s = lerp(s, unfair.longest, ramp(p.result, 0.15, 0.45));
  s = lerp(s, SHORT, ramp(p.bold, 0, 0.3));
  return lerp(s, unfair.longest, ramp(p.end, 0.25, 0.55));
}

function viewOf(p: Paced, values: Values, t?: number, playing?: boolean): View {
  const fair = fanOf("fair", p, values, t, playing);
  const unfair = fanOf("unfair", p, values, t, playing);
  return { p, c: coinOf(p, values, t, playing), fair, unfair, span: spanOf(p, fair, unfair), time: clockOf(t, playing) };
}

/** the games finished so far, over all batches up to the newest, and those of them that reached the goal */
function tally(kind: Kind, fan: Fan): { games: number; won: number } {
  let games = fan.at * GAMES;
  let won = BEFORE[kind][fan.at];
  for (const g of PLAYED[kind][fan.at]) {
    if (tossesOf(g) > fan.front) continue;
    games += 1;
    if (g.won) won += 1;
  }
  return { games, won };
}

/** the chance of reaching the goal shown by the column: 1 in 2, then the tilted coin's, then the coin shown */
function columnReach(v: View): number {
  if (v.p.slide > 0) return reachChance(START, GOAL, v.c);
  return lerp(reachChance(START, GOAL, FAIR), reachChance(START, GOAL, TILT), ramp(v.p.result, 0.8, 1));
}

const share = (x: number) => `${Math.round(x * OF)}/${OF}`;

export function topLine(top: Top, data: Data, _set: Set, fade?: Fade, t?: number, playing?: boolean): string {
  const v = viewOf(upTo(pacedOf(fade), top), data.values, t, playing);
  const p = v.p;
  switch (top) {
    case "walls":
      return L("Start: {{s}}. Bet: {{b}}. Walls: {{g}} and {{z}}", { s: START, b: BET, g: GOAL, z: 0 });
    case "fair": {
      const f = fairArrowOf(p);
      const up = Math.round((GOAL - START) * f);
      const down = Math.round(START * f);
      if (fairLabelOf(p) < 0.5) return L("Up {{a}}, down {{b}}", { a: up, b: down });
      return L("Up {{a}}, down {{b}}. Goal: {{k}} in {{n}}", { a: up, b: down, k: 1, n: Math.round(1 / reachChance(START, GOAL, FAIR)) });
    }
    case "hundred":
    case "result": {
      const s = tally(top === "hundred" ? "fair" : "unfair", top === "hundred" ? v.fair : v.unfair);
      return L("Games: {{n}}. Reached {{g}}: {{k}}", { n: num(s.games), g: GOAL, k: num(s.won) });
    }
    case "tilt": {
      const w = Math.round(v.c * OF);
      return L("Wins: {{a}} in {{n}}. Loses: {{b}} in {{n}}", { a: w, b: OF - w, n: OF });
    }
    case "push": {
      const front = pushFrontOf(p);
      const k = Math.floor(Math.min(front, FIRST_TOSSES.unfair));
      const d = `${MINUS}1/${Math.round(-1 / DRIFT)}`;
      if (front < SHORT) return L("Toss: {{k}}. Each: {{d}}", { k, d });
      return L("Toss: {{k}}. Each: {{d}}. Game: {{g}}", { k, d, g: `${MINUS}${Math.round(-DRIFT * SHORT)}` });
    }
    case "bold": {
      if (boldMorphOf(p) < 1) return L("Bet {{n}}", { n: START });
      if (underOf(p) < 0.5) return L("Bet {{a}}: {{p}}", { a: START, p: share(TILT) });
      return L("Bet {{a}}: {{p}}. Bet {{b}}: {{q}}", { a: START, p: share(TILT), b: BET, q: share(reachChance(START, GOAL, TILT)) });
    }
    case "slide":
      return L("Wins: {{a}} in {{n}}. Goal: {{k}} in {{n}}", { a: Math.round(v.c * OF), k: Math.round(reachChance(START, GOAL, v.c) * OF), n: OF });
  }
}

const xOf = (span: number, n: number) => PLOT.x0 + ((PLOT.x1 - PLOT.x0) * n) / span;
const yOf = (coins: number) => PLOT.y0 + ((PLOT.y1 - PLOT.y0) * coins) / GOAL;
const DOT_Y = yOf(START);

/** a game's coins at a toss that may be a fraction: the step to the next toss drawn part of the way */
function scoreAt(path: number[], n: number): number {
  const k = Math.floor(n);
  if (k >= path.length - 1) return path[path.length - 1];
  return lerp(path[k], path[k + 1], n - k);
}

function wayOf(span: number, path: number[], front: number): Point[] {
  const end = Math.min(front, path.length - 1);
  const pts: Point[] = [[xOf(span, 0), yOf(path[0])]];
  for (let n = 1; n < end; n += 1) pts.push([xOf(span, n), yOf(path[n])]);
  pts.push([xOf(span, end), yOf(scoreAt(path, end))]);
  return pts;
}

function drawAxis(pen: Pen, st: Stage, span: number) {
  sText(pen, st, String(GOAL), LEVEL_X, PLOT.y1, MUTED, "right", SIZE);
  sText(pen, st, String(START), LEVEL_X, DOT_Y, MUTED, "right", SIZE);
  sText(pen, st, "0", LEVEL_X, PLOT.y0, MUTED, "right", SIZE);
  sText(pen, st, "0", PLOT.x0, TOSS_Y, MUTED, "center", SIZE);
  sText(pen, st, num(Math.round(span)), PLOT.x1, TOSS_Y, MUTED, "center", SIZE);
}

/** the goal wall above and the ruin wall below; on the first step they grow from the middle and the goal wall flashes */
function drawWalls(pen: Pen, st: Stage, v: View) {
  const first = v.p.fair <= 0;
  const grow = first ? ramp(v.time, GROW.from, GROW.to) : 1;
  const flash = first ? Math.sin(Math.PI * ramp(v.time, FLASH.from, FLASH.to)) : 0;
  const mid = (PLOT.x0 + PLOT.x1) / 2;
  const half = ((PLOT.x1 - PLOT.x0) / 2) * grow;
  const hit = ONE_FAIR.path[ONE_FAIR.path.length - 1] === GOAL;
  sLine(pen, st, [[mid - half, PLOT.y1], [mid + half, PLOT.y1]], ONE, WALL_WEIGHT + (hit ? FLASH_WEIGHT * flash : 0));
  sLine(pen, st, [[mid - half, PLOT.y0], [mid + half, PLOT.y0]], TWO, WALL_WEIGHT + (hit ? 0 : FLASH_WEIGHT * flash));
  if (flash > 0) {
    const end = tossesOf(ONE_FAIR);
    const r = ramp(v.time, FLASH.from, FLASH.to);
    withAlpha(pen, 1 - r, () => sRing(pen, st, xOf(v.span, end), yOf(ONE_FAIR.path[end]), 1 + RING_GROW * r, hit ? ONE : TWO, ARROW_WEIGHT));
  }
}

/** the one fair game of the first step: it runs from the dot to a wall, and runs back into the dot on the next step */
function drawFirst(pen: Pen, st: Stage, v: View) {
  const len = tossesOf(ONE_FAIR);
  const front = v.p.fair > 0 ? len * (1 - ramp(v.p.fair, 0, 0.3)) : len * ramp(v.time, DRAW.from, DRAW.to);
  if (front <= 0) return;
  sLine(pen, st, wayOf(v.span, ONE_FAIR.path, front), INK, ONE_WEIGHT);
  if (front >= len) sDot(pen, st, xOf(v.span, len), yOf(ONE_FAIR.path[len]), HIT_R, INK);
}

/** arrows from the dot to both walls, with their labels */
function drawArrows(pen: Pen, st: Stage, f: number, up: string, down: string) {
  if (f <= 0) return;
  const x = PLOT.x0;
  const tips: [number, string, string][] = [[lerp(DOT_Y, PLOT.y1, f), ONE, up], [lerp(DOT_Y, PLOT.y0, f), TWO, down]];
  for (const [tip, colour, label] of tips) {
    const back = tip > DOT_Y ? -HEAD.h : HEAD.h;
    sLine(pen, st, [[x, DOT_Y], [x, tip]], colour, ARROW_WEIGHT);
    sLine(pen, st, [[x - HEAD.w, tip + back], [x, tip], [x + HEAD.w, tip + back]], colour, ARROW_WEIGHT);
    withAlpha(pen, ramp(f, 0.6, 1), () => sText(pen, st, label, x + GAP, (DOT_Y + tip) / 2, colour, "left", SIZE));
  }
}

/** a column of chances: the share that reaches the goal on top, the rest below; its label in the top part */
function drawColumn(pen: Pen, st: Stage, cx: number, half: number, reach: number, alpha: number, label: string, shown: number) {
  const split = lerp(PLOT.y0, PLOT.y1, 1 - reach);
  withAlpha(pen, alpha, () => {
    sBox(pen, st, cx - half, PLOT.y0, cx + half, split, TWO);
    sBox(pen, st, cx - half, split, cx + half, PLOT.y1, ONE);
  });
  withAlpha(pen, shown, () => sText(pen, st, label, cx, (split + PLOT.y1) / 2, GROUND, "center", SHARE_SIZE));
}

/** the column of the many small bets; and on the bold step the column of one bet of all coins beside it */
function drawColumns(pen: Pen, st: Stage, v: View) {
  const morph = fairMorphOf(v.p);
  if (morph <= 0) return;
  const aside = asideOf(v.p);
  const cx = lerp(PLOT.x0, lerp(SINGLE.cx, SMALL_SLOT.cx, aside), morph);
  const half = lerp(THIN_HALF, lerp(SINGLE.half, SMALL_SLOT.half, aside), morph);
  const reach = columnReach(v);
  const dim = dimOf(v.p);
  const label = v.p.tilt <= 0 ? `1/${Math.round(1 / reachChance(START, GOAL, FAIR))}` : aside > 0 ? String(Math.round(reach * OF)) : share(reach);
  drawColumn(pen, st, cx, half, reach, lerp(1, DIM, dim), label, fairLabelOf(v.p) * (1 - dim));
  const bold = boldMorphOf(v.p);
  if (bold > 0) drawColumn(pen, st, lerp(PLOT.x0, BOLD_SLOT.cx, bold), lerp(THIN_HALF, BOLD_SLOT.half, bold), lerp(0.5, TILT, bold), 1, String(Math.round(TILT * OF)), ramp(bold, 0.7, 1));
  const under = underOf(v.p);
  withAlpha(pen, under, () => {
    sText(pen, st, L("Bet {{n}}", { n: START }), BOLD_SLOT.cx, UNDER_Y, MUTED, "center", UNDER_SIZE);
    sText(pen, st, L("Bet {{n}}", { n: BET }), SMALL_SLOT.cx, UNDER_Y, MUTED, "center", UNDER_SIZE);
  });
}

/** one batch of 100 games, each line up to the toss `front`; a running line is plain, a finished one takes its wall's colour */
function drawBatch(pen: Pen, st: Stage, span: number, kind: Kind, at: number, front: number, alpha: number) {
  if (front <= 0 || alpha <= 0) return;
  const ctx = pen.ctx;
  const games = PLAYED[kind][at];
  const groups: [string, (g: Game) => boolean][] = [
    [SKY, (g) => tossesOf(g) > front],
    [ONE, (g) => tossesOf(g) <= front && g.won],
    [TWO, (g) => tossesOf(g) <= front && !g.won],
  ];
  withAlpha(pen, alpha * LINES_ALPHA, () => {
    for (const [colour, keep] of groups) {
      ctx.strokeStyle = toned(colour);
      ctx.lineWidth = LINE_WEIGHT;
      ctx.beginPath();
      for (const g of games) {
        if (!keep(g)) continue;
        const pts = wayOf(span, g.path, front);
        ctx.moveTo(st.px(pts[0][0]), st.py(pts[0][1]));
        for (let i = 1; i < pts.length; i += 1) ctx.lineTo(st.px(pts[i][0]), st.py(pts[i][1]));
      }
      ctx.stroke();
    }
  });
}

/** the newest batch of a coin with the batch before it fading under it after a press */
function drawFan(pen: Pen, st: Stage, v: View, kind: Kind) {
  const fan = kind === "fair" ? v.fair : v.unfair;
  if (fan.old > 0 && fan.at > 0) drawBatch(pen, st, v.span, kind, fan.at - 1, LONGEST[kind][fan.at - 1], fan.old);
  drawBatch(pen, st, v.span, kind, fan.at, fan.front, 1);
}

/** the games finished at each wall so far, beside the right end of the wall */
function drawCounts(pen: Pen, st: Stage, kind: Kind, fan: Fan, alpha: number) {
  if (alpha <= 0) return;
  const s = tally(kind, fan);
  withAlpha(pen, alpha, () => {
    sText(pen, st, num(s.won), PLOT.x1 + GAP, PLOT.y1, ONE, "left", SIZE);
    sText(pen, st, num(s.games - s.won), PLOT.x1 + GAP, PLOT.y0, TWO, "left", SIZE);
  });
}

/** the one unfair game of the push step, run toss by toss */
function drawPush(pen: Pen, st: Stage, v: View) {
  const front = pushFrontOf(v.p);
  const shown = 1 - ramp(v.p.result, 0, 0.2);
  if (front <= 0 || shown <= 0) return;
  withAlpha(pen, shown, () => sLine(pen, st, wayOf(v.span, ONE_UNFAIR.path, front), INK, ONE_WEIGHT));
}

/** how far the dashed line of the average coins reaches, in tosses */
function dashOf(v: View): number {
  const p = v.p;
  let d = pushFrontOf(p);
  if (p.result > 0) d = v.span;
  if (p.bold > 0) d = v.span * (1 - ramp(p.bold, 0, 0.3));
  if (p.slide > 0) d = SHORT * ramp(p.slide, 0.35, 0.6);
  if (p.end > 0) d = v.span;
  return d;
}

/** the straight dashed line of the average coins: from 10, down by the coin's tilt each toss, until a wall */
function drawDash(pen: Pen, st: Stage, v: View) {
  const d = dashOf(v);
  if (d <= 0) return;
  const drift = 2 * v.c - 1;
  const wall = drift < 0 ? START / -drift : drift > 0 ? (GOAL - START) / drift : Infinity;
  const end = Math.min(d, wall);
  pen.ctx.setLineDash(DASH);
  sLine(pen, st, [[xOf(v.span, 0), DOT_Y], [xOf(v.span, end), yOf(START + drift * end)]], INK, DASH_WEIGHT);
  pen.ctx.setLineDash([]);
  const label = ramp(v.p.push, 0.85, 1) * (1 - ramp(v.p.result, 0, 0.2));
  withAlpha(pen, label, () => sText(pen, st, String(Math.round(START + DRIFT * SHORT)), xOf(v.span, SHORT) + GAP, yOf(START + DRIFT * SHORT), INK, "left", SIZE));
}

/** the coin above the dot: its share of winning tosses on top, of losing ones below */
function drawCoin(pen: Pen, st: Stage, v: View) {
  const g = Math.min(1, coinInOf(v.p));
  if (g <= 0) return;
  const cx = lerp(PLOT.x0, COIN.x, g);
  const cy = lerp(DOT_Y, COIN.y, g);
  const r = COIN.r * g * st.unit;
  const up = -Math.PI / 2;
  const half = Math.PI * v.c;
  const ctx = pen.ctx;
  const parts: [number, number, string][] = [[up - half, up + half, ONE], [up + half, up - half + 2 * Math.PI, TWO]];
  for (const [a, b, colour] of parts) {
    ctx.beginPath();
    ctx.moveTo(st.px(cx), st.py(cy));
    ctx.arc(st.px(cx), st.py(cy), r, a, b);
    ctx.closePath();
    ctx.fillStyle = toned(colour);
    ctx.fill();
  }
  const w = Math.round(v.c * OF);
  withAlpha(pen, ramp(g, COIN_LABELS, 1), () => {
    sText(pen, st, String(w), cx, cy + COIN.r * COIN_TEXT, GROUND, "center", SIZE);
    sText(pen, st, String(OF - w), cx, cy - COIN.r * COIN_TEXT, GROUND, "center", SIZE);
  });
}

export function draw(pen: Pen, data: Data, fade: Fade, _set: Set, t: number, playing?: boolean): void {
  const st = stageOf(pen);
  const v = viewOf(pacedOf(fade), data.values, Math.max(0, t), playing);
  const p = v.p;

  drawAxis(pen, st, v.span);
  drawColumns(pen, st, v);
  drawFan(pen, st, v, "fair");
  drawFan(pen, st, v, "unfair");
  drawWalls(pen, st, v);
  drawFirst(pen, st, v);
  drawPush(pen, st, v);
  drawDash(pen, st, v);
  drawArrows(pen, st, fairArrowOf(p), String(GOAL - START), String(START));
  drawArrows(pen, st, boldArrowOf(p), `+${START}`, `${MINUS}${START}`);
  drawCoin(pen, st, v);
  sDot(pen, st, PLOT.x0, DOT_Y, DOT_R, INK);
  drawCounts(pen, st, "fair", v.fair, fairCountOf(p));
  drawCounts(pen, st, "unfair", v.unfair, unfairCountOf(p));
}
