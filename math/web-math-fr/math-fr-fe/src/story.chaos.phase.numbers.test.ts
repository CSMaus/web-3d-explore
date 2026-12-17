import { describe, expect, it } from "vitest";
import { PLACES, scene, slotOf, startOf } from "@/scenes/chaos/phase";
import { actValues, readOf, settle } from "@/scenes/stage/engine";
import { FRICTION, HUNT_REST, PUSH, PUSHED, SPAN, dampedAt, drivenAt, huntAt, huntPeriod } from "@/systems/phasepath";

/** every number the texts of the phase page state, recomputed from the rules and from the settled scene */
const STEP = Object.fromEntries(scene.steps.map((s, i) => [s.id, i]));
const TURN = 2 * Math.PI;
const INSIDE: [number, number] = [1, 0];
const OUTSIDE: [number, number] = [3, -2.5];
const HUNT_START: [number, number] = [5, 1];
const NEAR = 0.05;
const EDGE = 3.4;
const BOX = { x0: -0.5, x1: 8, y0: -0.5, y1: 5 };

const RATE = 2;
const settled = (id: string, values: Record<string, number> = {}, t = 0) => readOf(scene, settle(scene, { step: STEP[id], values: { ...actValues(scene), ...values }, t }));
const radius = (p: [number, number]) => Math.hypot(p[0], p[1]);
const sample = (at: (u: number) => [number, number], from: number, to: number, step = 0.05) => {
  const out: [number, number][] = [];
  for (let u = from; u <= to; u += step) out.push(at(u));
  return out;
};

describe("The numbers of the phase page", () => {
  it("two: a swing at the lowest place is at position 0, at rest or with the speed of the push", () => {
    expect(dampedAt(0, PUSHED, 0)).toEqual([0, PUSH]);
    expect(settled("two").value("posA", "value")).toBe(0);
    expect(settled("two").value("spdA", "value")).toBe(0);
    // the pushed swing has flown an eighth of a turn: up and still moving
    // the pushed swing stands at the lowest place with the speed of the push, and an eighth of a turn later it is up and still moving
    expect(settled("two").value("posB", "value")).toBe(0);
    expect(settled("two").value("spdB", "value")).toBeCloseTo(PUSH, 2);
    const later = settled("two", {}, TURN / 8 / RATE);
    expect(later.value("posB", "value")).toBeCloseTo(PUSH * Math.sin(TURN / 8), 2);
    expect(later.value("spdB", "value")).toBeCloseTo(PUSH * Math.cos(TURN / 8), 2);
  });

  it("graphs: the speed is zero where the position is farthest out, and greatest at the bottom", () => {
    const run = sample((u) => dampedAt(0, PUSHED, u), 0, TURN);
    const farthest = run.reduce((a, p) => (Math.abs(p[0]) > Math.abs(a[0]) ? p : a));
    expect(Math.abs(farthest[1])).toBeLessThan(NEAR * PUSH);
    const fastest = run.reduce((a, p) => (Math.abs(p[1]) > Math.abs(a[1]) ? p : a));
    expect(Math.abs(fastest[0])).toBeLessThan(NEAR * PUSH);
    expect(Math.abs(fastest[1])).toBeCloseTo(PUSH, 2);
  });

  it("loop: after one trip round the state is back where it started", () => {
    const back = dampedAt(0, PUSHED, TURN);
    expect(back[0]).toBeCloseTo(0, 3);
    expect(back[1]).toBeCloseTo(PUSH, 3);
    // two and a half turns into the run the count has reached 2
    expect(settled("loop", {}, (2.5 * TURN) / RATE).value("count", "value")).toBeCloseTo(2.5, 1);
  });

  it("friction: each swing is smaller than the last and the point ends at the centre", () => {
    const peaks = [1, 2, 3].map((k) => radius(dampedAt(FRICTION, PUSHED, k * TURN)));
    expect(peaks[1]).toBeLessThan(peaks[0]);
    expect(peaks[2]).toBeLessThan(peaks[1]);
    expect(radius(dampedAt(FRICTION, PUSHED, SPAN))).toBeLessThan(NEAR);
    expect(settled("friction").value("law", "damp")).toBeCloseTo(FRICTION, 9);
  });

  it("click: with friction every start ends at the same point", () => {
    for (const p of PLACES) expect(radius(dampedAt(FRICTION, p, SPAN))).toBeLessThan(NEAR);
    const place = PLACES[0];
    const slot = slotOf(place);
    const [x, y] = startOf(slot);
    expect(Math.abs(x - place[0])).toBeLessThan(NEAR + 0.01);
    expect(Math.abs(y - place[1])).toBeLessThan(NEAR + 0.01);
    expect(settled("click", { s0: slot }).alpha("s0")).toBe(1);
    expect(settled("click").alpha("s0")).toBe(0);
  });

  it("click: the swing goes from the start placed last", () => {
    const slot = slotOf(PLACES[1]);
    const [x, y] = startOf(slot);
    expect(settled("click", { s0: slot, latest: slot }).value("law", "sx")).toBeCloseTo(x, 9);
    expect(settled("click", { s0: slot, latest: slot }).value("law", "sy")).toBeCloseTo(y, 9);
    expect(settled("click").value("law", "sy")).toBeCloseTo(PUSH, 9);
  });

  it("furs: one round of the hares and lynxes is ten years of the waves, and the lynx wave peaks after the hare wave", () => {
    const period = huntPeriod(HUNT_START);
    const back = huntAt(HUNT_START, period);
    expect(Math.abs(back[0] - HUNT_START[0])).toBeLessThan(NEAR);
    expect(Math.abs(back[1] - HUNT_START[1])).toBeLessThan(NEAR);
    const round = Array.from({ length: 200 }, (_, k) => huntAt(HUNT_START, (period * k) / 200));
    const peak = (which: number) => round.reduce((a, s, k) => (s[which] > round[a][which] ? k : a), 0);
    expect(peak(1)).toBeGreaterThan(peak(0));
  });

  it("pumped: from inside and from outside the motion settles on the same loop", () => {
    const widest = (start: [number, number]) => Math.max(...sample((u) => drivenAt(start, u), SPAN - TURN, SPAN).map((p) => Math.abs(p[0])));
    expect(Math.abs(widest(INSIDE) - widest(OUTSIDE))).toBeLessThan(NEAR);
    expect(widest(INSIDE)).toBeGreaterThan(1.9);
  });

  it("pumped: both paths stay on the plane and are on the loop by the end of the run", () => {
    for (const start of [INSIDE, OUTSIDE]) {
      const path = sample((u) => drivenAt(start, u), 0, SPAN);
      expect(Math.max(...path.map((p) => Math.abs(p[0])), ...path.map((p) => Math.abs(p[1])))).toBeLessThan(EDGE);
      const early = sample((u) => drivenAt(start, u), 24 - TURN, 24);
      const late = sample((u) => drivenAt(start, u), SPAN - TURN, SPAN);
      expect(Math.abs(Math.max(...early.map((p) => p[0])) - Math.max(...late.map((p) => p[0])))).toBeLessThan(NEAR);
    }
  });

  it("hares: the two numbers circle a loop round the rest state and stay on the plane", () => {
    const loop = sample((u) => huntAt(HUNT_START, u), 0, SPAN);
    expect(Math.min(...loop.map((p) => p[0]))).toBeGreaterThan(BOX.x0);
    expect(Math.max(...loop.map((p) => p[0]))).toBeLessThan(BOX.x1);
    expect(Math.min(...loop.map((p) => p[1]))).toBeGreaterThan(BOX.y0);
    expect(Math.max(...loop.map((p) => p[1]))).toBeLessThan(BOX.y1);
    expect(Math.min(...loop.map((p) => p[0]))).toBeLessThan(HUNT_REST[0]);
    expect(Math.max(...loop.map((p) => p[0]))).toBeGreaterThan(HUNT_REST[0]);
    const back = huntAt(HUNT_START, 0);
    expect(back).toEqual(HUNT_START);
  });

  it("next: a point and a loop are the two ends of motion on a plane", () => {
    expect(radius(dampedAt(FRICTION, OUTSIDE, SPAN))).toBeLessThan(NEAR);
    expect(settled("next").alpha("miniRest")).toBe(1);
  });
});
