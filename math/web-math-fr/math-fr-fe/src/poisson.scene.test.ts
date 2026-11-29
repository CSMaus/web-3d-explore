import { describe, expect, it } from "vitest";
import type { Pen } from "@/components/Plot";
import { DEFAULTS, MOST_CUTS, applyAct, build, canCut, cutMore, draw, onStep, silence, topLine } from "@/scenes/probability/poisson";
import { STEPS } from "@/storylines/probability/poisson";

describe("The poisson story", () => {
  it("fills 20 minutes with 69 calls at 3 a minute, one minute of them silent", () => {
    const data = build(DEFAULTS);
    expect(data.tape.calls).toHaveLength(69);
    expect(data.tape.silent).toEqual([9]);
  });

  it("gives the chances of silence the texts name", () => {
    expect(silence(6, 3).toFixed(3)).toBe("0.016");
    expect(silence(60, 3).toFixed(3)).toBe("0.046");
    expect(silence(600, 3).toFixed(4)).toBe("0.0494");
    expect(silence(6000, 3).toFixed(4)).toBe("0.0497");
    expect(Math.exp(-3).toFixed(4)).toBe("0.0498");
    expect(silence(600000, 1).toFixed(3)).toBe("0.368");
  });

  it("cuts ten times finer on each press, up to a limit", () => {
    const once = cutMore(DEFAULTS);
    expect(topLine("finer", build(once), { mean: 3, own: 0 })).toBe("Pieces 6,000: 0.0497. 60,000: 0.0498");
    let v = DEFAULTS;
    for (let i = 0; i < MOST_CUTS + 3; i += 1) v = cutMore(v);
    expect(v.cuts).toBe(MOST_CUTS);
    expect(canCut(v)).toBe(false);
  });

  it("follows the slider for the average and keeps the reader's number on the later steps", () => {
    const values = { ...DEFAULTS, mean: 5 };
    expect(applyAct({ mean: 3, own: 0 }, values, "rate").mean).toBe(5);
    expect(applyAct({ mean: 3, own: 1 }, values, null).mean).toBe(5);
    expect(applyAct({ mean: 3, own: 0 }, values, null).mean).toBe(3);
    expect(onStep(values).mean).toBe(5);
    expect(topLine("rate", build(values), { mean: 5, own: 1 })).toBe("Average: 5. Silence: 0.0067");
    expect(build(values).free.calls.length).toBeGreaterThan(69);
  });

  it("draws every step with another average and with every cut made", () => {
    const ctx = new Proxy({ globalAlpha: 1, measureText: () => ({ width: 10 }) } as Record<string, unknown>, {
      get: (target, key: string) => (key in target ? target[key] : () => {}),
      set: (target, key: string, value) => { target[key] = value; return true; },
    }) as unknown as CanvasRenderingContext2D;
    const pen = { ctx, width: 400, height: 300, line: () => {}, dot: () => {}, ring: () => {} } as unknown as Pen;
    const data = build({ mean: 0.5, cuts: MOST_CUTS });
    for (const step of STEPS) {
      const set = applyAct(step.set, data.values, step.act);
      for (const t of [0, 0.5, 3]) expect(() => draw(pen, data, step.fade, set, t), step.id).not.toThrow();
    }
  });
});
