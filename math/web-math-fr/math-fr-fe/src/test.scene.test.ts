import { describe, expect, it } from "vitest";
import type { Pen } from "@/components/Plot";
import { CHAIN, DEFAULTS, RATES, build, draw, onStep, rateIndex, setRate, testAgain, topLine } from "@/scenes/probability/test";
import { STEPS } from "@/storylines/probability/test";
import { counted } from "@/systems/probability";

const FIXED = { own: 0 };
const OWN = { own: 1 };
const screen = (people: number, ill: number) => ({ people, prevalence: ill / people, sensitivity: 0.99, falsePositive: 0.05 });
const full = STEPS[STEPS.length - 1].fade;

describe("The test story", () => {
  it("counts whole people: 100 ill, 99 and 4995 positive, then 98 and 250, then 97 and 13", () => {
    const first = counted(screen(100000, 100));
    expect([first.ill, first.healthy, first.illPositive, first.healthyPositive, first.positive]).toEqual([100, 99900, 99, 4995, 5094]);
    const second = counted(screen(first.positive, first.illPositive));
    expect([second.illPositive, second.healthyPositive]).toEqual([98, 250]);
    const third = counted(screen(second.positive, second.illPositive));
    expect([third.illPositive, third.healthyPositive]).toEqual([97, 13]);
    expect(CHAIN.map((c) => Math.round(c * 1000) / 1000)).toEqual([0.001, 0.019, 0.282, 0.882]);
    expect(counted(screen(100000, 10000)).share).toBe(0.6875);
  });

  it("keeps the reader's rate between 1 in 1000 and 1 in 2, and from step to step", () => {
    expect(DEFAULTS.per).toBe(10);
    expect(RATES[0]).toBe(1000);
    expect(RATES[RATES.length - 1]).toBe(2);
    expect(setRate(DEFAULTS, -3).per).toBe(1000);
    expect(setRate(DEFAULTS, 99).per).toBe(2);
    expect(rateIndex(setRate(DEFAULTS, 2))).toBe(2);
    const values = setRate(DEFAULTS, 0);
    expect(onStep(values)).toEqual(values);
    expect(topLine("common", build(values), OWN)).toBe("Ill 1 in 1,000. Right: 2 in 100");
    expect(topLine("common", build(DEFAULTS), OWN)).toBe("Ill 1 in 10. Right: 69 in 100 ≈ 2/3");
    expect(topLine("common", build(DEFAULTS), FIXED)).toBe("Ill 1 in 1,000. Right: 2 in 100");
  });

  it("shows each number of the first step above the picture only once the picture shows it", () => {
    const data = build(DEFAULTS);
    const start = STEPS[0].fade;
    expect(topLine("hook", data, FIXED, start, 0.1, true)).toBe("A positive test");
    expect(topLine("hook", data, FIXED, start, 0.7, true)).toBe("Finds: 99 of 100");
    expect(topLine("hook", data, FIXED, start, 1.2, true)).toBe("Finds: 99 of 100. Wrong: 5 of 100");
    expect(topLine("hook", data, FIXED)).toBe("Finds: 99 of 100. Wrong: 5 of 100");
  });

  it("plays the second and third tests on entering the step and again on every press, never past 88", () => {
    const data = build(DEFAULTS);
    expect(topLine("again", data, FIXED, full, 10, true)).toBe("Chance in 100: 0.1 → 1.9");
    expect(topLine("again", data, FIXED, full, 11, true)).toBe("Chance in 100: 0.1 → 1.9 → 28");
    expect(topLine("again", data, FIXED, full, 12, true)).toBe("Chance in 100: 0.1 → 1.9 → 28 → 88");
    const pressed = build(testAgain(testAgain(DEFAULTS)));
    expect(topLine("again", pressed, FIXED, full, 13, true)).toBe("Chance in 100: 0.1 → 1.9");
    expect(topLine("again", pressed, FIXED, full, 20, true)).toBe("Chance in 100: 0.1 → 1.9 → 28 → 88");
  });

  it("draws every step at every rate and after presses, at any moment", () => {
    const ctx = new Proxy({ globalAlpha: 1, measureText: () => ({ width: 10 }) } as Record<string, unknown>, {
      get: (target, key: string) => (key in target ? target[key] : () => {}),
      set: (target, key: string, value) => { target[key] = value; return true; },
    }) as unknown as CanvasRenderingContext2D;
    const pen = { ctx, width: 400, height: 300, line: () => {}, dot: () => {}, ring: () => {} } as unknown as Pen;
    for (const values of [DEFAULTS, setRate(DEFAULTS, 0), setRate(testAgain(DEFAULTS), RATES.length - 1)]) {
      const data = build(values);
      for (const step of STEPS) {
        for (const t of [0, 0.2, 0.7, 1.3, 4]) expect(() => draw(pen, data, step.fade, step.set, t, true), step.id).not.toThrow();
      }
    }
  });
});
