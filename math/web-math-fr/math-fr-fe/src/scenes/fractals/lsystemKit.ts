import { sFrame, sLine } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import { drawArrow } from "@/scenes/stage/arrow";
import { frameBox } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { numberOf } from "@/scenes/stage/items";
import { fitFigure, heightOf, lineMark, nameGap } from "@/scenes/stage/measure";
import { drawText, half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Box, Sheet } from "@/scenes/stage/sheet";
import { sizeOf } from "@/scenes/stage/type";
import type { Ctx, CustomItem, Items, NumberItem, Read } from "@/scenes/stage/types";
import { LSYS_PRESETS, expand, parseRules, penAfter, turtle } from "@/systems/lsystem";

/**
 * the parts of the page on rewriting systems that both halves of the chapter use: the words of the chapter (made by `expand` and read by `turtle` of
 * `src/systems/lsystem.ts`, never by a rewriting or a pen of this page), a word set in letters with a lit letter and with dots in the middle of a long one, the pen that
 * reads a word with its arrow of direction, a counter with its label, and the frames of the field. the signs in the rules are those of the rules field of the experiment
 * under the story, taken from its presets
 */

// --- the words of the chapter ---

const MOST_LETTERS = 1_000_000;
const NO_JITTER = () => 0;

/** the words of a system: its starting word, then the word after each pass up to `passes` */
export function wordsOf(axiom: string, rulesText: string, passes: number): string[] {
  const rules = parseRules(rulesText);
  return Array.from({ length: passes + 1 }, (_, k) => expand(axiom, rules, k, MOST_LETTERS).word);
}

/** the rules of the thread of the alga, in the form of the rules field of the experiment */
export const ALGA_RULES = "A = AB\nB = A";
export const ALGA_PASSES = 5;
export const ALGA_WORDS: string[] = wordsOf("A", ALGA_RULES, ALGA_PASSES);

/** the Koch curve and the snowflake as the experiment has them: the same letters, the same signs, the same angle */
export const KOCH = LSYS_PRESETS["Koch curve"];
export const SNOWFLAKE = LSYS_PRESETS["Koch snowflake"];
export const KOCH_PASSES = 3;
export const KOCH_WORDS: string[] = wordsOf(KOCH.axiom, KOCH.rules, KOCH_PASSES);
export const SNOW_WORDS: string[] = wordsOf(SNOWFLAKE.axiom, SNOWFLAKE.rules, KOCH_PASSES);
/** the right-hand side of the rule of a letter, from a rules text */
export const ruleOf = (rulesText: string, letter: string): string => parseRules(rulesText)[letter] ?? "";

/** how many letters of a kind a word has */
export const countOf = (text: string, letter: string): number => [...text].filter((c) => c === letter).length;

/** the pass a drawn value stands at, kept to the words there are */
export const passOf = (value: number, last: number): number => Math.max(0, Math.min(last, Math.round(value)));

// --- the field ---

export type Where = { wide: Frame; narrow: Frame };
/** the box of an area of the field on this sheet's stage */
export const boxOf = (s: Sheet, where: Where): Box => frameBox(s.narrow, s.narrow ? where.narrow : where.wide);
/** one of two values, by the stage of the sheet */
export const byStage = <T>(s: Sheet, wide: T, narrow: T): T => (s.narrow ? narrow : wide);

// --- a word with a lit letter ---

/** the kinds of letter get colours: a function from a letter to its colour, read when the letter is drawn */
export type Tint = (letter: string) => string;
export const INK_TINT: Tint = () => ROLE_TONES.ink();
/** the two kinds of cell of the alga: A in the colour of the figure, B in the colour of the comparison */
export const KIND_TINT: Tint = (letter) => (letter === "A" ? ROLE_TONES.one() : letter === "B" ? ROLE_TONES.sky() : ROLE_TONES.ink());

/** the width one letter takes, in heights of the text: the letters of the monospace font stand a little apart */
export const PITCH = 0.72;
// half the height of the frame round a lit letter, in heights of the text, and the clear room a word keeps over and under its letters
const FRAME_HALF = 0.7;
const ROOM_HALF = 0.6;
const LEAST_LETTERS = 5;
const DOTS = "…";

/** about how wide a word of this many letters is on this sheet's stage, in stage units */
export const wordWidth = (s: Sheet, letters: number): number => letters * PITCH * heightOf(s, "main");

/** the letters of a word as they stand in a room: all of them, or the first ones, three dots and the last ones; `index` is the place a letter of the word has in them, -1 when it is cut out */
export function shownOf(text: string, room: number, pitch: number): { letters: string[]; index: (i: number) => number } {
  const fits = Math.max(LEAST_LETTERS, Math.floor(room / pitch));
  if (text.length <= fits) return { letters: [...text], index: (i) => i };
  const keep = fits - 1;
  const [head, tail] = [Math.ceil(keep / 2), Math.floor(keep / 2)];
  const from = text.length - tail;
  return {
    letters: [...text.slice(0, head), DOTS, ...text.slice(from)],
    index: (i) => (i < head ? i : i >= from ? head + 1 + (i - from) : -1),
  };
}

export type WordProps = "x" | "y" | "w" | "pass" | "from" | "to";

// the weight of the frame round a lit letter
const LIT_WEIGHT = 1.5;

/** the outline of a frame as a mark that declares its line */
export const frameMark = (x0: number, y0: number, x1: number, y1: number, st: Pick<Stage, "unit">): Mark => ({ pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], r: LIT_WEIGHT / 2 / st.unit });

/** the frames round the lit letters of a word that are in sight, as corners: each is one letter wide */
function litFrames(p: Record<WordProps, number>, shown: { index: (i: number) => number }, left: number, pitch: number, size: number): [number, number, number, number][] {
  if (p.from < 0 || p.to < p.from) return [];
  const out: [number, number, number, number][] = [];
  for (let i = Math.round(p.from); i <= Math.round(p.to); i += 1) {
    const at = shown.index(i);
    if (at >= 0) out.push([left + (at - 0.5) * pitch, p.y - size * FRAME_HALF, left + (at + 0.5) * pitch, p.y + size * FRAME_HALF]);
  }
  return out;
}

const WORD_ITEMS = new Map<string, CustomItem<WordProps>>();

/**
 * the word of the pass `pass` of a list of words, centred at (`x`, `y`) in the room `w`: a word that is longer than the room has three dots in its middle. the letters
 * `from` to `to` (both -1 for none) are in a frame, which tells them from the rest without a colour. `tint` gives each letter its colour
 */
export function wordItem(key: string, words: readonly string[], tint: Tint = INK_TINT): CustomItem<WordProps> {
  const known = WORD_ITEMS.get(key);
  if (known) return known;
  const textOf = (p: Record<WordProps, number>): string => words[passOf(p.pass, words.length - 1)];
  const item: CustomItem<WordProps> = {
    kind: "custom",
    props: ["x", "y", "w", "pass", "from", "to"],
    defaults: { pass: 0, from: -1, to: -1 },
    draw: ({ pen, st }: Ctx, p: Record<WordProps, number>) => {
      const [size, pitch] = [sizeOf(st, "main"), PITCH * sizeOf(st, "main")];
      const shown = shownOf(textOf(p), p.w, pitch);
      const left = p.x - ((shown.letters.length - 1) * pitch) / 2;
      shown.letters.forEach((letter, i) => drawText(pen, st, letter, left + i * pitch, p.y, tint(letter), "center", size));
      for (const [x0, y0, x1, y1] of litFrames(p, shown, left, pitch, size)) sFrame(pen, st, x0, y0, x1, y1, ROLE_TONES.two(), LIT_WEIGHT);
    },
    marks: ({ st }: Ctx, p: Record<WordProps, number>) => {
      const [size, pitch] = [sizeOf(st, "main"), PITCH * sizeOf(st, "main")];
      const shown = shownOf(textOf(p), p.w, pitch);
      const [n, left] = [shown.letters.length, p.x - ((shown.letters.length - 1) * pitch) / 2];
      const frames = litFrames(p, shown, left, pitch, size).map(([x0, y0, x1, y1]): Mark => frameMark(x0, y0, x1, y1, st));
      return [{ box: { x0: p.x - (n * pitch) / 2, y0: p.y - size * ROOM_HALF, x1: p.x + (n * pitch) / 2, y1: p.y + size * ROOM_HALF } }, ...frames];
    },
  };
  WORD_ITEMS.set(key, item);
  return item;
}

// --- the pen ---

export type PenProps = "bx0" | "by0" | "bx1" | "by1" | "angle" | "pass" | "k" | "arrow";
/** a value of `k` that is more than any word has letters: the pen has read the whole word */
export const ALL_LETTERS = 1e9;
// the length of the arrow of direction in pixels, and its length where the pen is the hero of the step (the steps that read a word letter by letter)
const ARROW_PX = 22;
export const PEN_ARROW_PX = 2 * ARROW_PX;
const EPS = 1e-9;
const CACHE_MOST = 600;
const DRAWN = /[A-WZ]/;

/** the picture is turned a quarter so that the pen starts facing right, as the Koch curve of the first chapter lies: a point of the pen's plane is (y, -x) */
const turned = (x: number, y: number): Point => [y, -x];

type Bounds = { cx: number; cy: number; w: number; h: number };
const BOUNDS = new Map<string, Bounds>();
const STATES = new Map<string, ReturnType<typeof penAfter>>();

/** the box a word's picture takes, with the step of the pen 1, in the turned plane */
function boundsOf(text: string, angle: number): Bounds {
  const key = `${angle}|${text}`;
  const known = BOUNDS.get(key);
  if (known) return known;
  const pts: Point[] = [[0, 0]];
  for (const seg of turtle(text, angle, 0, NO_JITTER)) pts.push(turned(seg.x0, seg.y0), turned(seg.x1, seg.y1));
  const [xs, ys] = [pts.map((q) => q[0]), pts.map((q) => q[1])];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  if (BOUNDS.size > CACHE_MOST) BOUNDS.clear();
  const made = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
  BOUNDS.set(key, made);
  return made;
}

function stateAfter(text: string, angle: number, letters: number): ReturnType<typeof penAfter> {
  const key = `${angle}|${letters}|${text}`;
  const known = STATES.get(key);
  if (known) return known;
  if (STATES.size > CACHE_MOST) STATES.clear();
  const made = penAfter(text, angle, letters);
  STATES.set(key, made);
  return made;
}

/** the size of the picture of the last of some words at the step of the first pass: the step of the pen grows shorter by `shrink` with each pass */
export function figureOf(words: readonly string[], angle: number, shrink: number): { w: number; h: number; aspect: number } {
  const last = words.length - 1;
  const b = boundsOf(words[last], angle);
  const unit = shrink ** -last;
  return { w: b.w * unit, h: b.h * unit, aspect: b.h / Math.max(b.w, EPS) };
}

/** the box a figure of this height over width takes in an area */
export const figureIn = (area: Box, words: readonly string[], angle: number, shrink: number): Box => fitFigure(area, figureOf(words, angle, shrink).aspect);

/** what the pen has drawn after `k` letters of the word of the pass: its lines in runs of points, the way it faces and where it stands, in stage units */
export function penPicture(words: readonly string[], shrink: number, p: Record<PenProps, number>, arrowLength: number): { runs: Point[][]; arrow: [Point, Point] | null; standing: Point; heading: number } {
  const [last, index] = [words.length - 1, passOf(p.pass, words.length - 1)];
  const text = words[index];
  const bounds = boundsOf(words[last], p.angle);
  const [grown, unit] = [shrink ** -last, shrink ** -index];
  const [w, h] = [p.bx1 - p.bx0, p.by1 - p.by0];
  const [fitW, fitH] = [bounds.w * grown > EPS ? w / (bounds.w * grown) : Infinity, bounds.h * grown > EPS ? h / (bounds.h * grown) : Infinity];
  const scale = Math.min(fitW, fitH) === Infinity ? w : Math.min(fitW, fitH);
  const [mx, my] = [(p.bx0 + p.bx1) / 2, (p.by0 + p.by1) / 2];
  const at = (x: number, y: number): Point => {
    const [rx, ry] = turned(x, y);
    return [mx + (rx * unit - bounds.cx * grown) * scale, my + (ry * unit - bounds.cy * grown) * scale];
  };
  const done = Math.min(text.length, Math.floor(p.k));
  const fraction = p.k >= text.length ? 0 : p.k - done;
  const state = stateAfter(text, p.angle, done);
  const runs: Point[][] = [];
  let end: Point | null = null;
  for (const seg of state.segs) {
    const [a, b] = [at(seg.x0, seg.y0), at(seg.x1, seg.y1)];
    if (end && Math.hypot(seg.x0 - end[0], seg.y0 - end[1]) < EPS) runs[runs.length - 1].push(b);
    else runs.push([a, b]);
    end = [seg.x1, seg.y1];
  }
  // the letter being done: a line grows by its share, a turn turns by its share
  let [x, y, heading] = [state.x, state.y, state.heading];
  const letter = fraction > 0 ? text[done] : "";
  if (DRAWN.test(letter)) {
    [x, y] = [x + Math.cos(heading) * fraction, y + Math.sin(heading) * fraction];
    const [a, b] = [at(state.x, state.y), at(x, y)];
    if (end && Math.hypot(state.x - end[0], state.y - end[1]) < EPS) runs[runs.length - 1].push(b);
    else runs.push([a, b]);
  } else if (letter === "+") heading += (fraction * p.angle * Math.PI) / 180;
  else if (letter === "-") heading -= (fraction * p.angle * Math.PI) / 180;
  const standing = at(x, y);
  const arrow: [Point, Point] | null = p.arrow > 0.5 ? [standing, [standing[0] + Math.sin(heading) * arrowLength, standing[1] - Math.cos(heading) * arrowLength]] : null;
  return { runs, arrow, standing, heading };
}

const PEN_ITEMS = new Map<string, CustomItem<PenProps>>();

/**
 * the picture the pen makes from the word of the pass `pass` of a list of words at the turn `angle`, fitted to the box `bx0`, `by0`, `bx1`, `by1` by the picture of the last word, so the
 * picture of every pass stands in the same frame; the step of the pen is `shrink` times shorter with each pass. `k` is how many letters the pen has read (all by default), and with `arrow`
 * the pen is drawn as an arrow that faces the way it will go
 */
export function penItem(key: string, words: readonly string[], shrink: number, weight: number, arrowPx = ARROW_PX): CustomItem<PenProps> {
  const known = PEN_ITEMS.get(key);
  if (known) return known;
  const item: CustomItem<PenProps> = {
    kind: "custom",
    props: ["bx0", "by0", "bx1", "by1", "angle", "pass", "k", "arrow"],
    defaults: { pass: 0, k: ALL_LETTERS, arrow: 0 },
    draw: ({ pen, st }: Ctx, p: Record<PenProps, number>) => {
      const picture = penPicture(words, shrink, p, arrowPx / st.unit);
      for (const run of picture.runs) sLine(pen, st, run, ROLE_TONES.one(), weight);
      if (picture.arrow) drawArrow(pen, st, picture.arrow[0], picture.arrow[1], ROLE_TONES.two(), 2);
    },
    marks: ({ st }: Ctx, p: Record<PenProps, number>) => {
      const picture = penPicture(words, shrink, p, arrowPx / st.unit);
      const marks = picture.runs.map((run) => lineMark(run, st, weight));
      return picture.arrow ? [...marks, { pts: picture.arrow, r: half(st, 2) }] : marks;
    },
  };
  PEN_ITEMS.set(key, item);
  return item;
}

// --- numbers on the picture ---

/** a number of degrees with the sign of a degree, as a number item: 60° */
export const degreesItem = (align: CanvasTextAlign): NumberItem => numberOf(ROLE_TONES.ink, align, (v) => `${Math.round(v)}°`);

/**
 * a label with a live number under it, in a box: the number follows the drawn picture through a link, so it can never disagree with it; `degrees` writes it with the sign of a
 * degree. the box holds it at its top left
 */
export function counterOf(s: Sheet, box: Box, head: string, start: number, follow: (read: Read<Items>) => number, o: { degrees?: boolean } = {}): string {
  const [lab, num, gap] = [heightOf(s, "label"), heightOf(s, "number"), nameGap(s)];
  s.label(head, box.x0, box.y1 - lab / 2, { align: "left" });
  const [x, y] = [box.x0, box.y1 - lab - gap - num / 2];
  const name = o.degrees ? s.own("degrees", degreesItem("left"), { x, y, value: start }, { solo: true }) : s.num(x, y, start, { whole: true, align: "left", tone: "ink", solo: true });
  s.link(name, "value", follow);
  return name;
}
