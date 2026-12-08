import type { Pen } from "@/components/Plot";
import { layoutOf, narrowOn, stageFor } from "@/scenes/stage/draw";
import { HIDDEN, MOVE_TIME, actValues, advance, cellOf, rateOf, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import { fieldSizes } from "@/scenes/stage/field";
import { CLEAR, CLEAR_PX } from "@/scenes/stage/labels";
import { clearance, fit, plateBox, spaceOf } from "@/scenes/stage/place";
import type { Box, Mark } from "@/scenes/stage/place";
import type { Items, Scene, State } from "@/scenes/stage/types";
import { widthOf } from "@/test/glyphs";

/**
 * the checks of a scene that need no browser: each takes a scene and gives the problems it finds, one line each,
 * every line naming the step. an empty list is green. the frames are played by the engine's own `advance`
 */
const FRAME = 1 / 60;
// a transition is looked at every third frame for layout: 50 ms
const SAMPLE_EVERY = 3;
const TOL = 1e-6;
// the canvas sizes the layout is checked on, as the page gives them in a window 390 and 1200 pixels wide (measured in the
// browser: the card and its padding take the rest): a phone, as tall as it is wide, and a wide screen
export const SIZES = [
  { win: 390, w: 272, h: 272 },
  { win: 1200, w: 774, h: 448 },
];
/** the canvases a scene is checked on: those of its page, which for a scene with a camera is the whole card width at 4 to 3 on a wide screen (`scenes/stage/field.ts`) */
export const sizesOf = <Is extends Items>(scene: Scene<Is>): { win: number; w: number; h: number }[] => (scene.camera ? fieldSizes() : SIZES);
// the seconds a transition is played after its last cue ends
const TAIL = 1.5;
// the seconds a step is played to settle before the reader leaves it
const SETTLE_SECONDS = 4;
export const MOST_MS = 4;
const WARM_RUNS = 1;

/**
 * the steps a run is limited to, from a comma-separated list: the checks then look at these steps only, and at their settled
 * pictures only; no names means everything. `keeps` says whether a problem line is for the named steps: it names one of them,
 * or it names no step of the page at all
 */
export function filterOf(list: string) {
  const names = list.split(",").map((s) => s.trim()).filter(Boolean);
  const limited = names.length > 0;
  const mentions = (line: string, id: string) => line.split(/[^\w-]+/).includes(id);
  return {
    names,
    limited,
    picked: (id: string) => !limited || names.includes(id),
    keeps: (line: string, all: string[]) => !limited || names.some((id) => mentions(line, id)) || !all.some((id) => mentions(line, id)),
  };
}

// the script's flag reaches the checks in STORY_STEPS
const FILTER = filterOf(process.env.STORY_STEPS ?? "");
export const { limited, picked, keeps } = FILTER;
/** the named steps */
export const named = () => [...FILTER.names];
/** the cell of an item's opacity in a state, or none for a cell that is not an item's, such as the camera's */
const alphaOf = (state: State, item: string) => state.cells[cellOf(item, "alpha")]?.v;

/** a pen that measures text by the real widths of the characters of the site's font, and draws nothing */
export function stubPen(width: number, height: number): Pen {
  const own: Record<string, unknown> = { globalAlpha: 1, font: "10px monospace" };
  own.measureText = (s: string) => ({ width: widthOf(String(own.font), s) });
  const ctx = new Proxy(own, {
    get: (target, key: string) => (key in target ? target[key] : () => {}),
    set: (target, key: string, value) => {
      target[key] = value;
      return true;
    },
  });
  const none = () => {};
  return { ctx, width, height, line: none, dot: none, ring: none, arrow: none, axes: none, text: none } as unknown as Pen;
}

/**
 * one way into a step. its frames are not kept: `play` computes them one by one and hands each, with the frame before it,
 * to the check; `start` is the picture the run starts from
 */
type Run = { name: string; step: string; narrow: boolean; count: number; start: () => State | null; play: (visit: (state: State, k: number, prev: State | null) => void) => void };

const idOf = <Is extends Items>(scene: Scene<Is>, step: number) => scene.steps[step].id;

/** the cues of a step on this width: the narrow ones replace the others where the step has them */
const cuesAt = <Is extends Items>(scene: Scene<Is>, step: number, narrow: boolean) => (narrow && scene.steps[step].narrowCues) || scene.steps[step].cues || [];

function secondsOf<Is extends Items>(scene: Scene<Is>, step: number, narrow = false): number {
  const ends = cuesAt(scene, step, narrow).map((cue) => cue.at + (cue.over ?? MOVE_TIME));
  return Math.max(0, ...ends) + TAIL;
}

function runOf<Is extends Items>(scene: Scene<Is>, name: string, to: number, from: number | null, narrow: boolean): Run {
  const values = actValues(scene);
  const count = Math.ceil(secondsOf(scene, to, narrow) / FRAME);
  const start = () => (from === null ? null : settle(scene, { step: from, values, t: 0, narrow }));
  const play = (visit: (state: State, k: number, prev: State | null) => void) => {
    let prev = start();
    for (let k = 1; k <= count; k += 1) {
      const state = advance(scene, prev, { step: to, values, t: k * FRAME, playing: true, narrow });
      visit(state, k - 1, prev);
      prev = state;
    }
  };
  return { name, step: idOf(scene, to), narrow, count, start, play };
}

/** every way into every step: the first entry, forward from the step before, back from the step after; again on the narrow poses when the scene has a narrow stage */
function runsOf<Is extends Items>(scene: Scene<Is>, only?: number): Run[] {
  const runs: Run[] = [];
  for (const narrow of scene.narrow ? [false, true] : [false]) {
    const tag = narrow ? " narrow" : "";
    scene.steps.forEach((step, i) => {
      if (only !== undefined && i !== only) return;
      runs.push(runOf(scene, `${step.id} entry${tag}`, i, null, narrow));
      if (i > 0) runs.push(runOf(scene, `${step.id} forward${tag}`, i, i - 1, narrow));
      if (i + 1 < scene.steps.length) runs.push(runOf(scene, `${step.id} back${tag}`, i, i + 1, narrow));
    });
  }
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
    if (!picked(idOf(scene, i)) && !picked(idOf(scene, i + 1))) continue;
    const [a, b] = [sigs[i], sigs[i + 1]];
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    if ([...keys].every((k) => a[k] === b[k])) out.push(`steps ${idOf(scene, i)} and ${idOf(scene, i + 1)} show the same picture`);
  }
  return out;
}

/** whether a box lies inside the stage of this size, in stage units */
export const insideStage = (b: Box, st: { w: number; h: number }, tol = TOL) => b.x0 >= -tol && b.y0 >= -tol && b.x1 <= st.w + tol && b.y1 <= st.h + tol;
const markInside = (m: Mark, st: { w: number; h: number }) => ("box" in m ? insideStage(m.box, st) : m.pts.every(([x, y]) => insideStage({ x0: x, y0: y, x1: x, y1: y }, st)));

/** the labels and items of one state that cover each other or leave the stage; the key is the same however late it is seen */
function layoutOfState<Is extends Items>(scene: Scene<Is>, state: State, w: number, h: number, kept?: Map<string, number>): string[] {
  const pen = stubPen(w, h);
  const st = stageFor(pen, scene);
  const { shown, labels } = layoutOf({ pen, st }, scene, state, kept);
  const out: string[] = [];
  const boxes = labels.map((l) => plateBox(pen, st, l.s, l.spot));
  labels.forEach((l, i) => {
    if (!insideStage(boxes[i], st)) out.push(`label "${l.s}" leaves the stage`);
    for (const item of shown) if (item.marks.some((m) => clearance(boxes[i], m) < -TOL)) out.push(`label "${l.s}" covers ${item.item}`);
    for (let j = i + 1; j < labels.length; j += 1) if (clearance(boxes[i], { box: boxes[j] }) < -TOL) out.push(`label "${l.s}" covers label "${labels[j].s}"`);
  });
  for (const item of shown) if (!item.marks.every((m) => markInside(m, st))) out.push(`${item.item} leaves the stage`);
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
function crowdOfState<Is extends Items>(scene: Scene<Is>, state: State, w: number, h: number, kept?: Map<string, number>): string[] {
  const pen = stubPen(w, h);
  const st = stageFor(pen, scene);
  const { shown, labels } = layoutOf({ pen, st }, scene, state, kept);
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
export function layoutProblems<Is extends Items>(scene: Scene<Is>, runs: Run[] = runsOf(scene), only?: number): string[] {
  const found = new Map<string, string>();
  const note = (where: string, size: number, what: string[], ms: string) => {
    for (const w of what) {
      const key = `${where} w${size} ${w}`;
      if (!found.has(key)) found.set(key, `layout ${where} w${size}${ms}: ${w}`);
    }
  };
  const values = actValues(scene);
  for (const { win, w, h } of sizesOf(scene)) {
    const narrow = narrowOn(scene, w, h);
    const pen = stubPen(w, h);
    const ctx = { pen, st: stageFor(pen, scene) };
    scene.steps.forEach((step, i) => {
      if ((only !== undefined && i !== only) || !picked(step.id)) return;
      const state = settle(scene, { step: i, values, t: 0, narrow });
      note(`${step.id} settled`, win, [...layoutOfState(scene, state, w, h), ...crowdOfState(scene, state, w, h)], "");
    });
    for (const run of runsAt(runs, narrow)) {
      // the page keeps the spot each label stood at from frame to frame, so the frames are laid out the same way, from the picture the run starts from
      const kept = new Map<string, number>();
      let last: State | null = null;
      run.play((state, k, prev) => {
        if (k === 0 && prev) layoutOf(ctx, scene, prev, kept);
        if ((k + 1) % SAMPLE_EVERY === 0) note(run.name, win, layoutOfState(scene, state, w, h, kept), ` at ${Math.round((k + 1) * FRAME * 1000)} ms`);
        else layoutOf(ctx, scene, state, kept);
        last = state;
      });
      // the picture the reader is left with after the run: the crowding of what stands still is held to the same rule as a settled step
      note(`${run.name} end`, win, crowdOfState(scene, last as unknown as State, w, h, kept), "");
    }
  }
  return [...found.values()];
}

/** a value that moves faster than its limit in a frame, or an item that shows or hides in one frame */
export function smoothProblems<Is extends Items>(scene: Scene<Is>, runs: Run[] = runsOf(scene)): string[] {
  const linked = new Set(scene.links.map((l) => cellOf(l.item, l.prop)));
  const found = new Map<string, string>();
  for (const run of runs) {
    run.play((state, k, prev) => {
      if (prev) {
        for (const [key, cell] of Object.entries(state.cells)) {
          if (linked.has(key)) continue;
          const [item, prop] = [key.slice(0, key.lastIndexOf(".")), key.slice(key.lastIndexOf(".") + 1)];
          const before = prev.cells[key];
          if (prop !== "alpha" && (alphaOf(prev, item) ?? 1) < HIDDEN) continue;
          const dt = Math.max(0, Math.min(state.t - prev.t, 0.1));
          const most = rateOf(prop) * dt * (1 + TOL) + TOL;
          const moved = Math.abs(cell.v - before.v);
          if (moved > most && !found.has(`${run.name} ${key}`)) {
            found.set(`${run.name} ${key}`, `jump ${run.name}: ${key} moves ${moved.toPrecision(3)} in frame ${k + 1}, the limit is ${most.toPrecision(3)}`);
          }
        }
      }
    });
  }
  return [...found.values()];
}

/** a step entered again plays its cues again from its entry, and ends on the picture it ends on whichever way it was reached */
export function replayProblems<Is extends Items>(scene: Scene<Is>, only?: number): string[] {
  const values = actValues(scene);
  const linked = new Set(scene.links.map((l) => cellOf(l.item, l.prop)));
  const out: string[] = [];
  for (const narrow of scene.narrow ? [false, true] : [false]) {
    scene.steps.forEach((step, s) => {
      if (only !== undefined && s !== only) return;
      const other = s > 0 ? s - 1 : s + 1;
      if (other >= scene.steps.length) return;
      let t = 0;
      let state: State | null = null;
      const play = (at: number, seconds: number, each?: (state: State) => void) => {
        for (let k = 0; k < Math.round(seconds / FRAME); k += 1) {
          t += FRAME;
          state = advance(scene, state, { step: at, values, t, playing: true, narrow });
          each?.(state);
        }
      };
      play(s, SETTLE_SECONDS);
      play(other, SETTLE_SECONDS);
      const seen = new Set<number>();
      const cues = cuesAt(scene, s, narrow);
      play(s, secondsOf(scene, s, narrow), (now) => {
        cues.forEach((cue, c) => {
          const key = cellOf(cue.item, cue.prop);
          const to = toOf(cue.to, values);
          // a cue that follows an earlier cue on the same value may well return to where the pose has it: an item that comes and goes within a step
          const follows = cues.some((o) => o !== cue && cellOf(o.item, o.prop) === key && o.at < cue.at);
          // while the step is entered the items that change wait, fading out or in, and hold the values of the step before: nothing is asked of them yet
          const waiting = (now.moving?.length ?? 0) > 0;
          if (now.age < cue.at && !seen.has(c) && !follows && !waiting && now.cells[key].to === to && cue.at > 0) out.push(`replay ${step.id}: ${key} is already at the cue's value before ${cue.at} s`);
          if (now.age >= cue.at + FRAME && !seen.has(c)) {
            seen.add(c);
            const last = [...cues].reverse().find((o) => cellOf(o.item, o.prop) === key && o.at <= now.age);
            if (last && now.cells[key].to !== toOf(last.to, values)) out.push(`replay ${step.id}: the cue at ${cue.at} s on ${key} did not play again`);
          }
        });
      });
      const final = settle(scene, { step: s, values, t: 0, narrow });
      play(s, SETTLE_SECONDS);
      for (const [key, cell] of Object.entries((state as unknown as State).cells)) {
        // an item that is not shown keeps the values it had, where no one sees them
        // and a linked value follows the picture, which is checked on its own
        const shown = (alphaOf(final, key.slice(0, key.lastIndexOf("."))) ?? 1) >= HIDDEN && !linked.has(key);
        if (shown && Math.abs(cell.v - final.cells[key].v) > TOL) {
          out.push(`replay ${step.id}: ${key} ends at ${cell.v} after a return, not ${final.cells[key].v}`);
          break;
        }
      }
    });
  }
  return [...new Set(out)];
}

/** the value of a cue, which may depend on the values of the acts */
const toOf = (to: number | ((values: Record<string, number>) => number), values: Record<string, number>) => (typeof to === "function" ? to(values) : to);

/** the runs of one kind of width: those on the narrow poses, or the others */
export const runsAt = (runs: Run[], narrow: boolean) => runs.filter((run) => run.narrow === narrow);

/** the mean time of the engine's frame and the layout of its labels, in milliseconds, on the widest size, for every transition */
export function frameProblems<Is extends Items>(scene: Scene<Is>, runs: Run[] = runsOf(scene)): string[] {
  const sizes = sizesOf(scene);
  const { w, h } = sizes[sizes.length - 1];
  const pen = stubPen(w, h);
  const st = stageFor(pen, scene);
  const values = actValues(scene);
  const out: string[] = [];
  const timed = (run: Run) => {
    let state = run.start();
    const step = scene.steps.findIndex((s) => s.id === run.step);
    const start = performance.now();
    for (let k = 0; k < run.count; k += 1) {
      state = advance(scene, state, { step, values, t: (k + 1) * FRAME, playing: true, narrow: run.narrow });
      layoutOf({ pen, st }, scene, state);
    }
    return (performance.now() - start) / run.count;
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
