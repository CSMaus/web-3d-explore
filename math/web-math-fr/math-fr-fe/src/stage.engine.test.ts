import { describe, expect, it } from "vitest";
import type { Pen } from "@/components/Plot";
import { stageOf } from "@/scenes/kit";
import { connect } from "@/scenes/stage/connect";
import { layoutOf, stageFor } from "@/scenes/stage/draw";
import { actValues, advance, defineScene, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import { clearance, placeOf, plateBox, spaceOf, spotsAround, STAGE_BOX } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { lazyOf, prepareAhead } from "@/scenes/stage/prepare";
import type { Ctx, State } from "@/scenes/stage/types";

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
