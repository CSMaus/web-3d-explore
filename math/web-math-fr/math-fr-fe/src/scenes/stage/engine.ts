import { WIDE_STAGE } from "@/scenes/kit";
import type { StageSize, View } from "@/scenes/kit";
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
const RATES: Record<string, number> = { alpha: SHARE_RATE, draw: SHARE_RATE, side: SHARE_RATE, value: NUMBER_RATE };
// the opacity of a side item, whose `side` is 1: the items of the step before and the hints stand back
export const SIDE_ALPHA = 0.6;
// the held values of the camera, under this name in the cells of a state
export const CAMERA = "camera";
const VIEW_PROPS = ["x0", "y0", "x1", "y1"] as const;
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

// the names the engine itself gives every item: no property of an item may take them (`side` only where a scene has a camera)
const ENGINE_PROPS = ["alpha", "side"];
const STARTS = { plain: new WeakMap<Item, Props>(), camera: new WeakMap<Item, Props>() };

/** the values of an item before a pose names them: those of its kind, and in a scene with a camera `side`, which every item has; worked out once for an item */
export const startOf = (item: Item, camera = false): Props => {
  const held = camera ? STARTS.camera : STARTS.plain;
  const known = held.get(item);
  if (known) return known;
  const start = { ...(camera ? { side: 0 } : {}), ...drawerOf(item).start(item) };
  held.set(item, start);
  return start;
};

/** every property of an item that is held, alpha first */
export const propsOf = (item: Item, camera = false): string[] => ["alpha", ...Object.keys(startOf(item, camera))];

/** the opacity a shown item is drawn with, from its own `alpha` and, in a scene with a camera, its `side`; without a camera a property of that name is the item's own */
const shaded = (cells: State["cells"], item: string, camera: boolean): number => cells[cellOf(item, "alpha")].v * (camera ? 1 - (1 - SIDE_ALPHA) * (cells[cellOf(item, "side")]?.v ?? 0) : 1);

// only the items give the scene its type; the steps, acts and links are checked against it
type Spec<Is extends Items> = { items: Is; steps: Step<NoInfer<Is>>[]; acts?: Record<string, Act<NoInfer<Is>>>; links?: Link<NoInfer<Is>>[]; narrow?: StageSize; wide?: StageSize; camera?: boolean; oldType?: boolean };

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
    if (item.kind === "tie") [item.from, item.to].forEach((m) => known(m, `tie ${name}`));
    if (item.kind === "custom" || item.kind === "layer") {
      for (const prop of item.props) {
        if (ENGINE_PROPS.includes(prop) && (prop !== "side" || spec.camera)) throw new Error(`item ${name}: the property ${prop} is a name the engine uses`);
      }
      for (const prop of Object.keys(item.defaults ?? {})) {
        if (!item.props.includes(prop)) throw new Error(`item ${name}: a default for ${prop}, which is not one of its properties`);
      }
    }
  }
  const ids = new Set<string>();
  const steps = spec.steps.map((step) => {
    if (ids.has(step.id)) throw new Error(`step ${step.id} twice`);
    ids.add(step.id);
    for (const name of heroesOf(step)) known(name, `step ${step.id} hero`);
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
  const scene = { items: spec.items, steps, acts, links: spec.links ?? [], ...(spec.narrow ? { narrow: spec.narrow } : {}), ...(spec.wide ? { wide: spec.wide } : {}), ...(spec.camera ? { camera: true } : {}), ...(spec.oldType ? { oldType: true } : {}) };
  if (scene.camera) valued(scene);
  return scene;
}

/** the names of the items a step lists as its main picture: `hero` is a name or a list of names */
export const heroesOf = <Is extends Items>(step: Step<Is>): string[] => (step.hero === undefined ? [] : typeof step.hero === "string" ? [step.hero] : [...step.hero]);

/**
 * a property left without a value hides the picture and no error says why, so a scene with a camera is refused when a shown
 * `custom` or `layer` item has a property that no pose, act, cue or link of the step gives, and the item has no default for it,
 * or when the value given is not a number. nothing is read from a pose but the values of such properties, so a text that is
 * worked out when asked for is left alone
 */
function valued<Is extends Items>(scene: Scene<Is>): void {
  const linked = new Set(scene.links.map((l) => cellOf(l.item, l.prop)));
  const starts = actValues(scene);
  for (const narrow of scene.narrow ? [false, true] : [false]) {
    scene.steps.forEach((step) => {
      const given: Record<string, Record<string, unknown>> = {};
      const lay = (pose: Pose<Is>) => {
        for (const [name, own] of Object.entries(pose)) {
          const def = scene.items[name];
          if (!own || (def.kind !== "custom" && def.kind !== "layer")) {
            given[name] ??= {};
            continue;
          }
          given[name] = { ...given[name], ...Object.fromEntries(def.props.map((prop) => [prop, (own as Record<string, unknown>)[prop]]).filter(([, v]) => v !== undefined)) };
        }
      };
      lay(step.pose);
      if (narrow && step.narrow) lay(step.narrow);
      for (const name of step.acts ?? []) {
        lay(scene.acts[name].pose(starts[name]));
        if (narrow && scene.acts[name].narrow) lay(scene.acts[name].narrow(starts[name]));
      }
      const cued = new Set(cuesOf(step, narrow).map((c) => cellOf(c.item, c.prop)));
      const where = narrow ? " on a narrow canvas" : "";
      for (const [name, own] of Object.entries(given)) {
        const def = scene.items[name];
        if (def.kind !== "custom" && def.kind !== "layer") continue;
        for (const prop of def.props) {
          const key = cellOf(name, prop);
          if (prop in own && typeof own[prop] === "number" && Number.isNaN(own[prop])) throw new Error(`step ${step.id}: item ${name} has NaN for the property ${prop}${where}`);
          if (!(prop in own) && !(prop in (def.defaults ?? {})) && !cued.has(key) && !linked.has(key)) throw new Error(`step ${step.id}: item ${name} has no value for the property ${prop}${where}`);
        }
      }
    });
  }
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
function aimsOf<Is extends Items>(scene: Scene<Is>, step: number, values: Record<string, number>, age: number, narrow: boolean, view?: View): Aims {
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
    const start = startOf(def, scene.camera);
    for (const prop of Object.keys(start)) aim(name, prop, Number(given[prop] ?? start[prop]));
    aim(name, "alpha", Number(given.alpha ?? 1));
    // the tex of a record with a number in it comes from its number, in `linked`
    if (def.kind === "label" || (def.kind === "formula" && !def.of)) texts[name] = String(given.text ?? "");
  }
  if (scene.camera && view) for (const prop of VIEW_PROPS) aim(CAMERA, prop, view[prop]);
  for (const cue of cuesOf(scene.steps[step], narrow)) {
    if (cue.at > age) continue;
    if (typeof cue.to === "number" && acted.has(cellOf(cue.item, cue.prop))) continue;
    aim(cue.item, cue.prop, cueTo(cue.to, values), cue.over);
  }
  return { aims, texts };
}

const blank = <Is extends Items>(scene: Scene<Is>, t: number, step: number, view?: View, narrow = false): State => {
  const cells: State["cells"] = {};
  const texts: State["texts"] = {};
  for (const [name, def] of Object.entries(scene.items)) {
    const start = startOf(def, scene.camera);
    for (const prop of Object.keys(start)) cells[cellOf(name, prop)] = { v: start[prop], to: start[prop], rate: 0 };
    cells[cellOf(name, "alpha")] = { v: 0, to: 0, rate: 0 };
    if (def.kind === "label" || def.kind === "formula") texts[name] = "";
  }
  if (scene.camera) {
    // without a view the camera looks at the whole stage the canvas is laid out on: the narrow stage on a narrow canvas
    const whole = narrow && scene.narrow ? scene.narrow : (scene.wide ?? WIDE_STAGE);
    const first: View = view ?? { x0: 0, y0: 0, x1: whole.w, y1: whole.h };
    for (const prop of VIEW_PROPS) cells[cellOf(CAMERA, prop)] = { v: first[prop], to: first[prop], rate: 0 };
  }
  return { t, step, age: 0, cells, texts, trails: {} };
};

const PARENTS = new WeakMap<object, Map<string, string[]>>();

/** for each item, the groups that list it, found once for a scene: an item is drawn at the opacity of every one of them */
function groupsOf<Is extends Items>(scene: Scene<Is>): Map<string, string[]> {
  const known = PARENTS.get(scene);
  if (known) return known;
  const parents = new Map<string, string[]>();
  for (const [name, def] of Object.entries(scene.items)) {
    if (def.kind === "group") for (const member of def.members) parents.set(member, [...(parents.get(member) ?? []), name]);
  }
  PARENTS.set(scene, parents);
  return parents;
}

/** what the drawn picture says, for the links and for a page that reads it */
export function readOf<Is extends Items>(scene: Scene<Is>, state: Pick<State, "cells"> & { t?: number }): Read<Is> {
  const groups = groupsOf(scene);
  const camera = Boolean(scene.camera);
  const alpha = (item: string): number => {
    let a = shaded(state.cells, item, camera);
    for (const name of groups.get(item) ?? []) a *= shaded(state.cells, name, camera);
    return a;
  };
  return {
    alpha,
    value: (item, prop) => (prop === "alpha" ? alpha(item) : state.cells[cellOf(item, prop)].v),
    loop: (seconds) => (((state.t ?? 0) % seconds) + seconds) % seconds / seconds,
  };
}

/** the part of the stage the camera of a state is looking at */
export const viewOf = (state: Pick<State, "cells">): View => {
  const at = (prop: (typeof VIEW_PROPS)[number]) => state.cells[cellOf(CAMERA, prop)].v;
  return { x0: at("x0"), y0: at("y0"), x1: at("x1"), y1: at("y1") };
};

/** the values of an item as the picture holds them now */
export function valuesOf(state: Pick<State, "cells">, item: string): Props {
  let by = BY_ITEM.get(state.cells);
  if (!by) {
    by = new Map();
    for (const [key, cell] of Object.entries(state.cells)) {
      const dot = key.lastIndexOf(".");
      const own = by.get(key.slice(0, dot)) ?? {};
      own[key.slice(dot + 1)] = cell.v;
      by.set(key.slice(0, dot), own);
    }
    BY_ITEM.set(state.cells, by);
  }
  return by.get(item) ?? {};
}

// the values of every item of a set of cells, grouped once: a set of cells is not changed after a frame is made from it
const BY_ITEM = new WeakMap<State["cells"], Map<string, Props>>();

/** the formulas whose tex is made from their number, found once for a scene */
const LIVE = new WeakMap<object, [string, (value: number) => string][]>();
function recordsOf<Is extends Items>(scene: Scene<Is>): [string, (value: number) => string][] {
  const known = LIVE.get(scene);
  if (known) return known;
  const found = Object.entries(scene.items).flatMap(([name, def]): [string, (value: number) => string][] => (def.kind === "formula" && def.of ? [[name, def.of]] : []));
  LIVE.set(scene, found);
  return found;
}

function linked<Is extends Items>(scene: Scene<Is>, state: State): State {
  const records = recordsOf(scene);
  if (!scene.links.length && !records.length) return state;
  const cells = { ...state.cells };
  const next = { ...state, cells };
  const read = readOf(scene, next);
  for (const link of scene.links) {
    const v = link.of(read);
    cells[cellOf(link.item, link.prop)] = { v, to: v, rate: 0 };
  }
  // a record with a number in it is written from the number its cell holds, so it says what the picture says in the same frame
  if (records.length) next.texts = { ...state.texts, ...Object.fromEntries(records.map(([name, tex]) => [name, tex(cells[cellOf(name, "value")].v)])) };
  return next;
}

/** every value at its aim, with every cue of the step played: the picture as it stands when the step is over */
export function settle<Is extends Items>(scene: Scene<Is>, input: Pick<Input, "step" | "values" | "t"> & { narrow?: boolean; view?: View }): State {
  const state = blank(scene, input.t, input.step, input.view, input.narrow === true);
  const { aims, texts } = aimsOf(scene, input.step, input.values, Infinity, input.narrow === true, input.view);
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
  const { aims, texts } = aimsOf(scene, input.step, input.values, state.age, input.narrow === true, input.view);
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

// a change of step in a scene with a camera: what differs between the two steps fades out where it stands (and what comes only with the new one waits),
// the values change while it is hidden, and it fades in at its new place, so nothing travels across the picture while it is seen. each fade takes this
// many seconds, so the whole change takes about two thirds of a second
const FADE_OVER = 0.3;
// the values that reveal a drawing or count, not the place of an item: they may differ between two steps without the item leaving
const REVEALS = new Set(["alpha", "draw", "side", "value"]);
// the camera is the same view for the two steps when no edge differs by more than this many stage units
const VIEW_SAME = 0.5;
const TOLERANCE = 1e-9;

/** the items that wait out a change from the step of `base` to the step of `input`, and `camera` if its view differs */
function travellersOf<Is extends Items>(scene: Scene<Is>, base: State, input: Input): string[] {
  const narrow = input.narrow === true;
  const before = aimsOf(scene, base.step, input.values, -1, narrow);
  const after = aimsOf(scene, input.step, input.values, -1, narrow, input.view);
  const cued = new Set([...cuesOf(scene.steps[base.step], narrow), ...cuesOf(scene.steps[input.step], narrow)].map((c) => cellOf(c.item, c.prop)));
  const viewMoved = Boolean(input.view) && VIEW_PROPS.some((prop) => Math.abs((base.cells[cellOf(CAMERA, prop)]?.to ?? input.view![prop]) - input.view![prop]) > VIEW_SAME);
  const out: string[] = viewMoved ? [CAMERA] : [];
  for (const [name, def] of Object.entries(scene.items)) {
    if (def.kind === "group") continue;
    const seen = base.cells[cellOf(name, "alpha")].v >= HIDDEN;
    const will = (after.aims[cellOf(name, "alpha")]?.to ?? 0) >= HIDDEN;
    if (seen !== will) out.push(name);
    else if (seen && will) {
      const props = Object.keys(startOf(def, scene.camera)).filter((prop) => !REVEALS.has(prop) && !cued.has(cellOf(name, prop)));
      const differs = props.some((prop) => {
        const [a, b] = [before.aims[cellOf(name, prop)]?.to, after.aims[cellOf(name, prop)]?.to];
        return a !== undefined && b !== undefined && Math.abs(a - b) > TOLERANCE;
      });
      if (viewMoved || differs || before.texts[name] !== after.texts[name]) out.push(name);
    }
  }
  return out;
}

function move<Is extends Items>(scene: Scene<Is>, base: State, input: Input, age: number, dt: number, entered: boolean, waiting: string[] = []): State {
  const hidden = (name: string) => name === CAMERA || base.cells[cellOf(name, "alpha")].v < HIDDEN;
  // the waiting items are let go once every one that was seen has faded out
  const release = waiting.length > 0 && waiting.every(hidden);
  const holding = waiting.length > 0 && !release;
  const { aims, texts } = aimsOf(scene, input.step, input.values, holding ? -1 : age, input.narrow === true, input.view);
  if (waiting.length) {
    for (const name of waiting) {
      if (name === CAMERA) {
        if (holding) for (const prop of VIEW_PROPS) aims[cellOf(CAMERA, prop)] = { item: CAMERA, prop, to: base.cells[cellOf(CAMERA, prop)].to, over: MOVE_TIME };
        continue;
      }
      for (const prop of propsOf(scene.items[name], scene.camera)) {
        const key = cellOf(name, prop);
        if (prop === "alpha") aims[key] = { item: name, prop, to: holding ? 0 : (aims[key]?.to ?? 0), over: FADE_OVER };
        else if (holding) aims[key] = { item: name, prop, to: base.cells[key].to, over: MOVE_TIME };
      }
      if (holding && name in base.texts) texts[name] = base.texts[name];
    }
  }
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
      const unseen = a.prop !== "alpha" && a.item !== CAMERA && base.cells[cellOf(a.item, "alpha")].v < HIDDEN;
      to = a.to;
      if (unseen) v = to;
      rate = Math.min(rateOf(a.prop), Math.abs(to - v) / a.over);
    }
    cells[key] = { v: moveToward(v, to, rate * dt), to, rate };
  }
  // the camera takes the new view at once, when everything that travels is hidden
  if (release && waiting.includes(CAMERA)) {
    for (const prop of VIEW_PROPS) {
      const key = cellOf(CAMERA, prop);
      if (cells[key]) cells[key] = { v: cells[key].to, to: cells[key].to, rate: 0 };
    }
  }
  const next = linked(scene, { t: input.t, step: input.step, age: holding ? 0 : age, cells, texts: { ...base.texts, ...texts }, trails: {}, ...(holding ? { moving: waiting } : {}) });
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
  const base = fresh ? blank(scene, input.t, input.step, input.view, input.narrow === true) : prev;
  const entered = fresh || base.step !== input.step;
  if (!input.playing) return !entered && aimedAt(scene, base, input) ? base : settle(scene, input);
  const dt = fresh ? 0 : Math.min(MAX_DT, Math.max(0, input.t - base.t));
  // a change of step in a scene with a camera: what differs between the steps waits out the change (see `travellersOf`)
  const waiting = scene.camera ? (entered && !fresh ? travellersOf(scene, base, input) : (base.moving ?? [])) : [];
  return move(scene, base, input, entered ? 0 : base.age + dt, dt, entered, waiting);
}
