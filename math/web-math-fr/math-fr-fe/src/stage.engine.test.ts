import { describe, expect, it } from "vitest";
import type { Pen } from "@/components/Plot";
import { PLAIN_FONT, sText, stageOf } from "@/scenes/kit";
import { fitView } from "@/scenes/stage/camera";
import { connect } from "@/scenes/stage/connect";
import { layoutOf, stageFor } from "@/scenes/stage/draw";
import { SIDE_ALPHA, actValues, advance, defineScene, heroesOf, readOf, settle, valuesOf, viewOf } from "@/scenes/stage/engine";
import { GROUP_GAP, groupGap } from "@/scenes/stage/group";
import { FILL, pairOf, rowsOf, soloOf, sourceOf, stackOf } from "@/scenes/stage/layouts";
import { clearance, placeOf, plateBox, spaceOf, spotsAround, STAGE_BOX } from "@/scenes/stage/place";
import { LEAST_PIXELS, pixelsOf, sizeOf } from "@/scenes/stage/type";
import type { Mark } from "@/scenes/stage/place";
import { lazyOf, prepareAhead } from "@/scenes/stage/prepare";
import type { Ctx, CustomItem, State } from "@/scenes/stage/types";

/**
 * the engine on a trial scene of three items and three steps, without a canvas: a dot, a number linked to the
 * dot's place, and a label beside the dot. step two moves the dot, brings the label back by a cue and has a slider;
 * step three names only the number
 */
const FRAME = 1 / 60;
const scene = defineScene({
  items: {
    p: { kind: "dot", colour: "#000" },
    n: { kind: "number", colour: "#000", align: "left", format: (v: number) => String(Math.round(v)) },
    tag: { kind: "label", colour: "#000", align: "left", of: "p" },
  },
  steps: [
    { id: "one", pose: { p: { x: 20, y: 30 }, n: { x: 5, y: 5 }, tag: { text: "start" } } },
    { id: "two", pose: { p: { x: 80, y: 50 }, n: { x: 5, y: 5 }, tag: { text: "end", alpha: 0 } }, cues: [{ at: 0.6, item: "tag", prop: "alpha", to: 1, over: 0.3 }], acts: ["slide"] },
    { id: "three", pose: { n: { x: 5, y: 5 } } },
  ],
  acts: { slide: { start: 80, pose: (v) => ({ p: { x: v, y: 50 } }) } },
  links: [{ item: "n", prop: "value", of: (r) => r.value("p", "x") }],
});

/** a pen that measures text and draws nothing */
function stubPen(width: number, height: number) {
  let calls = 0;
  const count = () => { calls += 1; };
  const ctx = new Proxy({ globalAlpha: 1, measureText: (s: string) => ({ width: s.length * 6 }) } as Record<string, unknown>, {
    get: (target, key: string) => (key in target ? target[key] : count),
    set: (target, key: string, value) => { target[key] = value; return true; },
  });
  const pen = { ctx, width, height, line: count, dot: count, ring: count, arrow: count, axes: count, text: count } as unknown as Pen;
  return { pen, calls: () => calls };
}

/** a running clock and the state it has made: frames are played one at a time */
function player() {
  let t = 0;
  let state: State | null = null;
  const values = actValues(scene);
  return {
    values,
    get state() { return state as State; },
    frame(step: number, playing = true) {
      if (playing) t += FRAME;
      state = advance(scene, state, { step, values, t, playing });
      return state;
    },
    seconds(step: number, s: number) {
      for (let i = 0; i < Math.round(s / FRAME); i += 1) this.frame(step);
      return state as State;
    },
  };
}
const xOf = (s: State) => valuesOf(s, "p").x;
const tagOf = (s: State) => readOf(scene, s).alpha("tag");

describe("The scene engine", () => {
  it("holds every value: it goes to the aim of the step at a bounded speed and lands on it", () => {
    const run = player();
    run.seconds(0, 3);
    expect(xOf(run.state)).toBe(20);
    let was = xOf(run.state);
    for (let i = 0; i < 120; i += 1) {
      const x = xOf(run.frame(1));
      expect(Math.abs(x - was), `frame ${i}`).toBeLessThanOrEqual(1 + 1e-9);
      was = x;
    }
    expect(xOf(run.state)).toBe(80);
  });

  it("shows only the items a pose names", () => {
    const run = player();
    run.seconds(2, 2);
    const read = readOf(scene, run.state);
    expect(read.alpha("p")).toBe(0);
    expect(read.alpha("tag")).toBe(0);
    expect(read.alpha("n")).toBe(1);
  });

  it("plays the cues of a step from its entry every time it is entered, Back included", () => {
    const run = player();
    run.seconds(0, 2);
    run.seconds(1, 0.5);
    expect(tagOf(run.state)).toBeLessThan(0.01);
    run.seconds(1, 0.7);
    expect(tagOf(run.state)).toBe(1);
    run.seconds(0, 1);
    expect(tagOf(run.state)).toBe(1);
    run.seconds(1, 0.5);
    expect(tagOf(run.state)).toBeLessThan(0.01);
    run.seconds(1, 0.7);
    expect(tagOf(run.state)).toBe(1);
  });

  it("turns a value that is on its way to a new aim from where it stands, without a jump", () => {
    const run = player();
    run.seconds(0, 2);
    run.seconds(1, 0.3);
    let was = xOf(run.state);
    expect(was).toBeGreaterThan(20);
    expect(was).toBeLessThan(80);
    for (let i = 0; i < 120; i += 1) {
      const x = xOf(run.frame(0));
      expect(Math.abs(x - was), `frame ${i}`).toBeLessThanOrEqual(1 + 1e-9);
      was = x;
    }
    expect(xOf(run.state)).toBe(20);
  });

  it("stops the picture in the frame it is in and goes on from the same place", () => {
    const run = player();
    run.seconds(0, 2);
    const mid = run.seconds(1, 0.3);
    const frozen = run.frame(1, false);
    expect(frozen).toBe(mid);
    expect(run.frame(1, false)).toBe(mid);
    const next = xOf(run.frame(1));
    expect(next).toBeGreaterThan(xOf(mid));
    expect(next - xOf(mid)).toBeLessThanOrEqual(1 + 1e-9);
  });

  it("settles a stopped picture when the step changes under it", () => {
    const run = player();
    run.seconds(0, 2);
    const at = run.frame(1, false);
    expect(xOf(at)).toBe(80);
    expect(tagOf(at)).toBe(1);
  });

  it("changes the picture with an act and turns from where it stands", () => {
    const run = player();
    run.seconds(1, 2);
    run.values.slide = 30;
    let was = xOf(run.state);
    for (let i = 0; i < 120; i += 1) {
      const x = xOf(run.frame(1));
      expect(Math.abs(x - was)).toBeLessThanOrEqual(1 + 1e-9);
      was = x;
    }
    expect(xOf(run.state)).toBe(30);
  });

  it("takes a linked number from the drawn item on every frame", () => {
    const run = player();
    run.seconds(0, 1);
    for (const step of [1, 0, 1, 2]) {
      for (let i = 0; i < 90; i += 1) {
        const s = run.frame(step);
        expect(valuesOf(s, "n").value, `step ${step} frame ${i}`).toBe(xOf(s));
      }
    }
  });

  it("places a label clear of the items, inside the stage, on a wide screen and a phone", () => {
    for (const [w, h] of [[1200, 900], [390, 300]]) {
      const { pen } = stubPen(w, h);
      const st = stageOf(pen);
      for (const step of [0, 1]) {
        const { shown, labels } = layoutOf({ pen, st }, scene, settle(scene, { step, values: actValues(scene), t: 0 }));
        expect(labels).toHaveLength(1);
        const box = plateBox(pen, st, labels[0].s, labels[0].spot);
        for (const item of shown) for (const m of item.marks) expect(clearance(box, m), `${item.item} at step ${step} on ${w}`).toBeGreaterThanOrEqual(0);
        expect(box.x0).toBeGreaterThanOrEqual(STAGE_BOX.x0);
        expect(box.y0).toBeGreaterThanOrEqual(STAGE_BOX.y0);
        expect(box.x1).toBeLessThanOrEqual(STAGE_BOX.x1);
        expect(box.y1).toBeLessThanOrEqual(STAGE_BOX.y1);
      }
    }
  });

  it("keeps the spot a label stands at while it stays clear and on the stage, and leaves it when it does not", () => {
    const { pen } = stubPen(1200, 900);
    const st = stageOf(pen);
    const spots = spotsAround(pen, st, "start", [50, 50], spaceOf(st).gap);
    const blocked = (i: number): Mark[] => [{ box: plateBox(pen, st, "start", spots[i]) }];
    // the first spot is taken when nothing is near; a mark on it moves the label to the next clear spot
    expect(placeOf(pen, st, "start", spots, []).at).toBe(0);
    const moved = placeOf(pen, st, "start", spots, blocked(0));
    expect(moved.at).toBeGreaterThan(0);
    // the mark goes away: the label stays where it stood instead of returning to the first spot
    expect(placeOf(pen, st, "start", spots, [], [], undefined, moved.at).at).toBe(moved.at);
    // a mark on the kept spot moves the label away from it
    expect(placeOf(pen, st, "start", spots, blocked(moved.at), [], undefined, moved.at).at).not.toBe(moved.at);
    // the same through the layout: the kept index of the label is stored and reused on the next frame
    const kept = new Map<string, number>();
    const state = settle(scene, { step: 0, values: actValues(scene), t: 0 });
    const first = layoutOf({ pen, st }, scene, state, kept).labels[0].spot;
    const chosen = kept.get("tag") as number;
    expect(layoutOf({ pen, st }, scene, state, kept).labels[0].spot).toEqual(first);
    // a clear spot other than the first one found is kept too, once it is the one stored
    const other = spotsAround(pen, st, "start", [20, 30], spaceOf(st).gap).findIndex((_, i) => {
      kept.set("tag", i);
      layoutOf({ pen, st }, scene, state, kept);
      return i !== chosen && kept.get("tag") === i;
    });
    expect(other).toBeGreaterThanOrEqual(0);
  });

  it("is a pure function: the same arguments give the same state", () => {
    const input = { step: 1, values: actValues(scene), t: 1, playing: true };
    const a = advance(scene, settle(scene, { ...input, step: 0 }), input);
    const b = advance(scene, settle(scene, { ...input, step: 0 }), input);
    expect(a).toEqual(b);
  });

  it("refuses a scene that names an item it does not have", () => {
    const items = { p: { kind: "dot", colour: "#000" } } as const;
    expect(() => defineScene({ items, steps: [{ id: "x", pose: { q: {} } as never }] })).toThrow(/no item q/);
    expect(() => defineScene({ items, steps: [{ id: "x", pose: { p: {} }, acts: ["nothing"] }] })).toThrow(/no act/);
  });

  it("does not compile a pose that names a missing item or property", () => {
    const never = () =>
      defineScene({
        items: { p: { kind: "dot", colour: "#000" } },
        steps: [
          // @ts-expect-error there is no item q
          { id: "x", pose: { q: {} } },
          // @ts-expect-error a dot has no speed
          { id: "y", pose: { p: { speed: 1 } } },
        ],
      });
    expect(typeof never).toBe("function");
  });

  it("connects to the story page: draws every step, and a stopped frame too", () => {
    const connected = connect(scene);
    const data = connected.build(connected.DEFAULTS);
    for (let step = 0; step < scene.steps.length; step += 1) {
      const { pen, calls } = stubPen(900, 440);
      for (const t of [0, 0.5, 1.5, 4]) connected.draw(pen, data, {}, { step }, t, true);
      connected.draw(pen, data, {}, { step }, 4, false);
      expect(calls(), `step ${step}`).toBeGreaterThan(0);
    }
  });
});

/** the additions of pack 5: narrow poses, cues that read acts, links that read themselves, repeating time, trails, bars, layers, preparation */
const lazyRuns: string[] = [];
const prepared = lazyOf(() => {
  lazyRuns.push("two");
  return 2;
});
const more = defineScene({
  items: {
    p: { kind: "dot", colour: "#000" },
    q: { kind: "dot", colour: "#000" },
    b: { kind: "bar", colour: "#000", least: 2 },
    cycle: { kind: "custom", props: ["a"], draw: () => {} },
    box: { kind: "layer", props: ["k"], marks: (_ctx: Ctx, p: Record<"k", number>) => [{ box: { x0: 0, y0: 0, x1: 10 * p.k, y1: 10 } }] },
  },
  narrow: { w: 100, h: 100 },
  steps: [
    { id: "a", pose: { p: { x: 10, y: 10 }, b: { x: 50, base: 0, height: 0 }, box: { k: 2 }, cycle: {} }, narrow: { p: { x: 10, y: 80 } } },
    { id: "b", pose: { p: { x: 60, y: 10 }, q: { x: 20, y: 20, alpha: 0 } }, needs: [prepared], acts: ["set"], cues: [{ at: 0.5, item: "p", prop: "x", to: (v: Record<string, number>) => v.set + 5 }, { at: 0.5, item: "q", prop: "alpha", to: 1 }, { at: 1.5, item: "q", prop: "alpha", to: 0 }], narrowCues: [{ at: 0.5, item: "p", prop: "y", to: 90 }] },
    { id: "c", pose: { p: { x: 60, y: 10, trail: 0 } } },
  ],
  acts: { set: { start: 30, pose: (v) => ({ q: { x: v } }) } },
  links: [
    { item: "cycle", prop: "a", of: (r) => r.value("cycle", "a") + 1 },
  ],
});

function playMore(step: number, seconds: number, state: State | null, options: { narrow?: boolean; values?: Record<string, number>; t0?: number } = {}) {
  let s = state;
  const values = options.values ?? actValues(more);
  for (let i = 0; i < Math.round(seconds / FRAME); i += 1) s = advance(more, s, { step, values, t: (options.t0 ?? 0) + (i + 1) * FRAME, playing: true, narrow: options.narrow });
  return s as State;
}

describe("The scene engine, pack 5", () => {
  it("lays the narrow pose and the narrow cues over a step on a narrow canvas only", () => {
    expect(valuesOf(settle(more, { step: 0, values: actValues(more), t: 0 }), "p").y).toBe(10);
    expect(valuesOf(settle(more, { step: 0, values: actValues(more), t: 0, narrow: true }), "p").y).toBe(80);
    expect(valuesOf(settle(more, { step: 1, values: actValues(more), t: 0, narrow: true }), "p").y).toBe(90);
    expect(valuesOf(settle(more, { step: 1, values: actValues(more), t: 0 }), "p").y).toBe(10);
    const pen = stubPen(390, 390).pen;
    expect(stageFor(pen, more)).toMatchObject({ w: 100, h: 100, least: 11 });
    expect(stageFor(stubPen(1200, 440).pen, more)).toMatchObject({ w: 100, h: 75, least: 9 });
  });

  it("lets a cue depend on the value of an act, and keeps the act's aim against a plain cue", () => {
    const values = { set: 40 };
    expect(valuesOf(settle(more, { step: 1, values, t: 0 }), "p").x).toBe(45);
    // the act names q.x: a cue with a plain number on it would not take the aim away
    const guarded = defineScene({
      items: { p: { kind: "dot", colour: "#000" } },
      steps: [{ id: "x", pose: { p: { x: 10 } }, acts: ["go"], cues: [{ at: 0, item: "p", prop: "x", to: 99 }] }],
      acts: { go: { start: 5, pose: (v) => ({ p: { x: v } }) } },
    });
    expect(valuesOf(settle(guarded, { step: 0, values: { go: 5 }, t: 0 }), "p").x).toBe(5);
  });

  it("holds a link that reads its own value on the value it gave, and takes repeating time from the clock", () => {
    const s = playMore(0, 1, null);
    expect(valuesOf(s, "cycle").a).toBe(60);
    const loop = defineScene({
      items: { c: { kind: "custom", props: ["a"], draw: () => {} } },
      steps: [{ id: "x", pose: { c: {} } }, { id: "y", pose: { c: {} } }],
      links: [{ item: "c", prop: "a", of: (r) => r.loop(2) }],
    });
    let state: State | null = null;
    const seen: number[] = [];
    for (let i = 0; i < 180; i += 1) {
      state = advance(loop, state, { step: i < 90 ? 0 : 1, values: {}, t: (i + 1) * FRAME, playing: true });
      seen.push(valuesOf(state, "c").a);
    }
    // the step changes at 1.5 s and the value goes on from where it was: it is the clock's, not the step's
    expect(seen[89]).toBeCloseTo(0.75, 1);
    expect(seen[90]).toBeCloseTo(0.75, 1);
    expect(seen[104]).toBeCloseTo(0.875, 1);
  });

  it("leaves a trail behind a moving dot, clears it on entering a step and leaves none when the pose says so", () => {
    const moving = playMore(1, 0.8, playMore(0, 1, null), { t0: 1 });
    expect(moving.trails.p.length).toBeGreaterThan(5);
    expect(moving.trails.q?.length ?? 0).toBeLessThanOrEqual(1);
    const entered = advance(more, moving, { step: 0, values: actValues(more), t: 3, playing: true });
    expect(entered.trails.p ?? []).toHaveLength(0);
    const none = playMore(2, 1, playMore(1, 1, null), { t0: 1 });
    expect(none.trails.p ?? []).toHaveLength(0);
  });

  it("draws a bar at least as tall as it asks, and gives a layer its boxes", () => {
    const state = settle(more, { step: 0, values: actValues(more), t: 0 });
    const pen = stubPen(1200, 440).pen;
    const { shown } = layoutOf({ pen, st: stageFor(pen, more) }, more, state);
    expect(shown.find((s) => s.item === "b")?.marks).toEqual([{ box: { x0: 47, y0: 0, x1: 53, y1: 2 } }]);
    expect(shown.find((s) => s.item === "box")?.marks).toEqual([{ box: { x0: 0, y0: 0, x1: 20, y1: 10 } }]);
  });

  it("fits a scene to its own wide stage on a wide canvas, and to 100 by 75 when it names none", () => {
    const widened = defineScene({ items: { p: { kind: "dot", colour: "#000" } }, steps: [{ id: "a", pose: { p: { x: 10, y: 10 } } }], wide: { w: 130, h: 75 } });
    const pen = stubPen(774, 448).pen;
    const own = stageFor(pen, widened);
    expect([own.w, own.h, own.least]).toEqual([130, 75, 9]);
    expect(own.px(130) - own.px(0)).toBeCloseTo(774, 5);
    const plain = stageFor(pen, scene);
    expect([plain.w, plain.h, plain.least]).toEqual([100, 75, 9]);
    expect(connect(widened).wide).toEqual({ w: 130, h: 75 });
    expect(connect(scene).wide).toBeNull();
  });

  it("prepares the first two steps at the first frame and the step after each step reached", () => {
    const done = new Set<number>();
    const steps = [{ needs: [lazyOf(() => 0)] }, { needs: [prepared] }, { needs: [] }];
    prepareAhead(steps, 0, done);
    expect(lazyRuns).toEqual(["two"]);
    prepareAhead(steps, 0, done);
    prepareAhead(steps, 1, done);
    expect(lazyRuns).toEqual(["two"]);
    expect([...done]).toEqual([0, 1, 2]);
    expect(prepared.ready).toBe(true);
  });
});

/** the additions of pack 6: text in pixels, formulas, ties, side items, the camera, the five layouts, groups */
const six = defineScene({
  items: {
    a: { kind: "dot", colour: "#000" },
    b: { kind: "dot", colour: "#000" },
    f: { kind: "formula", colour: "#000" },
    t: { kind: "tie", from: "a", to: "b", colour: "#000", weight: 1 },
    big: { kind: "label", colour: "#000", align: "left", role: "main" },
  },
  camera: true,
  steps: [
    { id: "one", pose: { a: { x: 10, y: 10 }, b: { x: 30, y: 10 }, f: { x: 20, y: 30, w: 20, h: 6, text: "x" }, t: {}, big: { x: 10, y: 50, text: "Main" } } },
    { id: "two", pose: { a: { x: 60, y: 40, side: 1 }, b: { x: 80, y: 40 }, t: {} } },
  ],
});

describe("A change of step in a scene with a camera", () => {
  // `a` stands at 10 in the first step and at 60 in the second, `b` stays where it is, `c` comes only with the second
  const moving = defineScene({
    items: { a: { kind: "dot", colour: "#000" }, b: { kind: "dot", colour: "#000" }, c: { kind: "dot", colour: "#000" } },
    camera: true,
    steps: [
      { id: "one", pose: { a: { x: 10, y: 10 }, b: { x: 30, y: 30 } } },
      { id: "two", pose: { a: { x: 60, y: 10 }, b: { x: 30, y: 30 }, c: { x: 80, y: 20 } } },
    ],
  });
  const run = () => {
    let state: State | null = null;
    const frames: State[] = [];
    const play = (step: number, seconds: number) => {
      for (let k = 0; k < Math.round(seconds * 60); k += 1) {
        state = advance(moving, state, { step, values: {}, t: (frames.length + 1) / 60, playing: true, view: step === 0 ? { x0: 0, y0: 0, x1: 100, y1: 75 } : { x0: 0, y0: 0, x1: 120, y1: 90 } });
        frames.push(state);
      }
    };
    play(0, 1);
    const entry = frames.length;
    play(1, 1.5);
    return { frames, entry };
  };

  it("never shows a moving item at a place between the two, and fades it out where it stood before it fades in at the new place", () => {
    const { frames, entry } = run();
    let sawOld = false;
    let sawNew = false;
    for (const f of frames.slice(entry)) {
      const x = valuesOf(f, "a").x;
      const shown = readOf(moving, f).alpha("a") >= 0.01;
      if (shown) expect([10, 60]).toContain(x);
      if (shown && x === 10) sawOld = true;
      if (shown && x === 60) sawNew = true;
    }
    expect([sawOld, sawNew]).toEqual([true, true]);
  });

  it("brings in what comes only with the new step after the old things are gone, and changes the camera while they are hidden", () => {
    const { frames, entry } = run();
    for (const [i, f] of frames.slice(entry).entries()) {
      const read = readOf(moving, f);
      // the new item is not seen while the moving one is still seen at its old place
      if (read.alpha("c") >= 0.01 && read.alpha("a") >= 0.01) expect(valuesOf(f, "a").x).toBe(60);
      // the camera has the new view only once everything has faded out
      if (viewOf(f).x1 === 120 && viewOf(frames[entry + i - 1]).x1 !== 120) expect(readOf(moving, frames[entry + i - 1]).alpha("a")).toBeLessThan(0.01);
    }
    const last = frames[frames.length - 1];
    expect([readOf(moving, last).alpha("a"), readOf(moving, last).alpha("c"), viewOf(last).x1]).toEqual([1, 1, 120]);
    // the whole change takes under a second
    const done = frames.findIndex((f, i) => i > entry && readOf(moving, f).alpha("a") === 1 && readOf(moving, f).alpha("c") === 1);
    expect((done - entry) / 60).toBeLessThan(1);
  });

  it("leaves an item that does not differ where it is and visible", () => {
    const { frames, entry } = run();
    // the camera view differs here, so even `b` changes; with the same view it stays
    expect(frames.slice(entry).some((f) => readOf(moving, f).alpha("b") < 1)).toBe(true);
    const same = defineScene({
      items: { b: { kind: "dot", colour: "#000" }, a: { kind: "dot", colour: "#000" } },
      camera: true,
      steps: [
        { id: "one", pose: { b: { x: 30, y: 30 } } },
        { id: "two", pose: { b: { x: 30, y: 30 }, a: { x: 5, y: 5 } } },
      ],
    });
    let state: State | null = null;
    const view = { x0: 0, y0: 0, x1: 100, y1: 75 };
    for (let k = 0; k < 120; k += 1) state = advance(same, state, { step: k < 60 ? 0 : 1, values: {}, t: (k + 1) / 60, playing: true, view });
    const during = advance(same, state, { step: 1, values: {}, t: 121 / 60, playing: true, view });
    expect(readOf(same, during).alpha("b")).toBe(1);
  });
});

describe("The scene engine, pack 6", () => {
  it("sets text in pixels by kind, wide and narrow, whatever the stage unit", () => {
    const wide = stageFor(stubPen(774, 448).pen, six);
    const narrow = stageOf(stubPen(272, 272).pen, { w: 100, h: 100 }, true, undefined, true);
    const sizes = (st: typeof wide) => (["label", "number", "main", "reading"] as const).map((role) => pixelsOf(st, role));
    expect(sizes(wide)).toEqual([16, 18, 28, 28]);
    expect(sizes(narrow)).toEqual([16, 18, 28, 28]);
    for (const st of [wide, narrow]) expect(sizeOf(st, "main") * st.unit).toBeCloseTo(pixelsOf(st, "main"), 9);
    expect(LEAST_PIXELS).toBe(14);
    // a scene that names `oldType` keeps the sizes from before pack 7 and no other scene does
    const kept = stageFor(stubPen(774, 448).pen, defineScene({ items: {}, camera: true, oldType: true, steps: [{ id: "one", pose: {} }] }));
    expect((["label", "number", "main"] as const).map((role) => pixelsOf(kept, role))).toEqual([13, 13, 20]);
    expect(kept.least).toBe(13);
    expect(wide.oldType).toBeUndefined();
  });

  it("leaves a property called side to the item that has it in a scene without a camera", () => {
    const own = defineScene({ items: { m: { kind: "custom", props: ["x", "side"], draw: () => {} } }, steps: [{ id: "one", pose: { m: { x: 1, side: 8.5 } } }] });
    const state = settle(own, { step: 0, values: {}, t: 0 });
    expect(readOf(own, state).alpha("m")).toBe(1);
    expect(valuesOf(state, "m").side).toBe(8.5);
  });

  it("keeps the older font, the same size for every kind of text and the 9 and 11 pixel floor on a stage without a camera", () => {
    const wide = stageOf(stubPen(774, 448).pen);
    const narrow = stageOf(stubPen(272, 272).pen, { w: 100, h: 100 });
    for (const st of [wide, narrow]) {
      expect(st.camera).toBe(false);
      for (const role of ["label", "number", "main", "head"] as const) expect(sizeOf(st, role)).toBe(2.2);
    }
    expect([wide.least, narrow.least]).toEqual([9, 11]);
    const { pen } = stubPen(774, 448);
    sText(pen, wide, "x", 10, 10);
    expect(pen.ctx.font).toBe(`${Math.max(9, Math.round(2.6 * wide.unit))}px ${PLAIN_FONT}`);
    const lit = stageOf(pen, undefined, false, undefined, true);
    sText(pen, lit, "x", 10, 10);
    expect(pen.ctx.font).toContain(PLAIN_FONT);
  });

  it("draws a side item at the side opacity, and moves the share smoothly", () => {
    const read = readOf(six, settle(six, { step: 1, values: {}, t: 0 }));
    expect(read.alpha("a")).toBeCloseTo(SIDE_ALPHA, 9);
    expect(read.alpha("b")).toBe(1);
    let s = settle(six, { step: 0, values: {}, t: 0 });
    let was = valuesOf(s, "a").side;
    for (let i = 0; i < 90; i += 1) {
      const before = s;
      s = advance(six, s, { step: 1, values: {}, t: (i + 1) * FRAME, playing: true });
      // the item changes between the two steps, so it takes the new share while it is hidden, and moves it smoothly while it is seen
      if (readOf(six, before).alpha("a") >= 0.01) expect(Math.abs(valuesOf(s, "a").side - was)).toBeLessThanOrEqual(3 * FRAME + 1e-9);
      was = valuesOf(s, "a").side;
    }
    expect(was).toBe(1);
  });

  it("gives a tie the line from the item it starts at to the border of the item it ends on, which follows them, and a formula its box", () => {
    const pen = stubPen(774, 448).pen;
    const st = stageFor(pen, six);
    const at = (step: number) => layoutOf({ pen, st }, six, settle(six, { step, values: {}, t: 0 })).shown;
    // the line ends on the ring of the dot it joins (a dot is 3 pixels in radius), not at its middle
    const ring = 3 / st.unit;
    const ends = (step: number) => {
      const mark = at(step).find((s) => s.item === "t")?.marks[0] as { pts: [number, number][]; r: number };
      expect(mark.r).toBeCloseTo(0.5 / st.unit, 9);
      return mark.pts;
    };
    const [first, second] = [ends(0), ends(1)];
    // and starts on the ring of the dot it starts at, a clear space off it, not at its middle
    const start = ring + spaceOf(st).gap / 2;
    expect(first[0][0]).toBeCloseTo(10 + start, 9);
    expect(first[0][1]).toBeCloseTo(10, 9);
    expect(first[1][0]).toBeCloseTo(30 - ring, 9);
    expect(first[1][1]).toBeCloseTo(10, 9);
    expect(second[0][0]).toBeCloseTo(60 + start, 9);
    expect(second[1][0]).toBeCloseTo(80 - ring, 9);
    expect(at(0).find((s) => s.item === "f")?.marks).toEqual([{ box: { x0: 10, y0: 27, x1: 30, y1: 33 } }]);
    expect(at(1).find((s) => s.item === "f")).toBeUndefined();
    expect(() => defineScene({ items: { a: { kind: "dot", colour: "#000" }, t: { kind: "tie", from: "a", to: "z", colour: "#000", weight: 1 } }, steps: [{ id: "x", pose: {} }] })).toThrow(/no item z/);
  });

  it("gives the page the formulas of the frame, at the main text size", () => {
    const connected = connect(six);
    const data = connected.build(connected.DEFAULTS);
    connected.draw(stubPen(774, 448).pen, data, {}, { step: 0 }, 0, false);
    const [one] = connected.formulas();
    expect(one).toMatchObject({ name: "f", tex: "x", size: 28 });
    expect(one.left).toBeGreaterThan(0);
    expect(one.left).toBeLessThan(1);
    connected.draw(stubPen(774, 448).pen, data, {}, { step: 1 }, 4, false);
    expect(connected.formulas()).toEqual([]);
  });

  it("fits the camera to what a step shows, leaving the margin and the same room on both sides, and moves to it smoothly", () => {
    const pen = stubPen(774, 448).pen;
    const view = fitView(pen, six, { step: 1, values: {}, narrow: false });
    expect((view.x1 - view.x0) / (view.y1 - view.y0)).toBeCloseTo(774 / 448, 9);
    const st = stageFor(pen, six);
    const { shown, labels } = layoutOf({ pen, st }, six, settle(six, { step: 1, values: {}, t: 0 }));
    expect(labels).toHaveLength(0);
    const xs = shown.flatMap((s) => s.marks.flatMap((m) => ("pts" in m ? m.pts.map((p) => p[0]) : [m.box.x0, m.box.x1])));
    expect(view.x0).toBeLessThan(Math.min(...xs));
    expect(view.x1).toBeGreaterThan(Math.max(...xs));
    expect((view.x0 + view.x1) / 2).toBeCloseTo((Math.min(...xs) + Math.max(...xs)) / 2, 1);
    expect(Math.min(...xs) - view.x0).toBeGreaterThanOrEqual(0.04 * (view.x1 - view.x0));
    const first = settle(six, { step: 0, values: {}, t: 0, view: fitView(pen, six, { step: 0, values: {}, narrow: false }) });
    let s = first;
    let was = viewOf(s).x0;
    for (let i = 0; i < 120; i += 1) {
      const before = s;
      s = advance(six, s, { step: 1, values: {}, t: (i + 1) * FRAME, playing: true, view });
      // the camera changes its view at once, and only when nothing is seen
      if (Math.abs(viewOf(s).x0 - was) > 1 + 1e-9) for (const name of Object.keys(six.items) as (keyof typeof six.items)[]) expect(readOf(six, before).alpha(name), name).toBeLessThan(0.01);
      was = viewOf(s).x0;
    }
    expect(viewOf(s)).toEqual(view);
    expect(stageFor(pen, six, s).x0).toBe(view.x0);
  });

  it("lays out the five layouts: the main part as large as the field lets it be, parts in order, one scale for a table", () => {
    const field = { w: 100, h: 75 };
    const part = (item: string, w: number, h: number) => ({ item, w, h });
    const solo = soloOf(field, part("m", 50, 25));
    expect(solo.m).toEqual({ x: 50, y: 37.5, k: (100 * FILL) / 50 });
    const pair = pairOf(field, part("a", 40, 30), part("b", 40, 30));
    expect(pair.a.k).toBe(pair.b.k);
    expect(pair.a.y).toBe(pair.b.y);
    expect(pair.a.x).toBeLessThan(pair.b.x);
    const source = sourceOf(field, part("r", 60, 10), [part("p", 30, 30), part("q", 30, 30)]);
    expect(source.r.y).toBeGreaterThan(source.p.y);
    expect(source.p.y).toBe(source.q.y);
    expect(source.r.k).toBeGreaterThan(source.p.k);
    const rows = rowsOf(field, [part("r1", 60, 4), part("r2", 60, 4), part("r3", 60, 4)], 4);
    expect([rows.r1.k, rows.r2.k]).toEqual([rows.r3.k, rows.r3.k]);
    expect(rows.r1.y).toBeGreaterThan(rows.r2.y);
    expect(rows.r2.y).toBeGreaterThan(rows.r3.y);
    const stack = stackOf(field, [part("g1", 80, 20), part("g2", 60, 20), part("g3", 70, 20)]);
    expect(new Set([stack.g1.x, stack.g2.x, stack.g3.x]).size).toBe(1);
    expect(stack.g1.y).toBeGreaterThan(stack.g3.y);
    for (const place of [...Object.values(pair), ...Object.values(source), ...Object.values(rows), ...Object.values(stack)]) expect(place.k).toBeGreaterThan(0);
  });

  it("measures the space between the parts of a group in heights of its text", () => {
    const box = (x0: number, x1: number) => ({ x0, y0: 0, x1, y1: 2 });
    expect(groupGap([box(0, 4), box(7, 10)], 2)).toBe(GROUP_GAP);
    expect(groupGap([box(0, 4)], 2)).toBe(0);
    expect(groupGap([box(0, 4), box(5, 10), box(30, 34)], 2)).toBeGreaterThan(GROUP_GAP);
  });
});

/** the cures after the chapter on the derivative: the hero as a list of items, a property left without a value, names the engine uses, the cost of a frame */
const dotItem = { kind: "dot", colour: "#000" } as const;
const needs: CustomItem<"x" | "k"> = { kind: "custom", props: ["x", "k"], draw: () => {} };

describe("The scene engine, the cures of the chapter", () => {
  it("takes the hero of a step as a list of item names or as one name, and refuses a name that is no item", () => {
    const items = { a: dotItem, b: dotItem };
    const made = defineScene({ items, steps: [{ id: "one", hero: ["a", "b"], pose: { a: {}, b: {} } }, { id: "two", hero: "a", pose: { a: {} } }, { id: "three", pose: { a: {} } }] });
    expect(made.steps.map((s) => heroesOf(s))).toEqual([["a", "b"], ["a"], []]);
    expect(() => defineScene({ items, steps: [{ id: "x", hero: ["a", "z"] as never, pose: { a: {} } }] })).toThrow(/step x hero: no item z/);
  });

  it("refuses a scene with a camera whose shown item has a property that nothing gives, naming the step, the item and the property", () => {
    const bare = () => defineScene({ camera: true, items: { m: needs }, steps: [{ id: "one", pose: { m: { x: 1 } } }] });
    expect(bare).toThrow("step one: item m has no value for the property k");
    const narrowed = () => defineScene({ camera: true, items: { m: needs }, narrow: { w: 100, h: 100 }, steps: [{ id: "two", pose: { m: { x: 1, k: 1 } }, narrow: { m: { x: 2 } }, narrowCues: [] }] });
    expect(narrowed).not.toThrow();
    const apart = () => defineScene({ camera: true, items: { m: needs, n: needs }, narrow: { w: 100, h: 100 }, steps: [{ id: "two", pose: { m: { x: 1, k: 1 } }, narrow: { n: { x: 2 } } }] });
    expect(apart).toThrow("step two: item n has no value for the property k on a narrow canvas");
    expect(() => defineScene({ items: { m: needs }, steps: [{ id: "one", pose: { m: { x: 1 } } }] })).not.toThrow();
  });

  it("takes a value from the pose, the default of the item, an act, a cue or a link, and starts a property at its default", () => {
    const sound = { camera: true as const, items: { m: needs } };
    expect(() => defineScene({ ...sound, steps: [{ id: "one", pose: { m: { x: 1, k: 2 } } }] })).not.toThrow();
    const defaulted = defineScene({ camera: true, items: { m: { ...needs, defaults: { k: 3 } } }, steps: [{ id: "one", pose: { m: { x: 1 } } }] });
    expect(valuesOf(settle(defaulted, { step: 0, values: {}, t: 0 }), "m")).toMatchObject({ x: 1, k: 3 });
    const acted = { ...sound, steps: [{ id: "one", pose: { m: { x: 1 } }, acts: ["go"] }], acts: { go: { start: 2, pose: (v: number) => ({ m: { k: v } }) } } };
    expect(() => defineScene(acted)).not.toThrow();
    expect(() => defineScene({ ...sound, steps: [{ id: "one", pose: { m: { x: 1 } }, cues: [{ at: 0, item: "m" as const, prop: "k" as const, to: 2 }] }] })).not.toThrow();
    expect(() => defineScene({ ...sound, steps: [{ id: "one", pose: { m: { x: 1 } } }], links: [{ item: "m", prop: "k", of: () => 1 }] })).not.toThrow();
    expect(() => defineScene({ ...sound, steps: [{ id: "one", pose: { m: { x: 1, k: Number.NaN } } }] })).toThrow("step one: item m has NaN for the property k");
  });

  it("refuses an item that declares a property under a name the engine uses, or a default for a property it does not have", () => {
    const named = (prop: "alpha" | "side", camera: boolean) => () => defineScene({ ...(camera ? { camera } : {}), items: { m: { kind: "custom", props: ["x", prop], draw: () => {} } }, steps: [{ id: "one", pose: { m: { x: 1, [prop]: 1 } } }] });
    expect(named("alpha", false)).toThrow("item m: the property alpha is a name the engine uses");
    expect(named("side", true)).toThrow("item m: the property side is a name the engine uses");
    expect(named("side", false)).not.toThrow();
    const stray = () => defineScene({ items: { m: { kind: "custom", props: ["x"], defaults: { y: 1 } as never, draw: () => {} } }, steps: [{ id: "one", pose: { m: { x: 1 } } }] });
    expect(stray).toThrow("item m: a default for y, which is not one of its properties");
  });

  it("starts the camera on the whole stage of the width it is laid out on: the narrow stage on a narrow canvas, and not the wide one", () => {
    const framed = defineScene({ camera: true, items: { a: dotItem }, narrow: { w: 100, h: 100 }, steps: [{ id: "one", pose: { a: { x: 10, y: 90 } } }] });
    const input = { step: 0, values: {}, t: 0 };
    const [wide, narrow] = [{ x0: 0, y0: 0, x1: 100, y1: 75 }, { x0: 0, y0: 0, x1: 100, y1: 100 }];
    expect(viewOf(settle(framed, input))).toEqual(wide);
    expect(viewOf(settle(framed, { ...input, narrow: true }))).toEqual(narrow);
    expect(viewOf(advance(framed, null, { ...input, playing: true, narrow: true }))).toEqual(narrow);
    expect(viewOf(advance(framed, null, { ...input, playing: true }))).toEqual(wide);
    const own = defineScene({ camera: true, items: { a: dotItem }, narrow: { w: 90, h: 120 }, wide: { w: 130, h: 75 }, steps: [{ id: "one", pose: { a: { x: 10, y: 10 } } }] });
    expect(viewOf(settle(own, { ...input, narrow: true }))).toEqual({ x0: 0, y0: 0, x1: 90, y1: 120 });
    expect(viewOf(settle(own, input))).toEqual({ x0: 0, y0: 0, x1: 130, y1: 75 });
    // a scene with no narrow stage has none to look at, whatever the canvas says
    const bare = defineScene({ camera: true, items: { a: dotItem }, steps: [{ id: "one", pose: { a: { x: 10, y: 10 } } }] });
    expect(viewOf(settle(bare, { ...input, narrow: true }))).toEqual(wide);
    expect(connect(framed).camera).toBe(true);
    expect(connect(scene).camera).toBe(false);
  });

  it("gives the values of an item from the frame it is asked of, whichever frame that is", () => {
    const run = settle(scene, { step: 0, values: {}, t: 0 });
    const next = advance(scene, run, { step: 1, values: {}, t: 0.1, playing: true });
    expect(valuesOf(run, "p").x).toBe(20);
    expect(valuesOf(next, "p").x).toBeCloseTo(20 + 6, 9);
    expect(valuesOf(run, "p").x).toBe(20);
    expect(valuesOf(run, "nothing")).toEqual({});
  });
});
