import { describe, expect, it } from "vitest";
import type { Pen } from "@/components/Plot";
import { DEFAULTS, MOST_WAITED, aheadAfter, applyAct, build, draw, onStep, stillAfter, topLine } from "@/scenes/probability/memory";
import { STEPS } from "@/storylines/probability/memory";
import { mean, samples } from "@/systems/probability";

describe("The memory story", () => {
  it("holds the 10,000 waits of the bins page, 3692 of them longer than 10 minutes", () => {
    const data = build(DEFAULTS);
    expect(data.waits).toHaveLength(10000);
    expect(Array.from(data.waits)).toEqual(Array.from(samples("exponential", 10000, 4)));
    expect(stillAfter(10)).toBe(3692);
    expect(stillAfter(10)).toBe(data.waits.filter((w) => w > 10).length);
    expect(stillAfter(5)).toBe(6006);
  });

  it("gives 10 minutes ahead on average, the same as all the waits from the start", () => {
    expect(Math.round(aheadAfter(10))).toBe(10);
    expect(Math.round(mean(build(DEFAULTS).waits))).toBe(10);
  });

  it("keeps the reader's time on the slider's step only, and from step to step", () => {
    const values = { waited: 30 };
    expect(applyAct({ waited: 10 }, values, "waited").waited).toBe(30);
    expect(applyAct({ waited: 10 }, values, null).waited).toBe(10);
    expect(onStep(values)).toEqual(values);
    expect(topLine("change", build(values), { waited: 30 })).toBe(`Waited: 30 min. Still waiting: ${stillAfter(30)}`);
  });

  it("draws every step at every time waited, at any moment", () => {
    const ctx = new Proxy({ globalAlpha: 1, measureText: () => ({ width: 10 }) } as Record<string, unknown>, {
      get: (target, key: string) => (key in target ? target[key] : () => {}),
      set: (target, key: string, value) => { target[key] = value; return true; },
    }) as unknown as CanvasRenderingContext2D;
    const pen = { ctx, width: 400, height: 300, line: () => {}, dot: () => {}, ring: () => {} } as unknown as Pen;
    for (const waited of [0, 5, 20, MOST_WAITED]) {
      const data = build({ waited });
      for (const step of STEPS) {
        const set = applyAct(step.set, data.values, step.act);
        for (const t of [0, 0.2, 0.5, 0.9, 3]) expect(() => draw(pen, data, step.fade, set, t, true), step.id).not.toThrow();
      }
    }
  });
});
