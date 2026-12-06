import { describe, expect, it } from "vitest";
import type { Pen } from "@/components/Plot";
import { stageOf } from "@/scenes/kit";
import { connect } from "@/scenes/stage/connect";
import { layoutOf } from "@/scenes/stage/draw";
import { actValues, advance, defineScene, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import { clearance, placeOf, plateBox, spaceOf, spotsAround, STAGE_BOX } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import type { State } from "@/scenes/stage/types";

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
