import { arrowOf } from "@/scenes/stage/arrow";
import { cellsOn } from "@/scenes/stage/cells";
import type { Cells, Counter } from "@/scenes/stage/cells";
import { moverOn } from "@/scenes/stage/drag";
import type { Mover } from "@/scenes/stage/drag";
import { FIELD, fieldOf, frameBox, graphEdge, titleSpots, unitPx, unitsOf, TEXT_SIZES } from "@/scenes/stage/frames";
import type { Frame, Need } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { barOf, dotOf, frameOf, labelOf, live, numberOf, scaleOf, segmentOf } from "@/scenes/stage/items";
import { lensOn } from "@/scenes/stage/lens";
import type { Lens } from "@/scenes/stage/lens";
import { axesOf, curveOf, mapIn, propsOf, quantities } from "@/scenes/stage/parts";
import type { AxesSpec, Quantity } from "@/scenes/stage/parts";
import { planeOn } from "@/scenes/stage/planeAxes";
import type { Plane, PlaneSpec } from "@/scenes/stage/planeAxes";
import { fixedTo, localTex, plain, plainTo } from "@/scenes/stage/plain";
import { LINE_STEP, spaceAt } from "@/scenes/stage/place";
import type { Mark, Side } from "@/scenes/stage/place";
import type { Lazy } from "@/scenes/stage/prepare";
import { layerOn } from "@/scenes/stage/raster";
import type { Raster } from "@/scenes/stage/raster";
import { freeSpot } from "@/scenes/stage/spot";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import { laid, liveTex } from "@/scenes/stage/tex";
import type { Role } from "@/scenes/stage/type";
import type { Act, Cue, FormulaItem, Item, Items, LabelItem, Link, Pose, Read, Step, StepLayout, TieItem } from "@/scenes/stage/types";

/**
 * the shared builder of the steps of a chapter: the pose and the cues of one step on one stage, built by calls that name what the picture holds
 * (a graph, a point with its tangent, a field of strokes, a path, a formula, a tie, a panel of numbers). the builder gives the sizes of text,
 * the colours of the roles, the axes, the places of the labels, the side look and the phone layout; a chapter says what stands on a step and what is tied to what.
 * the wide and the narrow sheet of a step make the same calls in the same order, so they give every item the same name.
 * the items are pooled: a step takes its dots, lines, labels and numbers from the pool of its parity, by kind and look, so a scene holds a few
 * hundred items for dozens of steps and two neighbouring steps never share an item that would glide
 */
export type Box = { x0: number; y0: number; x1: number; y1: number };
export type Lay = {
  narrow: boolean;
  /** the whole field, the graph and the panel beside it (under it on a phone) */
  full: Box;
  chart: Box;
  side: Box;
  /** the same with more room for tables beside the graph */
  chartT: Box;
  sideT: Box;
  /** the same with a low graph and a tall panel under it on a phone (on a wide stage they are `chart` and `side`) */
  chartS: Box;
  sideS: Box;
  /** the same with a large graph and a low panel under it on a phone (on a wide stage they are `chart` and `side`) */
  chartL: Box;
  sideL: Box;
  /** a graph that has nothing beside or under it: it takes the whole width of the field, and on a phone nearly the whole height */
  chartF: Box;
  /** the room of one record that goes with a stack of graphs: beside them on a wide stage, under them on a phone */
  note: Box;
  /** n graph boxes one under another over the whole width, the first at the top */
  bands: (n: number) => Box[];
  /**
   * n graph boxes one under another in the column of the chart (the whole width on a phone), the first at the top, so a side panel can stand beside them; they share the time axis, so only the last keeps
   * room for its numbers and title. with `equal` the plots are as tall as each other, the frames differing by the room of the numbers and title the last keeps; with `full` the column takes the whole width
   * of the field (a wide stage) and the record that goes with it is not beside it
   */
  stack: (n: number, o?: { equal?: boolean; full?: boolean }) => Box[];
};

// the frames of the field, in percent, for the layouts of a step on each stage; on a phone the picture is on top and the formula and the numbers under it. a phone takes the whole width
// for a graph (its numbers and titles are inside the frame), and the graph is as tall as the room under it allows, so its plot is never a strip
const WIDE_FRAMES = { full: [2, 98, 4, 96], chart: [10, 66, 10, 88], side: [70, 98, 8, 92], chartT: [10, 50, 10, 88], sideT: [54, 98, 6, 94], chartS: [10, 66, 10, 88], sideS: [70, 98, 8, 92], chartL: [10, 66, 10, 88], sideL: [70, 98, 8, 92], chartF: [10, 98, 10, 88], note: [70, 98, 8, 92], band: [10, 96, 8, 92], column: [10, 66, 4, 96], columnF: [10, 98, 4, 96], gap: 4 } as const;
const NARROW_FRAMES = { full: [2, 98, 2, 98], chart: [4, 96, 1.5, 68], side: [4, 96, 73, 99], chartT: [4, 96, 1.5, 68], sideT: [4, 96, 73, 99], chartS: [4, 96, 1.5, 68], sideS: [4, 96, 73, 99], chartL: [4, 96, 1.5, 68], sideL: [4, 96, 73, 99], chartF: [4, 96, 1.5, 98], note: [4, 96, 78, 99.5], band: [4, 96, 1.5, 98.5], column: [4, 96, 1.5, 77], columnF: [4, 96, 1.5, 77], gap: 8 } as const;

/** the layout of the boxes of a step on a stage, from the frames of the field */
export function layOf(narrow: boolean): Lay {
  const f = narrow ? NARROW_FRAMES : WIDE_FRAMES;
  const box = (frame: Frame) => frameBox(narrow, frame);
  // a graph's box is its plot: the frame less the room its numbers and titles take, so they stand inside the frame
  const plot = (frame: Frame, need: Need = {}) => frameBox(narrow, frame, graphEdge(narrow, undefined, need));
  // a graph over another one with the same time axis keeps room for neither numbers nor title of that axis
  const shared = (frame: Frame, last: boolean) => plot(frame, last ? {} : { times: false, timeTitle: false });
  return {
    narrow,
    full: box(f.full),
    chart: plot(f.chart),
    side: box(f.side),
    chartT: plot(f.chartT),
    sideT: box(f.sideT),
    chartS: plot(f.chartS),
    sideS: box(f.sideS),
    chartL: plot(f.chartL),
    sideL: box(f.sideL),
    chartF: plot(f.chartF),
    note: box(f.note),
    bands: (n) => piles(f.band, f.gap, n, (frame) => plot(frame)),
    stack: (n, o = {}) => (o.equal ? equalPiles(o.full ? f.columnF : f.column, f.gap, n, narrow) : piles(o.full ? f.columnF : f.column, f.gap, n, shared)),
  };
}

/** n plots one under another in a frame, with a gap between them, the first at the top; `plot` is told whether the one it makes is the last */
function piles(frame: Frame, gap: number, n: number, plot: (frame: Frame, last: boolean) => Box): Box[] {
  const [x0, x1, top, bottom] = frame;
  const h = (bottom - top - gap * (n - 1)) / n;
  return Array.from({ length: n }, (_, i): Box => plot([x0, x1, top + i * (h + gap), top + i * (h + gap) + h], i === n - 1));
}

/**
 * n plots one under another that share their time axis and are as tall as each other: the frame of each is its plot and the room its text takes, and
 * only the last has the numbers and the title of the time axis under it. the room of text is in pixels, so it is turned into the percent of the field here
 */
function equalPiles(frame: Frame, gap: number, n: number, narrow: boolean): Box[] {
  const [x0, x1, top, bottom] = frame;
  const field = fieldOf(narrow);
  const share = (px: number) => (px / (field.unit * field.h)) * 100;
  const rooms = Array.from({ length: n }, (_, i) => {
    const edge = graphEdge(narrow, undefined, i === n - 1 ? {} : { times: false, timeTitle: false });
    return share(edge.t + edge.b);
  });
  const plotShare = (bottom - top - gap * (n - 1) - rooms.reduce((a, b) => a + b, 0)) / n;
  let at = top;
  return rooms.map((room, i): Box => {
    const frameOf: Frame = [x0, x1, at, at + room + plotShare];
    at += room + plotShare + gap;
    return frameBox(narrow, frameOf, graphEdge(narrow, undefined, i === n - 1 ? {} : { times: false, timeTitle: false }));
  });
}

/** what the sheets of one chapter fill while they are built: the items of the scene by name, the links, the acts, and the words of the chapter */
export class Book {
  /** every item of the scene, by name */
  readonly items: Items = {};
  /** the links of the scene, set from the drawn picture: they read items by name, so one list serves both stages */
  readonly links: Link<Items>[] = [];
  /** the pose an act lays over its step, for each stage, by the name of the act */
  readonly acts: Record<string, { wide?: ActPose; narrow?: ActPose }> = {};
  /** the ids of the words that were asked for, filled while the sheets are built */
  readonly words = new Set<string>();

  /** `word` gives the approved text of a label id in the language of the page */
  constructor(readonly word: (id: string) => string) {}
}

type ActPose = (value: number) => Pose<Items>;

/** two poses of acts laid one over the other, item by item */
const mergePoses = (first: Record<string, object>, second: Record<string, object>): Record<string, object> =>
  Object.fromEntries([...new Set([...Object.keys(first), ...Object.keys(second)])].map((name) => [name, laid(first[name], second[name])]));

const APPEAR_OVER = 0.3;
// what the step before leaves fades out in half a second, so nothing of this step comes in sooner: a new item
// never stands on one that is still going out
export const ENTER_AFTER = 0.6;
const DRAW_OVER = 0.6;
const DOT_SIZE = 4;
const LINE_WEIGHT = 1;
// a counter shows whole units: a value a little short of a whole one still shows it
const WHOLE_UP = 0.001;
// the width of a glyph of a formula, in heights of its text, and the share of the width of the field a row of a formula may take before it is wrapped
const CHAR_W = 0.5;
const WRAP_SHARE = 0.9;
// the width of a glyph of a label in heights of its text, and the share of the width of a plot that a title may take before it is wrapped
const GLYPH_SHARE = 0.6;
const TITLE_SHARE = 0.4;
// the points a numeric slope is taken between, the half length of a tangent and of a stroke of a field, in stage units
const SLOPE_STEP = 1e-4;
// the first pass of a point over its curve: when it starts, how long it takes to go to the start of the curve, and how long it takes over the curve; how fast it follows the reader after
export const SWEEP_AT = 0.8;
export const SWEEP_JUMP = 0.2;
export const SWEEP_OVER = 2;
const FOLLOW_OVER = 0.1;
const TANGENT_HALF = 9;
const STROKE_HALF = 2.2;

/** a text cut at its spaces into this many lines whose longest is as short as it can be */
export function splitEven(text: string, rows: number): string[] {
  const words = text.split(" ");
  if (rows <= 1 || words.length <= 1) return [text];
  // the cuts are tried one by one: the first line takes words while the rest can still fill the other lines
  let best: string[] = [text];
  let longest = Infinity;
  const tryCuts = (from: number, left: number, lines: string[]): void => {
    if (left === 1) {
      const all = [...lines, words.slice(from).join(" ")];
      const widest = Math.max(...all.map((line) => line.length));
      if (widest < longest) [best, longest] = [all, widest];
      return;
    }
    for (let to = from + 1; to <= words.length - (left - 1); to += 1) tryCuts(to, left - 1, [...lines, words.slice(from, to).join(" ")]);
  };
  tryCuts(0, Math.min(rows, words.length), []);
  return best;
}

type Loose = Record<string, number | string>;
/** `hide` leaves the item out on a phone; `off` starts it at no opacity with no cue, for an act or a link to bring in; `solo` keeps it out of the pool, for an item a link sets */
export type Base = { tone?: Tone; at?: number; over?: number; hide?: boolean; off?: boolean; solo?: boolean; side?: number };

// every graph spec and function gets a number once, so a look names the definition it stands for
const KEYS = new WeakMap<object, number>();
let keyed = 0;
const nextKey = (thing: object): number => {
  const known = KEYS.get(thing);
  if (known !== undefined) return known;
  keyed += 1;
  KEYS.set(thing, keyed);
  return keyed;
};

export class Sheet {
  readonly pose: Record<string, Loose> = {};
  readonly cues: Cue<Items>[] = [];
  /** the ids of the words this step shows, for the check that the list of what the step shows names them all */
  readonly words = new Set<string>();
  /** the data of the step, worked out ahead of the reader */
  readonly needs: Lazy<unknown>[] = [];
  private readonly taken: Record<string, number> = {};

  constructor(
    readonly id: string,
    readonly lay: Lay,
    private readonly parity: number,
    readonly book: Book,
  ) {}

  get narrow(): boolean {
    return this.lay.narrow;
  }

  /** the pose as the scene takes it */
  get poseOf(): Pose<Items> {
    return this.pose as unknown as Pose<Items>;
  }

  need(data: Lazy<unknown>): void {
    this.needs.push(data);
  }

  /** the next item of a kind and look in the pool of this step's parity; a solo item is this step's alone, as a link must have */
  private slot(kind: string, look: string, solo = false): string {
    const key = `${kind}_${look}`;
    const k = this.taken[key] ?? 0;
    this.taken[key] = k + 1;
    return `${solo ? this.id : `p${this.parity}`}_${key}_${k}`;
  }

  /** the names of the items that stand in several steps: they stay at once where the next step or the step before has them too */
  readonly shared: string[] = [];

  /** the names of the items this step leaves out on a phone (`hide`), which stand nowhere there */
  private readonly hidden = new Set<string>();

  private put(name: string, def: Item, own: Loose, o: Base, stays = false): string {
    this.book.items[name] ??= def;
    if (o.hide && this.narrow) {
      this.hidden.add(name);
      this.pose[name] = { alpha: 0 };
      return name;
    }
    const props = o.side === undefined ? own : laid(own, { side: o.side });
    if (stays && o.at === undefined && !o.off) {
      this.pose[name] = laid(props);
      return name;
    }
    this.pose[name] = laid(props, { alpha: 0 });
    if (!o.off) this.cue(name, "alpha", 1, Math.max(o.at ?? 0, ENTER_AFTER), APPEAR_OVER);
    return name;
  }

  /** the shared items that neither neighbour step holds come in after the step before has gone out, like every other item */
  delayUnshared(neighbours: ReadonlySet<string>): void {
    for (const name of this.shared) {
      if (neighbours.has(name) || this.pose[name]?.alpha === 0) continue;
      this.pose[name] = laid(this.pose[name], { alpha: 0 });
      this.cue(name, "alpha", 1, ENTER_AFTER, APPEAR_OVER);
    }
  }

  /** a value of an item moves to `to` at this many seconds into the step */
  cue(name: string, prop: string, to: number | ((values: Record<string, number>) => number), at: number, over?: number): void {
    if (this.narrow && this.pose[name]?.alpha === 0 && Object.keys(this.pose[name]).length === 1) return;
    this.cues.push({ at, item: name, prop, to, ...(over === undefined ? {} : { over }) } as Cue<Items>);
  }

  /** an item that stands in several steps under one name, such as the axes of a graph */
  use(name: string, def: Item, props: Loose, o: Base = {}): string {
    this.shared.push(name);
    return this.put(name, def, props, o, true);
  }

  /** a custom item of this step's pool; `look` names what it draws, so the same look always means the same definition */
  own(look: string, def: Item, props: Loose, o: Base = {}): string {
    return this.put(this.slot("u", look, o.solo), def, props, o);
  }

  /** a value of an item that follows the drawn picture; the same for both stages, so only the wide sheet sets it */
  link(item: string, prop: string, of: (read: Read<Items>) => number): void {
    if (!this.narrow) this.book.links.push({ item, prop, of } as Link<Items>);
  }

  /**
   * an item whose place follows an act, such as the moment of a point the reader moves: its centre is `place` of the value of the act, on this stage. the item is
   * set by the act as the point is, so the two stand where the act says in the same frame
   */
  follow(item: string, act: string, place: (value: number) => Point): void {
    this.act(act, (value) => ({ [item]: { x: place(value)[0], y: place(value)[1] } }));
  }

  /** the pose an act of this step lays over it on this stage; an act that is named twice lays both poses, the later over the earlier */
  act(name: string, pose: (value: number) => Record<string, object>): void {
    const side = this.narrow ? "narrow" : "wide";
    const before = this.book.acts[name]?.[side];
    const both = before ? (value: number) => mergePoses(before(value) as Record<string, object>, pose(value)) : (pose as unknown as ActPose);
    this.book.acts[name] = { ...this.book.acts[name], [side]: both as unknown as ActPose };
  }

  /** a dot; it leaves a trail behind it when it moves, unless `trail` is 0 */
  dot(x: number, y: number, o: Base & { size?: number; trail?: number } = {}): string {
    const tone = o.tone ?? "ink";
    return this.put(this.slot("d", tone, o.solo), dotOf(ROLE_TONES[tone]), { x, y, size: o.size ?? DOT_SIZE, ...(o.trail === undefined ? {} : { trail: o.trail }) }, o);
  }

  /** a segment; with `at` it is drawn from its start to its end from that second, with `off` it starts at no opacity and with no cue, for an act or a link to bring in */
  seg(x0: number, y0: number, x1: number, y1: number, o: Base & { weight?: number } = {}): string {
    const [tone, weight] = [o.tone ?? "ink", o.weight ?? LINE_WEIGHT];
    const name = this.slot("s", `${tone}${weight}`, o.solo);
    this.book.items[name] ??= segmentOf(ROLE_TONES[tone], weight);
    if (o.hide && this.narrow) {
      this.hidden.add(name);
      this.pose[name] = { alpha: 0 };
      return name;
    }
    this.pose[name] = { x0, y0, x1, y1, draw: o.at === undefined ? 1 : 0, alpha: 0, ...(o.side === undefined ? {} : { side: o.side }) };
    if (!o.off) this.cue(name, "alpha", 1, ENTER_AFTER, APPEAR_OVER);
    if (o.at !== undefined) this.cue(name, "draw", 1, Math.max(o.at, ENTER_AFTER), o.over ?? DRAW_OVER);
    return name;
  }

  /** an arrow from one point to another with a head at the second; it comes in like a dot (`at`), and with `off` it starts at no opacity with no cue */
  arrow(x0: number, y0: number, x1: number, y1: number, o: Base & { weight?: number } = {}): string {
    const [tone, weight] = [o.tone ?? "ink", o.weight ?? LINE_WEIGHT];
    return this.put(this.slot("r", `${tone}${weight}`, o.solo), arrowOf(ROLE_TONES[tone], weight), { x0, y0, x1, y1 }, o);
  }

  scale(x0: number, y0: number, x1: number, y1: number, divisions: number, o: Base = {}): string {
    const tone = o.tone ?? "muted";
    return this.put(this.slot("c", `${tone}${divisions}`), scaleOf(ROLE_TONES[tone], divisions), { x0, y0, x1, y1, draw: 1 }, o);
  }

  frame(x0: number, y0: number, x1: number, y1: number, o: Base & { weight?: number } = {}): string {
    const [tone, weight] = [o.tone ?? "muted", o.weight ?? LINE_WEIGHT];
    return this.put(this.slot("f", `${tone}${weight}`), frameOf(ROLE_TONES[tone], weight), { x0, y0, x1, y1 }, o);
  }

  bar(x: number, base: number, height: number, width: number, o: Base = {}): string {
    const tone = o.tone ?? "one";
    return this.put(this.slot("b", tone, o.solo), barOf(ROLE_TONES[tone]), { x, base, height, width }, o);
  }

  /**
   * a number at its own place; `unit` is written after it, `whole` shows whole units only, `digits` is the most digits after the point, `fixed` is exactly this many digits
   * after the point, zeros kept (6,00), in the decimal sign of the language of the page
   */
  num(x: number, y: number, value: number, o: Base & { align?: CanvasTextAlign; whole?: boolean; unit?: string; digits?: number; fixed?: number } = {}): string {
    const [tone, align] = [o.tone ?? "ink", o.align ?? "center"];
    const [digits, fixed] = [o.digits, o.fixed];
    const base = o.whole
      ? (v: number) => String(Math.floor(v + WHOLE_UP))
      : fixed !== undefined
        ? (v: number) => fixedTo(v, fixed)
        : digits === undefined
          ? plain
          : (v: number) => plainTo(v, digits);
    const unit = o.unit;
    const format = unit ? (v: number) => `${base(v)} ${unit}` : base;
    return this.put(this.slot("n", `${tone}${align}${o.whole ? "w" : ""}${unit ?? ""}${digits ?? ""}${fixed === undefined ? "" : `f${fixed}`}`, o.solo), numberOf(ROLE_TONES[tone], align, format), { x, y, value }, o);
  }

  /** text at its own place: the approved text of a label id */
  label(id: string, x: number, y: number, o: Base & { align?: CanvasTextAlign } = {}): string {
    this.book.words.add(id);
    this.words.add(id);
    return this.lit(x, y, this.book.word(id), { tone: "muted", ...o });
  }

  /** a literal text, a calc line or a notation, at its own place; `role` sets it in another kind of text, such as the `reading` of an instrument */
  lit(x: number, y: number, text: string, o: Base & { align?: CanvasTextAlign; role?: Role } = {}): string {
    const [tone, align] = [o.tone ?? "ink", o.align ?? "left"];
    const def = o.role ? live<LabelItem>({ kind: "label", align, role: o.role }, ROLE_TONES[tone]) : labelOf(ROLE_TONES[tone], align);
    return this.put(this.slot("l", `${tone}${align}${o.role ?? ""}`, o.solo), def, { x, y, text }, o);
  }

  /** a literal text that stands beside an item, where the engine finds clear room for it */
  tag(target: string, text: string, o: Base & { sides?: Side[] } = {}): string {
    const tone = o.tone ?? "ink";
    const look = `${target}${tone}${(o.sides ?? []).join("-")}`;
    return this.put(this.slot("t", look), labelOf(ROLE_TONES[tone], "center", { of: target, ...(o.sides ? { sides: o.sides } : {}) }), { text }, o);
  }

  /** the approved text of a label id, beside an item */
  say(target: string, id: string, o: Base & { sides?: Side[] } = {}): string {
    this.book.words.add(id);
    this.words.add(id);
    return this.tag(target, this.book.word(id), { tone: "muted", ...o });
  }

  /**
   * the approved text of a label id that is too long for a line on this stage, set in `rows` lines, its words shared out evenly, each line centred at x. it is one
   * text with line breaks, so its lines stand at the usual step of lines of text, as one paragraph and not as two labels; its first line stands at y
   */
  caption(id: string, x: number, y: number, rows: number, o: Base = {}): string {
    this.book.words.add(id);
    this.words.add(id);
    const lines = splitEven(this.book.word(id), rows);
    const step = unitsOf(this.narrow, TEXT_SIZES.label) * LINE_STEP;
    return this.lit(x, y - ((lines.length - 1) / 2) * step, lines.join("\n"), { tone: "muted", align: "center", ...o });
  }

  // --- the ready parts: what a chapter names and does not draw ---

  /** a graph: its axes with numbers in the box, and the titles of the axes (labels of the chapter's words) at their ends; the axes are the same item on every step that names the same spec */
  graph(box: Box, spec: AxesSpec, o: Base & { vertical?: string; time?: string; hideTitles?: boolean; wrapTitle?: boolean } = {}): string {
    const axes = this.use(`g_axes_${nextKey(spec)}`, axesOf(spec), propsOf(box), o);
    const spots = titleSpots(this.narrow);
    // the title of the vertical axis stands at the top end of its own axis, whichever graph of a stack it belongs to; the title of the time axis under its numbers
    // the titles are left on a phone with the graph they belong to, and stand back with it when it is a side item
    const own = { hide: o.hideTitles || o.hide, ...(o.side === undefined ? {} : { side: o.side }) };
    if (o.vertical) {
      const text = this.book.word(o.vertical);
      // a title that is longer than this share of the width of the plot, and that a line between two graphs would cross, is set in two lines, its last line at the usual place
      const long = o.wrapTitle === true && text.length * GLYPH_SHARE * unitsOf(this.narrow, TEXT_SIZES.label) > TITLE_SHARE * (box.x1 - box.x0);
      if (long) {
        this.book.words.add(o.vertical);
        this.words.add(o.vertical);
        const lines = splitEven(text, 2);
        this.lit(box.x0 + 1.5, box.y1 + spots.up + (unitsOf(this.narrow, TEXT_SIZES.label) * LINE_STEP) / 2, lines.join("\n"), { tone: "muted", ...own });
      } else this.label(o.vertical, box.x0 + 1.5, box.y1 + spots.up, own);
    }
    if (o.time) this.label(o.time, box.x1, box.y0 - spots.down, { align: "right", ...own });
    return axes;
  }

  /** a curve of a function over a graph, drawn up to the moment `upTo` (the whole range when left out) */
  curve(box: Box, spec: AxesSpec, fn: (t: number) => number, o: Base & { weight?: number; upTo?: number } = {}): string {
    const [tone, weight] = [o.tone ?? "one", o.weight ?? 2];
    const look = `curve_${nextKey(spec)}_${nextKey(fn)}_${tone}${weight}`;
    return this.own(look, curveOf(spec, [fn], ROLE_TONES[tone], weight), { ...propsOf(box), upTo: o.upTo ?? spec.xMax, mix: 0 }, o);
  }

  /** a point on the curve of a function at the moment `t`, with its tangent: a line through the point along the slope of the function there */
  tangent(box: Box, spec: AxesSpec, fn: (t: number) => number, t: number, o: Base & { half?: number; trail?: number } = {}): { dot: string; line: string } {
    const [x, y] = mapIn(box, spec, t, fn(t));
    const slope = (fn(t + SLOPE_STEP) - fn(t - SLOPE_STEP)) / (2 * SLOPE_STEP);
    const [dx, dy] = [(box.x1 - box.x0) / (spec.xMax - (spec.xMin ?? 0)), ((box.y1 - box.y0) / (spec.yMax - spec.yMin)) * slope];
    const length = Math.hypot(dx, dy) || 1;
    const half = o.half ?? TANGENT_HALF;
    const line = this.seg(x - (dx / length) * half, y - (dy / length) * half, x + (dx / length) * half, y + (dy / length) * half, { ...o, tone: o.tone ?? "two" });
    const dot = this.dot(x, y, { ...o, tone: o.tone ?? "one" });
    return { dot, line };
  }

  /**
   * a point on the curve of a function that the reader moves, with its tangent: its moment is the value of the act `move.act` (starting at
   * `move.from`), clamped to the ends of the graph, and the dot and the line follow it. the dot's height and the line are read from the drawn
   * picture, so whatever else follows the dot (a second dot, a trail, a number) can do the same through `moment`; with `sweep` the dot first goes
   * once over the whole curve by itself. `axes` is the name `graph` gave back for this graph
   */
  moving(
    box: Box,
    spec: AxesSpec,
    fn: (t: number) => number,
    axes: string,
    move: { act: string; from: number; sweep?: boolean },
    o: Base & { half?: number } = {},
  ): { dot: string; line: string; moment: (read: Read<Items>) => number } {
    const { dot, line } = this.tangent(box, spec, fn, move.from, { ...o, solo: true, trail: 0 });
    const [xMin, xMax] = [spec.xMin ?? 0, spec.xMax];
    const xAt = (t: number): number => mapIn(box, spec, Math.max(xMin, Math.min(xMax, t)), 0)[0];
    // the act puts the dot where its value says; a cue is the first pass over the curve, which a plain number would not take from the act
    this.act(move.act, (value) => ({ [dot]: { x: xAt(value) } }));
    const frame = (read: Read<Items>): Box => ({ x0: read.value(axes, "x0"), y0: read.value(axes, "y0"), x1: read.value(axes, "x1"), y1: read.value(axes, "y1") });
    const moment = (read: Read<Items>): number => {
      const b = frame(read);
      return xMin + ((read.value(dot, "x") - b.x0) / (b.x1 - b.x0)) * (xMax - xMin);
    };
    if (move.sweep) {
      this.cue(dot, "x", () => xAt(xMin), SWEEP_AT, SWEEP_JUMP);
      this.cue(dot, "x", () => xAt(xMax), SWEEP_AT + SWEEP_JUMP, SWEEP_OVER);
      this.cue(dot, "x", (values) => xAt(values[move.act] ?? move.from), SWEEP_AT + SWEEP_JUMP + SWEEP_OVER, FOLLOW_OVER);
    }
    this.link(dot, "y", (read) => mapIn(frame(read), spec, moment(read), fn(moment(read)))[1]);
    // the line along the slope, no longer than twice `half` and kept inside the graph: it is cut where it would leave it
    const ends = (read: Read<Items>): [Point, Point] => {
      const [b, t] = [frame(read), moment(read)];
      const [x, y] = mapIn(b, spec, t, fn(t));
      const slope = (fn(t + SLOPE_STEP) - fn(t - SLOPE_STEP)) / (2 * SLOPE_STEP);
      const [dx, dy] = [(b.x1 - b.x0) / (xMax - xMin), ((b.y1 - b.y0) / (spec.yMax - spec.yMin)) * slope];
      const length = Math.hypot(dx, dy) || 1;
      const [ux, uy] = [dx / length, dy / length];
      // how far a step of `sign` along the line goes before it leaves the box on an axis, between `lo` and `hi`
      const room = (lo: number, hi: number, at: number, step: number): number => (step > 0 ? (hi - at) / step : step < 0 ? (lo - at) / step : Infinity);
      const reach = (sign: number): number => Math.max(0, Math.min(o.half ?? TANGENT_HALF, room(b.x0, b.x1, x, sign * ux), room(b.y0, b.y1, y, sign * uy)));
      const [back, forward] = [reach(-1), reach(1)];
      return [[x - ux * back, y - uy * back], [x + ux * forward, y + uy * forward]];
    };
    this.link(line, "x0", (read) => ends(read)[0][0]);
    this.link(line, "y0", (read) => ends(read)[0][1]);
    this.link(line, "x1", (read) => ends(read)[1][0]);
    this.link(line, "y1", (read) => ends(read)[1][1]);
    return { dot, line, moment };
  }

  /** a field of short strokes laid in a grid over a graph, each along the slope `slope(t, v)` gives at its place */
  strokes(box: Box, spec: AxesSpec, slope: (t: number, v: number) => number, grid: { cols: number; rows: number }, o: Base & { half?: number } = {}): string[] {
    const half = o.half ?? STROKE_HALF;
    const [xMin, sx, sy] = [spec.xMin ?? 0, (box.x1 - box.x0) / (spec.xMax - (spec.xMin ?? 0)), (box.y1 - box.y0) / (spec.yMax - spec.yMin)];
    const names: string[] = [];
    for (let j = 0; j < grid.rows; j += 1) {
      for (let i = 0; i < grid.cols; i += 1) {
        const [t, v] = [xMin + ((i + 0.5) / grid.cols) * (spec.xMax - xMin), spec.yMin + ((j + 0.5) / grid.rows) * (spec.yMax - spec.yMin)];
        const [x, y] = mapIn(box, spec, t, v);
        const [dx, dy] = [sx, sy * slope(t, v)];
        const length = Math.hypot(dx, dy) || 1;
        names.push(this.seg(x - (dx / length) * half, y - (dy / length) * half, x + (dx / length) * half, y + (dy / length) * half, { ...o, tone: o.tone ?? "muted" }));
      }
    }
    return names;
  }

  /** the path of a point over a plane: the points `[t, v]` in order joined by lines, and a dot at the last */
  path(box: Box, spec: AxesSpec, points: readonly Point[], o: Base & { weight?: number } = {}): { lines: string[]; dot: string } {
    const at = points.map(([t, v]) => mapIn(box, spec, t, v));
    const lines = at.slice(1).map(([x, y], i) => this.seg(at[i][0], at[i][1], x, y, { ...o, tone: o.tone ?? "one", weight: o.weight ?? 2 }));
    const last = at[at.length - 1] ?? [box.x0, box.y0];
    return { lines, dot: this.dot(last[0], last[1], { ...o, tone: o.tone ?? "one" }) };
  }

  /**
   * a formula at a centre, set as a formula and never as separate labels. `chars` and `rows` are its size in characters and rows of text, `px` its text
   * size in pixels (the main record size when left out); `tex` is read each time the engine reads it, so the colours in it follow the theme
   */
  formula(tex: () => string, x: number, y: number, size: { chars: number; rows?: number; px?: number }, o: Base = {}): string {
    const px = size.px ?? TEXT_SIZES.main;
    const h = unitsOf(this.narrow, px);
    // the decimal signs of the tex are those of the language of the page, whoever wrote the number
    const pose = liveTex({ x, y, w: size.chars * CHAR_W * h, h: (size.rows ?? 1) * h * 1.2, scale: px / TEXT_SIZES.main }, () => localTex(tex()));
    return this.put(this.slot("m", "formula", o.solo), FORMULA, pose, o);
  }

  /**
   * a record with a number in it that follows the picture, such as ds/dt = 10 м/с on a point the reader moves: a formula whose tex is made from its number `value` each
   * frame, and whose number is `follow` of the drawn picture, so the record can never disagree with the picture. its place may follow the picture too, through `link`
   */
  record(tex: (value: number) => string, start: number, follow: (read: Read<Items>) => number, x: number, y: number, size: { chars: number; rows?: number; px?: number }, o: Base = {}): string {
    const px = size.px ?? TEXT_SIZES.main;
    const h = unitsOf(this.narrow, px);
    const def = live<FormulaItem>({ kind: "formula", of: (value: number) => localTex(tex(value)) }, ROLE_TONES.ink);
    const name = this.put(this.slot("m", "record", true), def, { x, y, w: size.chars * CHAR_W * h, h: (size.rows ?? 1) * h * 1.2, scale: px / TEXT_SIZES.main, value: start }, o);
    this.link(name, "value", follow);
    return name;
  }

  /**
   * a formula of several parts that stands in one row where the row fits the width of the field and breaks between its parts into rows where it does not, so a long
   * formula is wrapped on a phone and never made smaller. a part is its tex and its width in characters; `rows` is the rows of text one part takes
   */
  wrapped(parts: readonly { tex: () => string; chars: number }[], x: number, y: number, size: { rows?: number; px?: number } = {}, o: Base = {}): string {
    const px = size.px ?? TEXT_SIZES.main;
    const h = unitsOf(this.narrow, px);
    const room = (this.narrow ? FIELD.narrow.w : FIELD.wide.w) * WRAP_SHARE;
    const rows: (typeof parts)[number][][] = [[]];
    let used = 0;
    for (const part of parts) {
      const width = part.chars * CHAR_W * h;
      if (rows[rows.length - 1].length && used + width > room) {
        rows.push([]);
        used = 0;
      }
      rows[rows.length - 1].push(part);
      used += width;
    }
    const widest = Math.max(...rows.map((row) => row.reduce((sum, part) => sum + part.chars, 0)));
    const tex = () => (rows.length === 1 ? rows[0].map((part) => part.tex()).join("") : `\\begin{gathered}${rows.map((row) => row.map((part) => part.tex()).join("")).join("\\\\")}\\end{gathered}`);
    return this.formula(tex, x, y, { chars: widest, rows: (size.rows ?? 1) + rows.length - 1, px }, o);
  }

  /** a line that ties a part of a formula, or any item, to the item it stands for: from a point near `from` to a point near `to`, both named by the items already on this step */
  tie(from: string, fromAt: Point, to: string, toAt: Point, o: Base & { weight?: number; within?: string } = {}): string {
    // the anchor of an item is its place; a segment's is its far end, which is where it is drawn up to
    const anchor = (name: string): Point => [Number(this.pose[name].x ?? this.pose[name].x1 ?? 0), Number(this.pose[name].y ?? this.pose[name].y1 ?? 0)];
    const [a, b] = [anchor(from), anchor(to)];
    const tone = o.tone ?? "ink";
    const def: TieItem = live<TieItem>({ kind: "tie", from, to, weight: o.weight ?? LINE_WEIGHT, ...(o.within ? { within: o.within } : {}) }, ROLE_TONES[tone]);
    const pose = { dx0: fromAt[0] - a[0], dy0: fromAt[1] - a[1], dx1: toAt[0] - b[0], dy1: toAt[1] - b[1], draw: 1 };
    return this.put(this.slot("w", `${from}_${to}_${tone}${o.within ?? ""}`), def, pose, o);
  }

  /** a panel of numbers: quantities one under another, each a head and rows of values; the height the panel ends at */
  panel(box: Box, list: Quantity[], opt: { hideHeads?: boolean; columns?: number } = {}): number {
    return quantities(this, box, list, opt);
  }

  /**
   * a plane of two numbers with axes, the mark of the unit on each axis and the names of the axes (`right` and `up` are the ids of their words); the plane is fitted to
   * the box with one length of unit on both axes unless `square` is false. it gives back the box the plane takes and the way between stage points and pairs of numbers
   */
  plane(box: Box, spec: PlaneSpec, o: Base & { right?: string; up?: string; square?: boolean } = {}): Plane {
    return planeOn(this, box, spec, o);
  }

  /**
   * a point on a plane that the reader drags with a mouse or a finger without landing on it: it holds the pointer that comes down within `GRAB_PX` pixels of it, a ring shows
   * the reach, and the pair of numbers it stands at is the value of the acts `acts.x` and `acts.y`. the page keeps the pointer with `dragOf`
   */
  mover(plane: Plane, spec: PlaneSpec, from: Point, acts: { x: string; y: string }, o: Base = {}): Mover {
    return moverOn(this, plane, spec, from, acts, o);
  }

  /**
   * the frame of magnification over a plane: the frame the reader moves and sizes (`acts`), and with `to`, the box of the enlargement with the two lines from the corners of
   * the frame to its corners. `view` is the centre and the width the frame starts at, in numbers
   */
  lens(plane: Plane, spec: PlaneSpec, view: { x: number; y: number; w: number }, o: Base & { to?: Box; acts?: { x?: string; y?: string; w?: string } } = {}): Lens {
    return lensOn(this, plane, spec, view, o);
  }

  /**
   * a grid of square cells over a plane box in which the cells that hold the figure are filled; `size` is the side of a cell in numbers, set by the act `act`. the
   * counter is made once for the figure with `counterOf` and given to every step; `sizes` are the sides whose cells are worked out ahead of the reader
   */
  cells(box: Box, range: PlaneSpec, counter: Counter, size: number, o: Base & { act?: string; sizes?: number[]; fill?: Tone } = {}): Cells {
    return cellsOn(this, box, range, counter, size, o);
  }

  /** a layer for a heavy picture under the items of the step: its data is worked out ahead of the reader and its bitmap made once (see `rasterOf`) */
  layer<T>(box: Box, raster: Raster<T>, o: Base = {}): string {
    return layerOn(this, box, raster, o);
  }

  /** what the step has put down so far, as the marks a label keeps clear of: dots, lines, texts, formulas and boxes at their places on this stage */
  standing(): Mark[] {
    const [unit, marks] = [unitPx(this.narrow), [] as Mark[]];
    for (const [name, p] of Object.entries(this.pose)) {
      const def = this.book.items[name];
      if (!def || this.hidden.has(name)) continue;
      const n = (key: string): number => Number(p[key] ?? 0);
      switch (def.kind) {
        case "dot":
          marks.push({ pts: [[n("x"), n("y")]], r: n("size") / unit });
          break;
        case "segment":
          marks.push({ pts: [[n("x0"), n("y0")], [n("x1"), n("y1")]], r: def.weight / 2 / unit });
          break;
        case "frame":
          marks.push({ pts: [[n("x0"), n("y0")], [n("x1"), n("y0")], [n("x1"), n("y1")], [n("x0"), n("y1")], [n("x0"), n("y0")]], r: def.weight / 2 / unit });
          break;
        case "bar":
          marks.push({ box: { x0: n("x") - n("width") / 2, y0: Math.min(n("base"), n("base") + n("height")), x1: n("x") + n("width") / 2, y1: Math.max(n("base"), n("base") + n("height")) } });
          break;
        case "formula":
          marks.push({ box: { x0: n("x") - n("w") / 2, y0: n("y") - n("h") / 2, x1: n("x") + n("w") / 2, y1: n("y") + n("h") / 2 } });
          break;
        case "label":
        case "number": {
          if (def.kind === "label" && def.of) break;
          const text = def.kind === "label" ? String(p.text ?? "") : def.format(n("value"));
          const px = def.kind === "number" ? TEXT_SIZES.number : def.role === "main" || def.role === "reading" ? TEXT_SIZES.main : TEXT_SIZES.label;
          marks.push({ box: textBox(text, [n("x"), n("y")], def.align, unitsOf(this.narrow, px)) });
          break;
        }
        default:
          break;
      }
    }
    return marks;
  }

  /**
   * the centre of a free place for a label of this text near a point, in the room `bounds` (the whole field when left out): the nearest place that keeps the clear space
   * from everything the step has put down and from the marks in `avoid`. the text is set in the size of its role; the label is then put there, centred
   */
  room(text: string, near: Point, o: { role?: Role; bounds?: Box; avoid?: Mark[] } = {}): Point {
    const px = o.role === "main" || o.role === "reading" ? TEXT_SIZES.main : o.role === "number" ? TEXT_SIZES.number : TEXT_SIZES.label;
    const { gap, pad } = spaceAt(unitPx(this.narrow));
    const box = textBox(text, [0, 0], "center", unitsOf(this.narrow, px));
    const size = { w: box.x1 - box.x0 + 2 * pad, h: box.y1 - box.y0 + 2 * pad };
    return freeSpot(near, size, o.bounds ?? this.lay.full, [...this.standing(), ...(o.avoid ?? [])], gap);
  }

  /** the approved text of a label id, centred at the free place nearest a point (see `room`) */
  free(id: string, near: Point, o: Base & { bounds?: Box; avoid?: Mark[]; role?: Role } = {}): string {
    this.book.words.add(id);
    this.words.add(id);
    const { bounds, avoid, ...rest } = o;
    const [x, y] = this.room(this.book.word(id), near, { role: o.role, bounds, avoid });
    return this.lit(x, y, this.book.word(id), { tone: "muted", align: "center", ...rest });
  }
}

/** the box a text takes at a point: its width is its longest line at the width of a glyph of a label, its height its lines at the usual step of lines */
function textBox(text: string, at: Point, align: CanvasTextAlign, height: number): Box {
  const lines = text.split("\n");
  const w = Math.max(...lines.map((line) => line.length)) * GLYPH_SHARE * height;
  const h = height + (lines.length - 1) * height * LINE_STEP;
  const left = align === "right" ? at[0] - w : align === "center" ? at[0] - w / 2 : at[0];
  return { x0: left, y0: at[1] - h / 2, x1: left + w, y1: at[1] + h / 2 };
}

const FORMULA: FormulaItem = live<FormulaItem>({ kind: "formula" }, ROLE_TONES.ink);

/**
 * a step of a chapter as the chapter writes it: its id, the name of its layout, the names of the acts it holds and the function that
 * puts its items on a sheet (it gives back the names of the items that are the main picture of the step); the builder calls it for the wide and for the narrow stage
 */
export type Plan = { id: string; layout: StepLayout; acts?: string[]; build: (sheet: Sheet) => string[] };

/** the steps of a chapter from its plans: both stages of each are built by the same function, neighbouring steps take their pooled items from different pools */
export function stepsOf(book: Book, plans: readonly Plan[]): Step<Items>[] {
  const built = plans.map((plan, i) => {
    const sheets = [false, true].map((narrow) => new Sheet(plan.id, layOf(narrow), i % 2, book));
    const heroes = sheets.map((sheet) => plan.build(sheet));
    // an item that only one stage has would stand on the other at the place the first gives it, and a link or an act would serve one stage only
    const [wideNames, narrowNames] = sheets.map((sheet) => Object.keys(sheet.pose));
    if (wideNames.join() !== narrowNames.join()) {
      const odd = [...wideNames.filter((n) => !narrowNames.includes(n)), ...narrowNames.filter((n) => !wideNames.includes(n))];
      throw new Error(`step ${plan.id}: the wide and the narrow sheet name different items (${odd.join(", ")}); a stage that does not show an item names it with \`hide\`, and one item has one look on both`);
    }
    return { plan, wide: sheets[0], narrow: sheets[1], hero: heroes[0] };
  });
  return built.map((b, i) => {
    // a shared item stays at once only where every neighbour step holds it too
    const neighbours = [built[i - 1], built[i + 1]].filter((n) => n !== undefined);
    const near = new Set(b.wide.shared.filter((name) => neighbours.every((n) => n.wide.shared.includes(name))));
    b.wide.delayUnshared(near);
    b.narrow.delayUnshared(near);
    return {
      id: b.plan.id,
      pose: b.wide.poseOf,
      cues: b.wide.cues,
      narrow: b.narrow.poseOf,
      narrowCues: b.narrow.cues,
      needs: b.wide.needs,
      layout: b.plan.layout,
      hero: b.hero,
      ...(b.plan.acts ? { acts: b.plan.acts } : {}),
    };
  });
}

/** the acts of a book as the scene takes them: the starting value of each by name, the pose it lays over its step on each stage */
export function actsOf(book: Book, starts: Record<string, number>): Record<string, Act<Items>> {
  return Object.fromEntries(
    Object.entries(book.acts).map(([name, act]) => {
      const wide = act.wide ?? act.narrow ?? (() => ({}));
      return [name, { start: starts[name] ?? 0, pose: wide, ...(act.narrow ? { narrow: act.narrow } : {}) }];
    }),
  );
}
