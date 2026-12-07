import type { StageSize } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { MAX_DT, moveToward } from "@/scenes/stage/hold";
import { drawerOf } from "@/scenes/stage/kinds";
import type { Act, ActValues, Cue, Input, Item, Items, Link, Pose, Props, Read, Scene, State, Step } from "@/scenes/stage/types";

// the seconds a value takes to reach a new aim unless a cue gives its own time
export const MOVE_TIME = 0.5;
// below this opacity an item is hidden: its other values are put at their aims at once, where no one sees them
export const HIDDEN = 0.01;
// the fastest a value moves, in its own units a second: shares of a whole, pixels of a dot, stage units, a number
const SHARE_RATE = 3;
const STAGE_RATE = 60;
const NUMBER_RATE = 1000;
const RATES: Record<string, number> = { alpha: SHARE_RATE, draw: SHARE_RATE, value: NUMBER_RATE };
// the trail of a dot: it takes a new point when the dot has moved this far (stage units), keeps this many points,
// and starts again when the dot jumps this far in one frame (a link or a cue that puts it elsewhere)
const TRAIL_STEP = 0.4;
const TRAIL_POINTS = 90;
const TRAIL_JUMP = 25;
// a trail is on while the dot's own `trail` value is at least this
const TRAIL_ON = 0.5;

/** the most a value of this property moves in a second, in its own units */
export const rateOf = (prop: string): number => RATES[prop] ?? STAGE_RATE;

/** the name a value of an item goes by in the cells of a state */
export const cellOf = (item: string, prop: string) => `${item}.${prop}`;

/** every property of an item that is held, alpha first */
export const propsOf = (item: Item): string[] => ["alpha", ...Object.keys(drawerOf(item).start(item))];

// only the items give the scene its type; the steps, acts and links are checked against it
type Spec<Is extends Items> = { items: Is; steps: Step<NoInfer<Is>>[]; acts?: Record<string, Act<NoInfer<Is>>>; links?: Link<NoInfer<Is>>[]; narrow?: StageSize; wide?: StageSize };

/** a scene checked once, when it is made: every name a step, cue, act, group or label uses is an item of the scene */
export function defineScene<Is extends Items>(spec: Spec<Is>): Scene<Is> {
  const names = new Set(Object.keys(spec.items));
  const acts = spec.acts ?? {};
  const known = (name: string, where: string) => {
    if (!names.has(name)) throw new Error(`${where}: no item ${name}`);
  };
  for (const [name, item] of Object.entries(spec.items)) {
    if (item.kind === "group") item.members.forEach((m) => known(m, `group ${name}`));
    if (item.kind === "label" && item.of) known(item.of, `label ${name}`);
  }
  const ids = new Set<string>();
  const steps = spec.steps.map((step) => {
    if (ids.has(step.id)) throw new Error(`step ${step.id} twice`);
    ids.add(step.id);
    for (const name of Object.keys(step.pose)) known(name, `step ${step.id}`);
    for (const name of Object.keys(step.narrow ?? {})) known(name, `step ${step.id} narrow`);
    for (const cue of [...(step.cues ?? []), ...(step.narrowCues ?? [])]) {
      if (!(cue.item in step.pose) && !(cue.item in (step.narrow ?? {}))) throw new Error(`step ${step.id}: cue on ${cue.item}, which the pose does not name`);
    }
    for (const act of step.acts ?? []) {
      if (!(act in acts)) throw new Error(`step ${step.id}: no act ${act}`);
    }
    const byTime = (cues: Cue<Is>[]) => [...cues].sort((a, b) => a.at - b.at);
    return { ...step, cues: byTime(step.cues ?? []), ...(step.narrowCues ? { narrowCues: byTime(step.narrowCues) } : {}) };
  });
  return { items: spec.items, steps, acts, links: spec.links ?? [], ...(spec.narrow ? { narrow: spec.narrow } : {}), ...(spec.wide ? { wide: spec.wide } : {}) };
}

/** the starting values of every act, by name */
export const actValues = <Is extends Items>(scene: Scene<Is>): Record<string, number> =>
  Object.fromEntries(Object.entries(scene.acts).map(([name, act]) => [name, act.start]));

type Pose0 = Record<string, Record<string, number | string> | undefined>;

/**
 * the pose of a step with the poses of its acts laid over it; on a narrow canvas the narrow pose of the step is
 * laid over the pose first, and the narrow pose of each act over the act's. `acted` holds the cells an act names
 */
function poseOf<Is extends Items>(scene: Scene<Is>, step: number, values: Record<string, number>, narrow: boolean): { pose: Pose0; acted: Set<string> } {
  const s = scene.steps[step];
  const out: Pose0 = {};
  const acted = new Set<string>();
  const lay = (pose: Pose<Is>, by?: string) => {
    for (const [name, own] of Object.entries(pose)) {
      out[name] = { ...out[name], ...own };
      if (by) for (const prop of Object.keys(own as object)) acted.add(cellOf(name, prop));
    }
  };
  lay(s.pose);
  if (narrow && s.narrow) lay(s.narrow);
  for (const name of s.acts ?? []) {
    const act = scene.acts[name];
    const value = values[name] ?? act.start;
    lay(act.pose(value), name);
    if (narrow && act.narrow) lay(act.narrow(value), name);
  }
  return { pose: out, acted };
}

/** the cues of a step on this width */
const cuesOf = <Is extends Items>(s: Step<Is>, narrow: boolean): Cue<Is>[] => (narrow && s.narrowCues ? s.narrowCues : (s.cues ?? []));

/** the value a cue moves to, which may depend on the values of the acts */
const cueTo = (to: number | ((values: ActValues) => number), values: ActValues): number => (typeof to === "function" ? to(values) : to);

type Aim = { item: string; prop: string; to: number; over: number };
type Aims = { aims: Record<string, Aim>; texts: Record<string, string> };

/**
 * what every value of the picture is going to at this age of the step. an item named in the pose goes to the
 * pose's values and to its own start for what the pose leaves out, so a step looks the same however it was
 * reached; an item not named goes to opacity 0 and keeps its other values. cues that have come by this age
 * then replace the aims they name, except that a plain number does not take the aim from a value an act names
 */
function aimsOf<Is extends Items>(scene: Scene<Is>, step: number, values: Record<string, number>, age: number, narrow: boolean): Aims {
  const { pose, acted } = poseOf(scene, step, values, narrow);
  const aims: Record<string, Aim> = {};
  const texts: Record<string, string> = {};
  const aim = (item: string, prop: string, to: number, over = MOVE_TIME) => {
    aims[cellOf(item, prop)] = { item, prop, to, over };
  };
  for (const [name, def] of Object.entries(scene.items)) {
    const given = pose[name];
    if (!given) {
      aim(name, "alpha", 0);
      continue;
    }
    const start = drawerOf(def).start(def);
    for (const prop of Object.keys(start)) aim(name, prop, Number(given[prop] ?? start[prop]));
    aim(name, "alpha", Number(given.alpha ?? 1));
    if (def.kind === "label") texts[name] = String(given.text ?? "");
  }
  for (const cue of cuesOf(scene.steps[step], narrow)) {
    if (cue.at > age) continue;
    if (typeof cue.to === "number" && acted.has(cellOf(cue.item, cue.prop))) continue;
    aim(cue.item, cue.prop, cueTo(cue.to, values), cue.over);
  }
  return { aims, texts };
}

const blank = <Is extends Items>(scene: Scene<Is>, t: number, step: number): State => {
  const cells: State["cells"] = {};
  const texts: State["texts"] = {};
  for (const [name, def] of Object.entries(scene.items)) {
    const start = drawerOf(def).start(def);
    for (const prop of Object.keys(start)) cells[cellOf(name, prop)] = { v: start[prop], to: start[prop], rate: 0 };
    cells[cellOf(name, "alpha")] = { v: 0, to: 0, rate: 0 };
    if (def.kind === "label") texts[name] = "";
  }
  return { t, step, age: 0, cells, texts, trails: {} };
};

/** what the drawn picture says, for the links and for a page that reads it */
export function readOf<Is extends Items>(scene: Scene<Is>, state: Pick<State, "cells"> & { t?: number }): Read<Is> {
  const groups = Object.entries(scene.items).filter((e): e is [string, Extract<Item, { kind: "group" }>] => e[1].kind === "group");
  const alpha = (item: string): number => {
    let a = state.cells[cellOf(item, "alpha")].v;
    for (const [name, def] of groups) if (def.members.includes(item)) a *= state.cells[cellOf(name, "alpha")].v;
    return a;
  };
  return {
    alpha,
    value: (item, prop) => (prop === "alpha" ? alpha(item) : state.cells[cellOf(item, prop)].v),
    loop: (seconds) => (((state.t ?? 0) % seconds) + seconds) % seconds / seconds,
  };
}

/** the values of an item as the picture holds them now */
export function valuesOf(state: Pick<State, "cells">, item: string): Props {
  const out: Props = {};
  const head = `${item}.`;
  for (const [key, cell] of Object.entries(state.cells)) if (key.startsWith(head)) out[key.slice(head.length)] = cell.v;
  return out;
}

function linked<Is extends Items>(scene: Scene<Is>, state: State): State {
  if (!scene.links.length) return state;
  const cells = { ...state.cells };
  const next = { ...state, cells };
  const read = readOf(scene, next);
  for (const link of scene.links) {
    const v = link.of(read);
    cells[cellOf(link.item, link.prop)] = { v, to: v, rate: 0 };
  }
  return next;
}

/** every value at its aim, with every cue of the step played: the picture as it stands when the step is over */
export function settle<Is extends Items>(scene: Scene<Is>, input: Pick<Input, "step" | "values" | "t"> & { narrow?: boolean }): State {
  const state = blank(scene, input.t, input.step);
  const { aims, texts } = aimsOf(scene, input.step, input.values, Infinity, input.narrow === true);
  const free = linkedKeys(scene);
  // a linked value is not set from the pose: the link gives it, from the blank picture, as it does on the first frame
  for (const [key, a] of Object.entries(aims)) if (!free.has(key)) state.cells[key] = { v: a.to, to: a.to, rate: 0 };
  Object.assign(state.texts, texts);
  return linked(scene, { ...state, age: Infinity });
}

/** the cells whose values the links give, from the picture of the frame */
const linkedKeys = <Is extends Items>(scene: Scene<Is>): Set<string> => new Set(scene.links.map((l) => cellOf(l.item, l.prop)));

/** whether the picture is already going to everything the step asks for at its age, as a stopped picture stays only then */
function aimedAt<Is extends Items>(scene: Scene<Is>, state: State, input: Input): boolean {
  const { aims, texts } = aimsOf(scene, input.step, input.values, state.age, input.narrow === true);
  const free = linkedKeys(scene);
  return Object.entries(aims).every(([key, a]) => free.has(key) || state.cells[key].to === a.to) && Object.entries(texts).every(([name, s]) => state.texts[name] === s);
}

/** the trails of the dots after a frame: a dot that is shown and has a trail on adds the place it has come to; a step entered, a dot hidden or a jump starts it again */
function trailsOf<Is extends Items>(scene: Scene<Is>, state: State, was: State["trails"], entered: boolean): State["trails"] {
  const read = readOf(scene, state);
  const out: State["trails"] = {};
  for (const [name, def] of Object.entries(scene.items)) {
    if (def.kind !== "dot" || entered || read.alpha(name) < HIDDEN) continue;
    const own = valuesOf(state, name);
    if (own.trail < TRAIL_ON) continue;
    const at: Point = [own.x, own.y];
    const kept = was[name] ?? [];
    const last = kept.at(-1);
    const gap = last ? Math.hypot(at[0] - last[0], at[1] - last[1]) : 0;
    if (!last || gap > TRAIL_JUMP) out[name] = [at];
    else out[name] = gap >= TRAIL_STEP ? [...kept, at].slice(-TRAIL_POINTS) : kept;
  }
  return out;
}

function move<Is extends Items>(scene: Scene<Is>, base: State, input: Input, age: number, dt: number, entered: boolean): State {
  const { aims, texts } = aimsOf(scene, input.step, input.values, age, input.narrow === true);
  const free = linkedKeys(scene);
  const cells: State["cells"] = {};
  for (const [key, was] of Object.entries(base.cells)) {
    // a linked value stays as it was until its link is read, so a link that reads its own value reads the one it gave
    if (free.has(key)) {
      cells[key] = was;
      continue;
    }
    const a = aims[key];
    let { v, to, rate } = was;
    if (a && a.to !== to) {
      // an item that cannot be seen takes its new values at once
      const unseen = a.prop !== "alpha" && base.cells[cellOf(a.item, "alpha")].v < HIDDEN;
      to = a.to;
      if (unseen) v = to;
      rate = Math.min(rateOf(a.prop), Math.abs(to - v) / a.over);
    }
    cells[key] = { v: moveToward(v, to, rate * dt), to, rate };
  }
  const next = linked(scene, { t: input.t, step: input.step, age, cells, texts: { ...base.texts, ...texts }, trails: {} });
  return { ...next, trails: trailsOf(scene, next, base.trails, entered) };
}

/**
 * the next state of the picture: the scene, the state of the frame before (or null), and the step, the values of
 * the acts, the clock time and whether it is running. nothing here touches a canvas and nothing is kept outside
 * the arguments, so the same arguments give the same state. a step entered again plays its cues again from its
 * entry; a value that is on its way turns to a new aim from where it stands; a picture that is not running stays
 * as it is, and settles at once only when the step or an act changes under it
 */
export function advance<Is extends Items>(scene: Scene<Is>, prev: State | null, input: Input): State {
  const fresh = prev === null || input.t < prev.t;
  const base = fresh ? blank(scene, input.t, input.step) : prev;
  const entered = fresh || base.step !== input.step;
  if (!input.playing) return !entered && aimedAt(scene, base, input) ? base : settle(scene, input);
  const dt = fresh ? 0 : Math.min(MAX_DT, Math.max(0, input.t - base.t));
  return move(scene, base, input, entered ? 0 : base.age + dt, dt, entered);
}
