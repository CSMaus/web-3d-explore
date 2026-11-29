import { describe, expect, it } from "vitest";
import { DEFAULTS, MOST, applyAct, build, canShuffle, onStep, shuffleMore, topLine } from "@/scenes/probability/hats";

describe("The hats story", () => {
  it("averages one match over many shuffles, for 10, 3 and 1000 guests", () => {
    const data = build(DEFAULTS);
    const last = data.ten.length - 1;
    for (const run of [data.ten, data.few, data.many]) expect(run[last].toFixed(2)).toBe("1.00");
  });

  it("opens the shuffles with 1, 0 and 2 matches, and counts one more shuffle on each press, up to a limit", () => {
    expect(build(DEFAULTS).counts.slice(0, 3)).toEqual([1, 0, 2]);
    const once = shuffleMore(DEFAULTS);
    expect(once.shuffles).toBe(1);
    const data = build(once);
    expect(topLine("shuffle", data, { guests: 10 })).toBe(`Shuffles: 4. Matches: ${data.counts[3]}`);
    let v = DEFAULTS;
    for (let i = 0; i < MOST + 5; i += 1) v = shuffleMore(v);
    expect(v.shuffles).toBe(MOST);
    expect(canShuffle(v)).toBe(false);
  });

  it("follows the slider for the number of guests, and starts again from 1000 on a new step", () => {
    const values = { ...DEFAULTS, guests: 50 };
    const set = applyAct({ guests: 1000 }, values, "guests");
    expect(set.guests).toBe(50);
    expect(topLine("any", build(values), set)).toBe("50 × 1/50 = 1");
    expect(onStep(values).guests).toBe(1000);
  });
});
