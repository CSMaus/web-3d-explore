import { describe, expect, it } from "vitest";
import { MOST_PRESSES, RS, apartAt, chainOf, cycleOf, scene } from "@/scenes/chaos/logistic";
import { actValues, readOf, settle } from "@/scenes/stage/engine";
import { logistic } from "@/systems/maps";

/** every number the texts of the logistic page state, recomputed from the rule and from the settled scene */
const STEP = Object.fromEntries(scene.steps.map((s, i) => [s.id, i]));
const START = 0.2;
const R = 2.8;
const rule = logistic(R);

const settled = (id: string, values: Record<string, number> = {}) => readOf(scene, settle(scene, { step: STEP[id], values: { ...actValues(scene), ...values }, t: 0 }));

describe("The numbers of the logistic page", () => {
  it("rabbits: 0.2 of 1000 places is 200 rabbits", () => {
    expect(START * 1000).toBeCloseTo(200, 9);
    expect(settled("rabbits").value("field", "fill")).toBeCloseTo(START, 9);
    expect(settled("rabbits").value("shareBar", "height")).toBeCloseTo(START * (50 - 20), 9);
  });

  it("rule: 2.8 times 0.2 times 0.8 is 0.448, that is 448 rabbits", () => {
    expect(rule(START)).toBeCloseTo(0.448, 9);
    expect(rule(START) * 1000).toBeCloseTo(448, 6);
    expect(settled("rule").value("noP", "value")).toBeCloseTo(0.448, 9);
    expect(settled("rule").value("noY", "value")).toBeCloseTo(1 - START, 9);
  });

  it("repeat: 0.448, 0.692, 0.596, 0.674, and the numbers close in on 0.643", () => {
    const chain = Array.from(chainOf());
    expect(chain.slice(1, 5).map((v) => v.toFixed(3))).toEqual(["0.448", "0.692", "0.596", "0.674"]);
    expect((1 - 1 / R).toFixed(3)).toBe("0.643");
    expect(Math.abs(chain[MOST_PRESSES] - (1 - 1 / R))).toBeLessThan(Math.abs(chain[4] - (1 - 1 / R)));
    expect(settled("repeat", { year: 3 }).value("field", "fill")).toBeCloseTo(chain[3], 9);
    expect(settled("repeat").value("noLevelA", "value").toFixed(3)).toBe("0.643");
  });

  it("two: r = 3.2 alternates between 0.513 and 0.799", () => {
    expect(cycleOf(RS[1]).map((v) => v.toFixed(3))).toEqual(["0.513", "0.799"]);
    expect(settled("two").value("lv0", "value").toFixed(3)).toBe("0.513");
    expect(settled("two").value("lv1", "value").toFixed(3)).toBe("0.799");
  });

  it("four: r = 3.5 takes 4 values in turn", () => {
    expect(cycleOf(RS[2])).toHaveLength(4);
  });

  it("chaos: r = 3.7 never repeats", () => {
    expect(cycleOf(RS[3])).toHaveLength(0);
  });

  it("twin: a start 0.000001 away is apart in about 30 years", () => {
    expect(apartAt()).toBeGreaterThanOrEqual(25);
    expect(apartAt()).toBeLessThanOrEqual(35);
    expect(Math.round(apartAt() / 10) * 10).toBe(30);
  });
});
