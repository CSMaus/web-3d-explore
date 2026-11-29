import { describe, expect, it } from "vitest";
import type { Pen } from "@/components/Plot";
import { DEFAULTS, HIT, LINES, MOST_ADDED, ONE_ABOVE, addMore, build, canAdd, columns, draw, onStep, restart, topLine, typical } from "@/scenes/probability/walks";
import { STEPS } from "@/storylines/probability/walks";

describe("The walks story", () => {
  it("spreads 100 lines to a typical distance of 10 after 100 tosses and 20 after 400", () => {
    expect(Math.round(typical(100))).toBe(10);
    expect(Math.round(typical(400))).toBe(20);
  });

  it("finds the shares near a half the rarest among the first 100 lines, and the two edges the most common", () => {
    const c = columns(1);
    expect(c.reduce((a, b) => a + b, 0)).toBe(LINES);
    const middle = Math.max(c[4], c[5]);
    for (const i of [0, 1, 2, 3, 6, 7, 8, 9]) expect(middle, `column ${i}`).toBeLessThan(c[i]);
    const edge = Math.min(c[0], c[9]);
    for (const i of [1, 2, 3, 4, 5, 6, 7, 8]) expect(edge, `column ${i}`).toBeGreaterThan(c[i]);
  });

  it("grows the edge columns faster than the middle ones with every 100 lines added", () => {
    for (let nb = 1; nb <= MOST_ADDED + 1; nb += 1) {
      const a = columns(nb);
      const b = columns(nb + 1);
      expect(b[0] + b[9] - a[0] - a[9], `batch ${nb}`).toBeGreaterThan(b[4] + b[5] - a[4] - a[5]);
    }
  });

  it("leads above zero with the one line for 378 of 400 tosses, and meets the wall at 10 on toss 120", () => {
    expect(ONE_ABOVE).toBe(378);
    expect(HIT).toBe(120);
  });

  it("keeps the reader's lines from step to step and stops adding at the limit", () => {
    let values = restart(DEFAULTS);
    expect(values.runs).toBe(1);
    for (let i = 0; i < MOST_ADDED + 3; i += 1) values = addMore(values);
    expect(values.added).toBe(MOST_ADDED);
    expect(canAdd(values)).toBe(false);
    expect(onStep(values)).toEqual(values);
    expect(topLine("more", build(values), { tosses: 400 })).toMatch(new RegExp(`^Lines: ${(MOST_ADDED + 2) * LINES}\\. `));
  });

  it("draws every step with any number of lines added, at any moment", () => {
    const ctx = new Proxy({ globalAlpha: 1, measureText: () => ({ width: 10 }) } as Record<string, unknown>, {
      get: (target, key: string) => (key in target ? target[key] : () => {}),
      set: (target, key: string, value) => { target[key] = value; return true; },
    }) as unknown as CanvasRenderingContext2D;
    const pen = { ctx, width: 400, height: 300, line: () => {}, dot: () => {}, ring: () => {} } as unknown as Pen;
    for (const added of [0, 3, MOST_ADDED]) {
      const data = build({ runs: added, added });
      for (const step of STEPS) {
        for (const t of [0, 0.2, 0.5, 0.9, 3]) expect(() => draw(pen, data, step.fade, step.set, t, true), step.id).not.toThrow();
      }
    }
  });
});
