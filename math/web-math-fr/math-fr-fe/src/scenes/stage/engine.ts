import { MAX_DT, moveToward } from "@/scenes/stage/hold";
import { drawerOf } from "@/scenes/stage/kinds";
import type { Act, Input, Item, Items, Link, Pose, Props, Read, Scene, State, Step } from "@/scenes/stage/types";

// the seconds a value takes to reach a new aim unless a cue gives its own time
export const MOVE_TIME = 0.5;
// below this opacity an item is hidden: its other values are put at their aims at once, where no one sees them
export const HIDDEN = 0.01;
// the fastest a value moves, in its own units a second: shares of a whole, pixels of a dot, stage units, a number
const SHARE_RATE = 3;
const STAGE_RATE = 60;
const NUMBER_RATE = 1000;
const RATES: Record<string, number> = { alpha: SHARE_RATE, draw: SHARE_RATE, value: NUMBER_RATE };

/** the most a value of this property moves in a second, in its own units */
export const rateOf = (prop: string): number => RATES[prop] ?? STAGE_RATE;

/** the name a value of an item goes by in the cells of a state */
export const cellOf = (item: string, prop: string) => `${item}.${prop}`;

/** every property of an item that is held, alpha first */
export const propsOf = (item: Item): string[] => ["alpha", ...Object.keys(drawerOf(item).start(item))];

// only the items give the scene its type; the steps, acts and links are checked against it
type Spec<Is extends Items> = { items: Is; steps: Step<NoInfer<Is>>[]; acts?: Record<string, Act<NoInfer<Is>>>; links?: Link<NoInfer<Is>>[] };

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
    for (const cue of step.cues ?? []) {
      if (!(cue.item in step.pose)) throw new Error(`step ${step.id}: cue on ${cue.item}, which the pose does not name`);
    }
    for (const act of step.acts ?? []) {
      if (!(act in acts)) throw new Error(`step ${step.id}: no act ${act}`);
    }
    return { ...step, cues: [...(step.cues ?? [])].sort((a, b) => a.at - b.at) };
  });
  return { items: spec.items, steps, acts, links: spec.links ?? [] };
}

/** the starting values of every act, by name */
export const actValues = <Is extends Items>(scene: Scene<Is>): Record<string, number> =>
  Object.fromEntries(Object.entries(scene.acts).map(([name, act]) => [name, act.start]));

type Pose0 = Record<string, Record<string, number | string> | undefined>;

/** the pose of a step with the poses of its acts laid over it */
function poseOf<Is extends Items>(scene: Scene<Is>, step: number, values: Record<string, number>): Pose0 {
  const s = scene.steps[step];
  const out: Pose0 = {};
  const lay = (pose: Pose<Is>) => {
    for (const [name, own] of Object.entries(pose)) out[name] = { ...out[name], ...own };
  };
  lay(s.pose);
  for (const name of s.acts ?? []) lay(scene.acts[name].pose(values[name] ?? scene.acts[name].start));
  return out;
}

type Aim = { item: string; prop: string; to: number; over: number };
type Aims = { aims: Record<string, Aim>; texts: Record<string, string> };

/**
 * what every value of the picture is going to at this age of the step. an item named in the pose goes to the
 * pose's values and to its own start for what the pose leaves out, so a step looks the same however it was
 * reached; an item not named goes to opacity 0 and keeps its other values. cues that have come by this age
 * then replace the aims they name
 */
function aimsOf<Is extends Items>(scene: Scene<Is>, step: number, values: Record<string, number>, age: number): Aims {
  const pose = poseOf(scene, step, values);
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
  for (const cue of scene.steps[step].cues ?? []) {
    if (cue.at <= age) aim(cue.item, cue.prop, cue.to, cue.over);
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
  return { t, step, age: 0, cells, texts };
};

/** what the drawn picture says, for the links and for a page that reads it */
export function readOf<Is extends Items>(scene: Scene<Is>, state: Pick<State, "cells">): Read<Is> {
  const groups = Object.entries(scene.items).filter((e): e is [string, Extract<Item, { kind: "group" }>] => e[1].kind === "group");
  const alpha = (item: string): number => {
    let a = state.cells[cellOf(item, "alpha")].v;
    for (const [name, def] of groups) if (def.members.includes(item)) a *= state.cells[cellOf(name, "alpha")].v;
    return a;
  };
  return {
    alpha,
    value: (item, prop) => (prop === "alpha" ? alpha(item) : state.cells[cellOf(item, prop)].v),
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
export function settle<Is extends Items>(scene: Scene<Is>, input: Pick<Input, "step" | "values" | "t">): State {
  const state = blank(scene, input.t, input.step);
  const { aims, texts } = aimsOf(scene, input.step, input.values, Infinity);
  for (const [key, a] of Object.entries(aims)) state.cells[key] = { v: a.to, to: a.to, rate: 0 };
  Object.assign(state.texts, texts);
  return linked(scene, { ...state, age: Infinity });
}

/** whether the picture is already going to everything the step asks for at its age, as a stopped picture stays only then */
function aimedAt<Is extends Items>(scene: Scene<Is>, state: State, input: Input): boolean {
  const { aims, texts } = aimsOf(scene, input.step, input.values, state.age);
  const free = new Set(scene.links.map((l) => cellOf(l.item, l.prop)));
  return Object.entries(aims).every(([key, a]) => free.has(key) || state.cells[key].to === a.to) && Object.entries(texts).every(([name, s]) => state.texts[name] === s);
}

function move<Is extends Items>(scene: Scene<Is>, base: State, input: Input, age: number, dt: number): State {
  const { aims, texts } = aimsOf(scene, input.step, input.values, age);
  const cells: State["cells"] = {};
  for (const [key, was] of Object.entries(base.cells)) {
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
  return linked(scene, { t: input.t, step: input.step, age, cells, texts: { ...base.texts, ...texts } });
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
  return move(scene, base, input, entered ? 0 : base.age + dt, dt);
}
