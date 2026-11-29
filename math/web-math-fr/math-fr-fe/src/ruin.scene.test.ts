import { describe, expect, it } from "vitest";
import type { Pen } from "@/components/Plot";
import { DEFAULTS, FIRST_TOSSES, GAMES, MOST_PLAYED, SHORT, TILT, atWalls, build, canPlay, draw, longest, onStep, playMore, setCoin, topLine, wonUpTo } from "@/scenes/probability/ruin";
import { STEPS } from "@/storylines/probability/ruin";
import { expectedBets, reachChance } from "@/systems/probability";

const GAME = { start: 10, goal: 20 };

describe("The ruin story", () => {
  it("gives 1 in 2 with a fair coin, 40 in 100 at 49 wins, 12 in 100 at 45 and about 100 tosses a game", () => {
    expect(reachChance(10, 20, 0.5)).toBe(0.5);
    expect(Math.round(reachChance(10, 20, TILT) * 100)).toBe(40);
    expect(Math.round(reachChance(10, 20, 0.45) * 100)).toBe(12);
    expect(SHORT).toBe(100);
    expect(Math.round(expectedBets(10, 20, 0.5))).toBe(100);
    expect(Math.round((1 - 2 * TILT) * 50 * 100) / 100).toBe(1);
  });

  it("reaches the goal in 50 of the first 100 fair games and in 43 of the first 100 unfair ones", () => {
    expect(wonUpTo("fair", 0)).toBe(50);
    expect(wonUpTo("unfair", 0)).toBe(43);
    for (let b = 0; b <= MOST_PLAYED; b += 1) {
      const games = (b + 1) * GAMES;
      expect(Math.abs(wonUpTo("fair", b) / games - 0.5), `fair batch ${b}`).toBeLessThan(0.05);
      expect(Math.abs(wonUpTo("unfair", b) / games - 0.4), `unfair batch ${b}`).toBeLessThan(0.05);
    }
  });

  it("ends every game at a wall, within the length of its batch's longest game", () => {
    for (let b = 0; b <= MOST_PLAYED; b += 1) {
      expect(atWalls("fair", b)).toBe(true);
      expect(atWalls("unfair", b)).toBe(true);
      expect(longest("fair", b)).toBeGreaterThan(SHORT);
    }
    expect(FIRST_TOSSES).toEqual({ fair: 88, unfair: 90 });
  });

  it("keeps the reader's games and coin from step to step and stops at the limit", () => {
    let values = DEFAULTS;
    for (let i = 0; i < MOST_PLAYED + 3; i += 1) values = playMore(values, "unfair");
    expect(values.unfair).toBe(MOST_PLAYED);
    expect(canPlay(values, "unfair")).toBe(false);
    expect(canPlay(values, "fair")).toBe(true);
    values = setCoin(values, 0.7);
    expect(values.p).toBe(0.6);
    expect(onStep(values)).toEqual(values);
    expect(topLine("result", build(values), GAME)).toBe(`Games: 1,000. Reached 20: ${wonUpTo("unfair", MOST_PLAYED)}`);
    expect(topLine("slide", build(setCoin(values, 0.45)), GAME)).toBe("Wins: 45 in 100. Goal: 12 in 100");
  });

  it("draws every step with any number of games played and any coin, at any moment", () => {
    const ctx = new Proxy({ globalAlpha: 1, measureText: () => ({ width: 10 }) } as Record<string, unknown>, {
      get: (target, key: string) => (key in target ? target[key] : () => {}),
      set: (target, key: string, value) => { target[key] = value; return true; },
    }) as unknown as CanvasRenderingContext2D;
    const pen = { ctx, width: 400, height: 300, line: () => {}, dot: () => {}, ring: () => {} } as unknown as Pen;
    for (const values of [DEFAULTS, { fair: 3, unfair: MOST_PLAYED, p: 0.4 }, { fair: MOST_PLAYED, unfair: 1, p: 0.6 }]) {
      const data = build(values);
      for (const step of STEPS) {
        for (const t of [0, 0.2, 0.5, 0.9, 3]) expect(() => draw(pen, data, step.fade, step.set, t, true), step.id).not.toThrow();
      }
    }
  });
});
