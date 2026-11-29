import { describe, expect, it } from "vitest";
import type { Pen } from "@/components/Plot";
import { BASE, CROWD, DEFAULTS, LONG, ONE_PLAYER, PLAYERS, PRIZE_LEAST, PRIZE_MOST, SHORT, SHORT_VIEW, build, canPlay, draw, gainText, onStep, playMore, scoreOf, setPrize, topLine } from "@/scenes/probability/game";
import { STEPS } from "@/storylines/probability/game";
import { expectedGain } from "@/systems/probability";

/** a pen that draws nothing: every call on it or on its context is accepted */
function quietPen(): Pen {
  const own: Record<string, unknown> = { globalAlpha: 1, measureText: () => ({ width: 10 }) };
  const ctx = new Proxy(own, {
    get: (target, key: string) => (key in target ? target[key] : () => {}),
    set: (target, key: string, value) => {
      target[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
  const skip = () => {};
  return { ctx, width: 390, height: 300, box: { x0: 0, x1: 1, y0: 0, y1: 1 }, px: (x: number) => x, py: (y: number) => y, wx: (p: number) => p, wy: (p: number) => p, line: skip, dot: skip, ring: skip, arrow: skip, axes: skip, text: skip } as unknown as Pen;
}

describe("The game story", () => {
  it("costs 2, pays 10 on a six, and expects -1/3 a round at 10, 0 at 12 and a loss below 12", () => {
    expect(expectedGain(10, 2)).toBeCloseTo(-1 / 3, 12);
    expect(expectedGain(12, 2)).toBe(0);
    for (let prize = PRIZE_LEAST; prize < 12; prize += 1) expect(expectedGain(prize, 2), `prize ${prize}`).toBeLessThan(0);
    expect(6 * 2 - 10).toBe(2);
    expect(gainText(10)).toBe("−1/3");
    expect(gainText(12)).toBe("0");
    expect(gainText(14)).toBe("+1/3");
  });

  it("shows one long player from seed 6 who ends 250 below zero, and twelve players from seeds 41 to 52", () => {
    expect(ONE_PLAYER.seed).toBe(6);
    expect(scoreOf(ONE_PLAYER, LONG)).toBe(-250);
    expect(CROWD.map((p) => p.seed)).toEqual([41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52]);
    expect(CROWD.map((p) => scoreOf(p, SHORT))).toEqual([0, -10, 10, -10, 0, -10, -40, -30, -10, -10, 10, -30]);
    for (const p of CROWD) expect(scoreOf(p, LONG), `seed ${p.seed}`).toBeLessThan(0);
    for (const p of CROWD) {
      for (let n = 0; n <= SHORT; n += 1) {
        expect(scoreOf(p, n)).toBeGreaterThanOrEqual(SHORT_VIEW.span[0]);
        expect(scoreOf(p, n)).toBeLessThanOrEqual(SHORT_VIEW.span[1]);
      }
    }
  });

  it("adds one player a press up to twelve, keeps the players and the prize from step to step", () => {
    let v = DEFAULTS;
    for (let i = 0; i < PLAYERS + 5; i += 1) v = playMore(v);
    expect(v.played).toBe(PLAYERS - BASE);
    expect(canPlay(v)).toBe(false);
    expect(canPlay(DEFAULTS)).toBe(true);
    const own = setPrize(v, 20);
    expect(own.prize).toBe(PRIZE_MOST);
    expect(setPrize(v, 1).prize).toBe(PRIZE_LEAST);
    expect(onStep(own)).toEqual(own);
    expect(topLine("short", build(v), { own: 0 })).toBe("Games: 12. Above zero: 2");
    expect(topLine("fair", build(setPrize(v, 10)), { own: 1 })).toBe("Prize: 10. Expected gain: −1/3");
    expect(topLine("fair", build(setPrize(v, 10)), { own: 0 })).toBe("Prize: 10. Expected gain: −1/3");
    expect(topLine("fair", build(DEFAULTS), { own: 1 })).toBe("Prize: 12. Expected gain: 0");
  });

  it("sets the prize back to 10 on the last step and keeps the reader's prize for the step that changes it", () => {
    const fair = STEPS.find((s) => s.id === "fair");
    const last = STEPS[STEPS.length - 1];
    expect(last.id).toBe("next");
    expect(fair?.set.own).toBe(1);
    expect(last.set.own).toBe(0);
    const values = onStep(DEFAULTS);
    expect(values.prize).toBe(12);
    expect(topLine("fair", build(values), last.set)).toBe("Prize: 10. Expected gain: −1/3");
    expect(topLine("fair", build(values), fair?.set ?? last.set)).toBe("Prize: 12. Expected gain: 0");
    expect(gainText(10)).toBe("−1/3");
  });

  it("draws every step at every prize and with every number of players, at any moment", () => {
    const pen = quietPen();
    for (const step of STEPS) {
      for (const prize of [PRIZE_LEAST, 10, 12, PRIZE_MOST]) {
        for (const played of [0, PLAYERS - BASE]) {
          for (const t of [0, 0.3, 0.9, 1.6, 40]) {
            expect(() => draw(pen, build({ played, prize }), step.fade, step.set, t, true), `${step.id} ${prize} ${played} ${t}`).not.toThrow();
          }
        }
      }
    }
  });
});
