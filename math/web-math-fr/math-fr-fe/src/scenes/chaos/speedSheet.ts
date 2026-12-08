import { INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";
import { plain } from "@/scenes/chaos/speedItems";
import { WORDS, word } from "@/scenes/chaos/speedText";
import { barOf, dotOf, frameOf, labelOf, numberOf, scaleOf, segmentOf } from "@/scenes/stage/items";
import type { Side } from "@/scenes/stage/place";
import type { Lazy } from "@/scenes/stage/prepare";
import type { Cue, Item, Items, Link, Pose, Read } from "@/scenes/stage/types";

/**
 * the sheet of a step: the pose and the cues of one step on one stage, built by calls that name what the picture holds.
 * wide and narrow sheets of a step make the same calls in the same order, so they give every item the same name.
 * the items are pooled: a step takes its dots, lines, labels and numbers from the pool of its parity, by kind and look,
 * so the scene holds a few hundred items for 28 steps and two neighbouring steps never share an item that would glide
 */
export type Box = { x0: number; y0: number; x1: number; y1: number };
export type Lay = {
  narrow: boolean;
  /** the whole stage, the graph and the panel beside it (under it on a phone) */
  full: Box;
  chart: Box;
  side: Box;
  /** the same with more room for tables beside the graph */
  chartT: Box;
  sideT: Box;
  /** n graph boxes one under another, the first at the top */
  bands: (n: number) => Box[];
};

/** every item of the scene, by name, filled while the sheets are built */
export const ITEMS: Items = {};

/** the links of the scene, set from the drawn picture: they read items by name, so one list serves both stages */
export const LINKS: Link<Items>[] = [];

/** the pose an act lays over its step, for each stage, by the name of the act */
type ActPose = (value: number) => Pose<Items>;
export const ACTS: Record<string, { wide?: ActPose; narrow?: ActPose }> = {};

const TONES = { ink: () => INK, muted: () => MUTED, one: () => ONE, two: () => TWO, sky: () => SKY };
export type Tone = keyof typeof TONES;

const APPEAR_OVER = 0.3;
// what the step before leaves fades out in half a second, so nothing of this step comes in sooner: a new item
// never stands on one that is still going out
const ENTER_AFTER = 0.6;
const DRAW_OVER = 0.6;
const DOT_SIZE = 4;
const LINE_WEIGHT = 1;
// a counter shows whole units: a value a little short of a whole one still shows it
const WHOLE_UP = 0.001;

type Loose = Record<string, number | string>;
/** `hide` leaves the item out on a phone; `off` starts it at no opacity with no cue, for an act or a link to bring in; `solo` keeps it out of the pool, for an item a link sets */
type Base = { tone?: Tone; at?: number; over?: number; hide?: boolean; off?: boolean; solo?: boolean };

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

  private put(name: string, def: Item, props: Loose, o: Base, stays = false): string {
    ITEMS[name] ??= def;
    if (o.hide && this.narrow) {
      this.pose[name] = { alpha: 0 };
      return name;
    }
    if (stays && o.at === undefined && !o.off) {
      this.pose[name] = { ...props };
      return name;
    }
    this.pose[name] = { ...props, alpha: 0 };
    if (!o.off) this.cue(name, "alpha", 1, Math.max(o.at ?? 0, ENTER_AFTER), APPEAR_OVER);
    return name;
  }

  /** the shared items that neither neighbour step holds come in after the step before has gone out, like every other item */
  delayUnshared(neighbours: ReadonlySet<string>): void {
    for (const name of this.shared) {
      if (neighbours.has(name) || this.pose[name]?.alpha === 0) continue;
      this.pose[name] = { ...this.pose[name], alpha: 0 };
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
    if (!this.narrow) LINKS.push({ item, prop, of } as Link<Items>);
  }

  /** the pose an act of this step lays over it on this stage */
  act(name: string, pose: (value: number) => Record<string, object>): void {
    ACTS[name] = { ...ACTS[name], [this.narrow ? "narrow" : "wide"]: pose as unknown as ActPose };
  }

  dot(x: number, y: number, o: Base & { size?: number } = {}): string {
    const tone = o.tone ?? "ink";
    return this.put(this.slot("d", tone, o.solo), dotOf(TONES[tone]), { x, y, size: o.size ?? DOT_SIZE }, o);
  }

  seg(x0: number, y0: number, x1: number, y1: number, o: Base & { weight?: number } = {}): string {
    const [tone, weight] = [o.tone ?? "ink", o.weight ?? LINE_WEIGHT];
    const name = this.slot("s", `${tone}${weight}`, o.solo);
    ITEMS[name] ??= segmentOf(TONES[tone], weight);
    if (o.hide && this.narrow) {
      this.pose[name] = { alpha: 0 };
      return name;
    }
    this.pose[name] = { x0, y0, x1, y1, draw: o.at === undefined ? 1 : 0, alpha: 0 };
    this.cue(name, "alpha", 1, ENTER_AFTER, APPEAR_OVER);
    if (o.at !== undefined) this.cue(name, "draw", 1, Math.max(o.at, ENTER_AFTER), o.over ?? DRAW_OVER);
    return name;
  }

  scale(x0: number, y0: number, x1: number, y1: number, divisions: number, o: Base = {}): string {
    const tone = o.tone ?? "muted";
    return this.put(this.slot("c", `${tone}${divisions}`), scaleOf(TONES[tone], divisions), { x0, y0, x1, y1, draw: 1 }, o);
  }

  frame(x0: number, y0: number, x1: number, y1: number, o: Base & { weight?: number } = {}): string {
    const [tone, weight] = [o.tone ?? "muted", o.weight ?? LINE_WEIGHT];
    return this.put(this.slot("f", `${tone}${weight}`), frameOf(TONES[tone], weight), { x0, y0, x1, y1 }, o);
  }

  bar(x: number, base: number, height: number, width: number, o: Base = {}): string {
    const tone = o.tone ?? "one";
    return this.put(this.slot("b", tone, o.solo), barOf(TONES[tone]), { x, base, height, width }, o);
  }

  num(x: number, y: number, value: number, o: Base & { align?: CanvasTextAlign; whole?: boolean } = {}): string {
    const [tone, align] = [o.tone ?? "ink", o.align ?? "center"];
    const format = o.whole ? (v: number) => String(Math.floor(v + WHOLE_UP)) : plain;
    return this.put(this.slot("n", `${tone}${align}${o.whole ? "w" : ""}`, o.solo), numberOf(TONES[tone], align, format), { x, y, value }, o);
  }

  /** text at its own place: the approved text of a label id */
  label(id: string, x: number, y: number, o: Base & { align?: CanvasTextAlign } = {}): string {
    WORDS.add(id);
    this.words.add(id);
    return this.lit(x, y, word(id), { tone: "muted", ...o });
  }

  /** a literal text, a calc line or a notation, at its own place */
  lit(x: number, y: number, text: string, o: Base & { align?: CanvasTextAlign } = {}): string {
    const [tone, align] = [o.tone ?? "ink", o.align ?? "left"];
    return this.put(this.slot("l", `${tone}${align}`), labelOf(TONES[tone], align), { x, y, text }, o);
  }

  /** a literal text that stands beside an item, where the engine finds clear room for it */
  tag(target: string, text: string, o: Base & { sides?: Side[] } = {}): string {
    const tone = o.tone ?? "ink";
    const look = `${target}${tone}${(o.sides ?? []).join("-")}`;
    return this.put(this.slot("t", look), labelOf(TONES[tone], "center", { of: target, ...(o.sides ? { sides: o.sides } : {}) }), { text }, o);
  }

  /** the approved text of a label id, beside an item */
  say(target: string, id: string, o: Base & { sides?: Side[] } = {}): string {
    WORDS.add(id);
    this.words.add(id);
    return this.tag(target, word(id), { tone: "muted", ...o });
  }
}
