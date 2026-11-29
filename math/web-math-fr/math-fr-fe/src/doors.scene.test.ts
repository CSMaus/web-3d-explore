import { describe, expect, it } from "vitest";
import { BLIND_ROUNDS, CASES, DEFAULTS, ROUND, build, canPlay, playMore } from "@/scenes/probability/doors";

describe("The doors story", () => {
  it("has three equally likely cases: the host never opens the pick or the prize, and swapping wins two", () => {
    expect(CASES.length).toBe(3);
    for (const c of CASES) {
      expect(c.open).not.toBe(c.prize);
      expect(c.open).not.toBe(0);
      expect(c.left).not.toBe(c.open);
      expect(c.left).not.toBe(0);
      expect(c.win).toBe(c.left === c.prize);
    }
    expect(CASES.filter((c) => c.win).length).toBe(2);
  });

  it("wins about two rounds in three by swapping and one in three by staying over the first hundred", () => {
    const data = build(DEFAULTS);
    expect(data.swapWins[ROUND] / ROUND).toBeGreaterThan(0.6);
    expect(data.swapWins[ROUND] / ROUND).toBeLessThan(0.73);
    expect(data.stayWins[ROUND] / ROUND).toBeGreaterThan(0.27);
    expect(data.stayWins[ROUND] / ROUND).toBeLessThan(0.4);
  });

  it("plays a hundred more rounds of the chosen way on each press, up to a limit", () => {
    const once = playMore(DEFAULTS);
    expect(once.swap).toBe(ROUND);
    expect(once.stay).toBe(0);
    const staying = playMore({ ...once, mode: "stay" });
    expect(staying.stay).toBe(ROUND);
    expect(staying.swap).toBe(ROUND);
    let v = DEFAULTS;
    while (canPlay(v)) v = playMore(v);
    expect(playMore(v)).toEqual(v);
  });

  it("lets the host of the last picture open the prize door at random", () => {
    const { order } = build(DEFAULTS);
    expect(order.length).toBe(99);
    expect(order.slice(0, 98)).toContain(63);
  });

  it("leaves out the random host's rounds that show the prize, and over the rest swapping and staying win about equally", () => {
    const { blindSwap, blindStay } = build(DEFAULTS);
    const kept = blindSwap.length - 1;
    expect(blindStay.length - 1).toBe(kept);
    expect(kept).toBeGreaterThan(BLIND_ROUNDS * 0.55);
    expect(kept).toBeLessThan(BLIND_ROUNDS * 0.78);
    const swap = blindSwap[kept];
    const stay = blindStay[kept];
    expect(swap + stay).toBe(kept);
    expect(Math.abs(swap - stay) / kept).toBeLessThan(0.03);
  });
});
