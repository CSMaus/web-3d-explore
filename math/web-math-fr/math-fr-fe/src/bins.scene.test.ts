import { describe, expect, it } from "vitest";
import type { Pen } from "@/components/Plot";
import { DEFAULTS, WIDTHS, applyAct, areaOf, build, cutAt, draw, onStep, shareOver, topLine } from "@/scenes/probability/bins";
import { STEPS } from "@/storylines/probability/bins";

describe("The bins story", () => {
  it("holds 10,000 waits, none exactly on 7, and 13 in 100 longer than 20 minutes", () => {
    const data = build(DEFAULTS);
    expect(data.waits).toHaveLength(10000);
    expect(data.waits.filter((w) => w === 7)).toHaveLength(0);
    expect(Math.round(shareOver(20) * 100)).toBe(13);
  });

  it("gives the share and the area from 5 to 10 minutes the pictures name", () => {
    const fives = build(DEFAULTS).waits.filter((w) => w >= 5 && w < 10).length;
    expect((fives / 10000).toFixed(3)).toBe("0.231");
    expect(areaOf(5, 10).toFixed(3)).toBe("0.239");
    expect(WIDTHS.every((w) => Number.isInteger(5 / w) && Number.isInteger(50 / w))).toBe(true);
  });

  it("keeps the reader's width and border on the later steps", () => {
    const values = { width: 0.5, cut: 35 };
    expect(applyAct({ width: 5, cut: 20, own: 0 }, values, "narrow").width).toBe(0.5);
    expect(applyAct({ width: 5, cut: 20, own: 1 }, values, null).width).toBe(0.5);
    expect(applyAct({ width: 0.25, cut: 20, own: 0 }, values, null).width).toBe(0.25);
    expect(applyAct({ width: 0.25, cut: 20, own: 0 }, values, "border").cut).toBe(35);
    expect(applyAct({ width: 0.25, cut: 20, own: 2 }, values, null).cut).toBe(35);
    expect(onStep(values)).toEqual(values);
    expect(topLine("border", build(values), { width: 0.25, cut: 35, own: 0 })).toMatch(/^Longer than 35 min: \d+ waits in 100$/);
  });

  it("puts the border under the pointer in whole minutes on the axis", () => {
    expect(cutAt(8)).toBe(0);
    expect(cutAt(94)).toBe(50);
    expect(cutAt(-20)).toBe(0);
    expect(cutAt(200)).toBe(50);
    expect(cutAt(8 + 20 * (86 / 50))).toBe(20);
  });

  it("draws every step at every width and border", () => {
    const ctx = new Proxy({ globalAlpha: 1, measureText: () => ({ width: 10 }) } as Record<string, unknown>, {
      get: (target, key: string) => (key in target ? target[key] : () => {}),
      set: (target, key: string, value) => { target[key] = value; return true; },
    }) as unknown as CanvasRenderingContext2D;
    const pen = { ctx, width: 400, height: 300, line: () => {}, dot: () => {}, ring: () => {} } as unknown as Pen;
    for (const width of WIDTHS) {
      for (const cut of [0, 20, 50]) {
        const data = build({ width, cut });
        for (const step of STEPS) {
          const set = applyAct(step.set, data.values, step.act);
          for (const t of [0, 0.5, 3]) expect(() => draw(pen, data, step.fade, set, t), step.id).not.toThrow();
        }
      }
    }
  });
});
