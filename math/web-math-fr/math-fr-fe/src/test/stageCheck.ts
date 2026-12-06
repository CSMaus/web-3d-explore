import type { Pen } from "@/components/Plot";
import { stageOf } from "@/scenes/kit";
import { layoutOf } from "@/scenes/stage/draw";
import { HIDDEN, MOVE_TIME, actValues, advance, cellOf, rateOf, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import { CLEAR, CLEAR_PX } from "@/scenes/stage/labels";
import { clearance, fit, plateBox, spaceOf, STAGE_BOX } from "@/scenes/stage/place";
import type { Box, Mark } from "@/scenes/stage/place";
import type { Items, Scene, State } from "@/scenes/stage/types";

/**
 * the checks of a scene that need no browser: each takes a scene and gives the problems it finds, one line each,
 * every line naming the step. an empty list is green. the frames are played by the engine's own `advance`
 */
const FRAME = 1 / 60;
// a transition is looked at every third frame for layout: 50 ms
const SAMPLE_EVERY = 3;
const TOL = 1e-6;
// the canvas sizes the layout is checked on: a phone and a wide screen
export const SIZES = [
  { w: 390, h: 210 },
  { w: 1200, h: 440 },
];
// the seconds a transition is played after its last cue ends
const TAIL = 1.5;
// the seconds a step is played to settle before the reader leaves it
const SETTLE_SECONDS = 4;
export const MOST_MS = 4;
const WARM_RUNS = 1;

/** a pen that measures text and draws nothing */
export function stubPen(width: number, height: number): Pen {
  const ctx = new Proxy({ globalAlpha: 1, measureText: (s: string) => ({ width: s.length * 6 }) } as Record<string, unknown>, {
    get: (target, key: string) => (key in target ? target[key] : () => {}),
    set: (target, key: string, value) => {
      target[key] = value;
      return true;
    },
  });
  const none = () => {};
  return { ctx, width, height, line: none, dot: none, ring: none, arrow: none, axes: none, text: none } as unknown as Pen;
}

type Run = { name: string; step: string; from: State | null; frames: State[] };

const idOf = <Is extends Items>(scene: Scene<Is>, step: number) => scene.steps[step].id;

function secondsOf<Is extends Items>(scene: Scene<Is>, step: number): number {
  const ends = (scene.steps[step].cues ?? []).map((cue) => cue.at + (cue.over ?? MOVE_TIME));
  return Math.max(0, ...ends) + TAIL;
}

function runOf<Is extends Items>(scene: Scene<Is>, name: string, to: number, from: number | null): Run {
  const values = actValues(scene);
  const start = from === null ? null : settle(scene, { step: from, values, t: 0 });
  const frames: State[] = [];
  let state = start;
  for (let k = 1; k <= Math.ceil(secondsOf(scene, to) / FRAME); k += 1) {
    state = advance(scene, state, { step: to, values, t: k * FRAME, playing: true });
    frames.push(state);
  }
  return { name, step: idOf(scene, to), from: start, frames };
}

/** every way into every step: the first entry, forward from the step before, back from the step after */
function runsOf<Is extends Items>(scene: Scene<Is>): Run[] {
  const runs: Run[] = [];
  scene.steps.forEach((step, i) => {
    runs.push(runOf(scene, `${step.id} entry`, i, null));
    if (i > 0) runs.push(runOf(scene, `${step.id} forward`, i, i - 1));
    if (i + 1 < scene.steps.length) runs.push(runOf(scene, `${step.id} back`, i, i + 1));
  });
  return runs;
}

const roundTo = (v: number) => Math.round(v / TOL) * TOL;

function signatureOf<Is extends Items>(scene: Scene<Is>, state: State): Record<string, string> {
  const read = readOf(scene, state);
  const out: Record<string, string> = {};
  for (const name of Object.keys(scene.items)) {
    const alpha = read.alpha(name);
    if (alpha < HIDDEN) continue;
    const props = Object.fromEntries(Object.entries(valuesOf(state, name)).map(([k, v]) => [k, roundTo(v)]));
    out[name] = JSON.stringify([roundTo(alpha), props, state.texts[name] ?? ""]);
  }
  return out;
}

/** two neighbouring steps whose settled pictures show the same items with the same values */
export function distinctProblems<Is extends Items>(scene: Scene<Is>): string[] {
  const values = actValues(scene);
  const sigs = scene.steps.map((_, step) => signatureOf(scene, settle(scene, { step, values, t: 0 })));
  const out: string[] = [];
  for (let i = 0; i + 1 < sigs.length; i += 1) {
    const [a, b] = [sigs[i], sigs[i + 1]];
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    if ([...keys].every((k) => a[k] === b[k])) out.push(`steps ${idOf(scene, i)} and ${idOf(scene, i + 1)} show the same picture`);
  }
  return out;
}

const insideBox = (b: Box) => b.x0 >= STAGE_BOX.x0 - TOL && b.y0 >= STAGE_BOX.y0 - TOL && b.x1 <= STAGE_BOX.x1 + TOL && b.y1 <= STAGE_BOX.y1 + TOL;
const markInside = (m: Mark) => ("box" in m ? insideBox(m.box) : m.pts.every(([x, y]) => insideBox({ x0: x, y0: y, x1: x, y1: y })));

/** the labels and items of one state that cover each other or leave the stage; the key is the same however late it is seen */
function layoutOfState<Is extends Items>(scene: Scene<Is>, state: State, w: number, h: number): string[] {
  const pen = stubPen(w, h);
  const st = stageOf(pen);
  const { shown, labels } = layoutOf({ pen, st }, scene, state);
  const out: string[] = [];
  const boxes = labels.map((l) => plateBox(pen, st, l.s, l.spot));
  labels.forEach((l, i) => {
    if (!insideBox(boxes[i])) out.push(`label "${l.s}" leaves the stage`);
    for (const item of shown) if (item.marks.some((m) => clearance(boxes[i], m) < -TOL)) out.push(`label "${l.s}" covers ${item.item}`);
    for (let j = i + 1; j < labels.length; j += 1) if (clearance(boxes[i], { box: boxes[j] }) < -TOL) out.push(`label "${l.s}" covers label "${labels[j].s}"`);
  });
  for (const item of shown) if (!item.marks.every(markInside)) out.push(`${item.item} leaves the stage`);
  // a number stands at a place the scene gives it, so it is held to the same rule as a label: it covers no other item
  // an item on its way out, whose opacity is going to 0, may be crossed by what comes in: it is a cross-fade
  const leaving = (name: string) => state.cells[cellOf(name, "alpha")].to < HIDDEN;
  const numbers = shown.filter((s) => scene.items[s.item].kind === "number" && !leaving(s.item));
  for (const num of numbers) {
    const own = num.marks.flatMap((m) => ("box" in m ? [m.box] : []));
    for (const other of shown) {
      if (other === num || leaving(other.item)) continue;
      if (numbers.includes(other) && shown.indexOf(other) < shown.indexOf(num)) continue;
      if (own.some((b) => other.marks.some((m) => clearance(b, m) < -TOL))) out.push(`number ${num.item} covers ${other.item}`);
    }
  }
  return out;
}

/**
 * what a settled picture crowds, the class of defect the cover check lets through: two labels nearer than the
 * clear space (the engine fades both out), and a number nearer than the gap to another number, a label or a dot
 */
function crowdOfState<Is extends Items>(scene: Scene<Is>, state: State, w: number, h: number): string[] {
  const pen = stubPen(w, h);
  const st = stageOf(pen);
  const { shown, labels } = layoutOf({ pen, st }, scene, state);
  const clear = fit(st, CLEAR, CLEAR_PX);
  const gap = spaceOf(st).gap;
  const out: string[] = [];
  const boxes = labels.map((l) => plateBox(pen, st, l.s, l.spot));
  labels.forEach((l, i) => {
    for (let j = i + 1; j < labels.length; j += 1) if (clearance(boxes[i], { box: boxes[j] }) < clear) out.push(`label "${l.s}" crowds label "${labels[j].s}", so both fade`);
  });
  const numbers = shown.filter((s) => scene.items[s.item].kind === "number");
  numbers.forEach((num, i) => {
    const own = num.marks.flatMap((m) => ("box" in m ? [m.box] : []));
    for (const other of numbers.slice(i + 1)) {
      if (own.some((b) => other.marks.some((m) => clearance(b, m) < gap))) out.push(`number ${num.item} crowds number ${other.item}`);
    }
  });
  return out;
}

/** the settled picture of every step and the picture every 50 ms of every transition, on both sizes */
export function layoutProblems<Is extends Items>(scene: Scene<Is>, runs: Run[] = runsOf(scene)): string[] {
  const found = new Map<string, string>();
  const note = (where: string, size: number, what: string[], ms: string) => {
    for (const w of what) {
      const key = `${where} w${size} ${w}`;
      if (!found.has(key)) found.set(key, `layout ${where} w${size}${ms}: ${w}`);
    }
  };
  const values = actValues(scene);
  for (const { w, h } of SIZES) {
    scene.steps.forEach((step, i) => {
      const state = settle(scene, { step: i, values, t: 0 });
      note(`${step.id} settled`, w, [...layoutOfState(scene, state, w, h), ...crowdOfState(scene, state, w, h)], "");
    });
    for (const run of runs) {
      run.frames.forEach((state, k) => {
        if ((k + 1) % SAMPLE_EVERY === 0) note(run.name, w, layoutOfState(scene, state, w, h), ` at ${Math.round((k + 1) * FRAME * 1000)} ms`);
      });
    }
  }
  return [...found.values()];
}

/** a value that moves faster than its limit in a frame, or an item that shows or hides in one frame */
export function smoothProblems<Is extends Items>(scene: Scene<Is>, runs: Run[] = runsOf(scene)): string[] {
  const linked = new Set(scene.links.map((l) => cellOf(l.item, l.prop)));
  const found = new Map<string, string>();
  for (const run of runs) {
    let prev = run.from;
    run.frames.forEach((state, k) => {
      if (prev) {
        for (const [key, cell] of Object.entries(state.cells)) {
          if (linked.has(key)) continue;
          const [item, prop] = [key.slice(0, key.lastIndexOf(".")), key.slice(key.lastIndexOf(".") + 1)];
          const before = prev.cells[key];
          if (prop !== "alpha" && prev.cells[cellOf(item, "alpha")].v < HIDDEN) continue;
          const dt = Math.max(0, Math.min(state.t - prev.t, 0.1));
          const most = rateOf(prop) * dt * (1 + TOL) + TOL;
          const moved = Math.abs(cell.v - before.v);
          if (moved > most && !found.has(`${run.name} ${key}`)) {
            found.set(`${run.name} ${key}`, `jump ${run.name}: ${key} moves ${moved.toPrecision(3)} in frame ${k + 1}, the limit is ${most.toPrecision(3)}`);
          }
        }
      }
      prev = state;
    });
  }
  return [...found.values()];
}

/** a step entered again plays its cues again from its entry, and ends on the picture it ends on whichever way it was reached */
export function replayProblems<Is extends Items>(scene: Scene<Is>): string[] {
  const values = actValues(scene);
  const linked = new Set(scene.links.map((l) => cellOf(l.item, l.prop)));
  const out: string[] = [];
  scene.steps.forEach((step, s) => {
    const other = s > 0 ? s - 1 : s + 1;
    if (other >= scene.steps.length) return;
    let t = 0;
    let state: State | null = null;
    const play = (at: number, seconds: number, each?: (state: State) => void) => {
      for (let k = 0; k < Math.round(seconds / FRAME); k += 1) {
        t += FRAME;
        state = advance(scene, state, { step: at, values, t, playing: true });
        each?.(state);
      }
    };
    play(s, SETTLE_SECONDS);
    play(other, SETTLE_SECONDS);
    const seen = new Set<number>();
    const cues = step.cues ?? [];
    play(s, secondsOf(scene, s), (now) => {
      cues.forEach((cue, c) => {
        const key = cellOf(cue.item, cue.prop);
        if (now.age < cue.at && !seen.has(c) && now.cells[key].to === cue.to && cue.at > 0) out.push(`replay ${step.id}: ${key} is already at the cue's value before ${cue.at} s`);
        if (now.age >= cue.at + FRAME && !seen.has(c)) {
          seen.add(c);
          const last = [...cues].reverse().find((o) => cellOf(o.item, o.prop) === key && o.at <= now.age);
          if (last && now.cells[key].to !== last.to) out.push(`replay ${step.id}: the cue at ${cue.at} s on ${key} did not play again`);
        }
      });
    });
    const final = settle(scene, { step: s, values, t: 0 });
    play(s, SETTLE_SECONDS);
    for (const [key, cell] of Object.entries((state as unknown as State).cells)) {
      // an item that is not shown keeps the values it had, where no one sees them
      // and a linked value follows the picture, which is checked on its own
      const shown = final.cells[cellOf(key.slice(0, key.lastIndexOf(".")), "alpha")].v >= HIDDEN && !linked.has(key);
      if (shown &&Math.abs(cell.v - final.cells[key].v) > TOL) {
        out.push(`replay ${step.id}: ${key} ends at ${cell.v} after a return, not ${final.cells[key].v}`);
        break;
      }
    }
  });
  return [...new Set(out)];
}

/** the mean time of the engine's frame and the layout of its labels, in milliseconds, on the widest size, for every transition */
export function frameProblems<Is extends Items>(scene: Scene<Is>, runs: Run[] = runsOf(scene)): string[] {
  const { w, h } = SIZES[SIZES.length - 1];
  const pen = stubPen(w, h);
  const st = stageOf(pen);
  const values = actValues(scene);
  const out: string[] = [];
  const timed = (run: Run) => {
    let state = run.from;
    const start = performance.now();
    run.frames.forEach((_, k) => {
      state = advance(scene, state, { step: scene.steps.findIndex((s) => s.id === run.step), values, t: (k + 1) * FRAME, playing: true });
      layoutOf({ pen, st }, scene, state);
    });
    return (performance.now() - start) / run.frames.length;
  };
  for (let k = 0; k < WARM_RUNS; k += 1) if (runs[0]) timed(runs[0]);
  for (const run of runs) {
    const ms = timed(run);
    if (ms > MOST_MS) out.push(`time ${run.name}: ${ms.toFixed(1)} ms a frame, the most is ${MOST_MS}`);
  }
  return out;
}

export { runsOf };
export type { Run };
