import { describe, expect, it } from "vitest";
import { scene } from "@/scenes/chaos/field";
import { actValues, readOf, settle } from "@/scenes/stage/engine";
import { integrate } from "@/systems/flow";
import type { Field } from "@/systems/flow";

/** every number the texts of the field page state, recomputed from the rule and from the settled scene */
const STEP = Object.fromEntries(scene.steps.map((s, i) => [s.id, i]));
const K = 0.8;
const START = 10;
const decay: Field = ([x]) => [-K * x];
const euler = (h: number) => Array.from(integrate(decay, [START], h, Math.round(1 / h) + 1, "euler").xs);

const settled = (id: string, values: Record<string, number> = {}) => readOf(scene, settle(scene, { step: STEP[id], values: { ...actValues(scene), ...values }, t: 0 }));

describe("The numbers of the field page", () => {
  it("dose: 0.8 of 10 units is 8 units an hour", () => {
    expect(K * START).toBeCloseTo(8, 9);
    expect(settled("dose").value("speedNo", "value")).toBeCloseTo(8, 9);
    expect(settled("dose").value("levelNo", "value")).toBeCloseTo(10, 9);
  });

  it("naive: 8 units an hour for an hour leaves 2", () => {
    expect(START - K * START * 1).toBeCloseTo(2, 9);
  });

  it("wrong: after a quarter of an hour 8 are left and the speed is 6.4", () => {
    const quarter = euler(0.25);
    expect(quarter[1]).toBeCloseTo(8, 9);
    expect(K * quarter[1]).toBeCloseTo(6.4, 9);
    expect(settled("wrong").value("levelNo", "value")).toBeCloseTo(8, 9);
    expect(settled("wrong").value("speedNo", "value")).toBeCloseTo(6.4, 9);
  });

  it("quarters: 10, 8, 6.4, 5.12 and 4.10 after the hour", () => {
    const quarter = euler(0.25);
    expect(quarter.slice(0, 4)).toEqual([10, 8, 6.4, 5.12].map((v) => expect.closeTo(v, 9)));
    expect(quarter[4].toFixed(2)).toBe("4.10");
    expect(settled("quarters").value("qn4", "value")).toBeCloseTo(quarter[4], 9);
    expect(settled("quarters", { quarter: 1 }).value("levelNo", "value")).toBeCloseTo(8, 9);
  });

  it("finer: steps of 5 minutes end at 4.37, and the true answer is 4.49", () => {
    expect(euler(1 / 12)[12].toFixed(2)).toBe("4.37");
    expect(settled("finer").value("walkNo", "value").toFixed(2)).toBe("4.37");
    expect(settled("finer", { finer: 1 }).value("walkNo", "value")).toBeGreaterThan(4.37);
    expect(settled("finer", { finer: 1 }).value("walkNo", "value")).toBeLessThan(START * Math.exp(-K));
    expect((START * Math.exp(-K)).toFixed(2)).toBe("4.49");
    expect(settled("finer").value("trueNo", "value").toFixed(2)).toBe("4.49");
  });

  it("piece: the speed is 8 at 10 units and 4 at 5 units", () => {
    expect(settled("piece").value("rate10No", "value")).toBeCloseTo(8, 9);
    expect(settled("piece").value("rate5No", "value")).toBeCloseTo(4, 9);
  });

  it("half: the amount halves every 52 minutes", () => {
    expect(Math.round((Math.log(2) / K) * 60)).toBe(52);
    expect([0, 1, 2, 3].map((i) => START / 2 ** i)).toEqual([10, 5, 2.5, 1.25]);
    expect([1, 2, 3].map((i) => settled("half").value(`hn${i}` as "hn1", "value"))).toEqual([5, 2.5, 1.25]);
    expect(settled("half").value("an10", "value")).toBe(10);
    expect(Math.round(settled("half").value("bn1", "value"))).toBe(52);
  });

  it("next: the answer line gives 4.49 and not 2", () => {
    expect(settled("next").value("trueNo", "value").toFixed(2)).toBe("4.49");
    expect(settled("next").value("guessNo", "value")).toBeCloseTo(2, 9);
  });
});
