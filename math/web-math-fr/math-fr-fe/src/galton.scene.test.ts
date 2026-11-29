import { describe, expect, it } from "vitest";
import type { Pen } from "@/components/Plot";
import { BALLS, DEFAULTS, MOST, applyAct, build, canDrop, draw, dropMore, onStep, topLine } from "@/scenes/probability/galton";
import { STEPS } from "@/storylines/probability/galton";

describe("The galton story", () => {
  it("piles the first 2000 balls high in the middle and low at the edges", () => {
    const counts = build(DEFAULTS).free.counts;
    expect(counts).toHaveLength(13);
    expect(counts.reduce((s, n) => s + n, 0)).toBe(BALLS);
    expect(Math.max(...counts)).toBe(counts[6]);
    expect(counts[0]).toBeLessThan(counts[1]);
    expect(counts[12]).toBeLessThan(counts[11]);
  });

  it("adds 2000 balls on each press, up to a limit", () => {
    const once = dropMore(DEFAULTS);
    expect(topLine("many", build(once), { rows: 12, own: 0 })).toBe("Balls: 4,000. Cells: 13");
    let v = DEFAULTS;
    for (let i = 0; i < MOST + 3; i += 1) v = dropMore(v);
    expect(v.drops).toBe(MOST);
    expect(canDrop(v)).toBe(false);
  });

  it("follows the slider for the rows and keeps the reader's number on the later steps", () => {
    const values = { ...DEFAULTS, rows: 20 };
    expect(applyAct({ rows: 12, own: 0 }, values, "rows").rows).toBe(20);
    expect(applyAct({ rows: 12, own: 1 }, values, null).rows).toBe(20);
    expect(applyAct({ rows: 12, own: 0 }, values, null).rows).toBe(12);
    expect(onStep(values).rows).toBe(20);
    expect(build(values).free.counts).toHaveLength(21);
  });

  it("draws the later steps on a board of another number of rows, and the earlier ones on 12 rows", () => {
    const ctx = new Proxy({ globalAlpha: 1, measureText: () => ({ width: 10 }) } as Record<string, unknown>, {
      get: (target, key: string) => (key in target ? target[key] : () => {}),
      set: (target, key: string, value) => { target[key] = value; return true; },
    }) as unknown as CanvasRenderingContext2D;
    const pen = { ctx, width: 400, height: 300, line: () => {}, dot: () => {}, ring: () => {} } as unknown as Pen;
    const data = build({ ...DEFAULTS, rows: 30, drops: 2 });
    for (const step of STEPS) {
      const set = applyAct(step.set, data.values, step.act);
      for (const t of [0, 0.5, 3]) expect(() => draw(pen, data, step.fade, set, t), step.id).not.toThrow();
    }
  });
});
