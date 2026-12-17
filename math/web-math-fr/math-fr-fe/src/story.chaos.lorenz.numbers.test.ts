import { describe, expect, it } from "vitest";
import { DIGITS_RANGE, scene } from "@/scenes/chaos/lorenz";
import { actValues, readOf, settle } from "@/scenes/stage/engine";
import { GAP, MEDIUM, PAPER_FROM, PAPER_SPAN, STRONG, WEAK, forecastOf, forecastShown, forecastTurns, lossTimes, partedAt, sharedAt, startDigits, stepsUp, tenfoldShown, tenfoldTurns, turnsOf, turnsPerTime, weatherPartedAt } from "@/systems/lorenzStory";

/** every number the texts of the lorenz page state, recomputed from the page's maths and from the settled scene */
const STEP = Object.fromEntries(scene.steps.map((s, i) => [s.id, i]));
const settled = (id: string, values: Record<string, number> = {}) => readOf(scene, settle(scene, { step: STEP[id], values: { ...actValues(scene), ...values }, t: 0 }));

describe("The numbers of the lorenz page", () => {
  it("coffee: the two weathers part after the second run starts and before the strip ends", () => {
    expect(weatherPartedAt()).toBeGreaterThan(PAPER_FROM);
    expect(weatherPartedAt()).toBeLessThan(PAPER_SPAN);
  });

  it("rounding: 0.506127 and 0.506 differ in the fourth decimal place", () => {
    expect(Math.round((0.506127 - 0.506) * 1e6)).toBe(127);
  });

  it("still: the weak flame is below the heating that makes the water roll", () => {
    expect(WEAK).toBeLessThan(1);
    expect(MEDIUM).toBeLessThan(STRONG);
  });

  it("twin: the two starts agree in 8 digits", () => {
    expect(GAP).toBe(1e-8);
    expect(startDigits()).toBe(8);
  });

  it("digits: the difference grows about 10 times with every 3 turns of the roll", () => {
    expect(tenfoldShown()).toBe(2.5);
    expect(tenfoldTurns()).toBe(3);
    const times = lossTimes(STRONG);
    expect(times).toHaveLength(8);
    const pace = (times[times.length - 1] - times[0]) / (times.length - 1);
    expect(pace).toBeGreaterThan(2.2);
    expect(pace).toBeLessThan(2.8);
    expect(times[times.length - 1]).toBeLessThan(forecastShown());
  });

  it("gone: no digit is shared after about 24 turns", () => {
    expect(stepsUp()).toBe(9);
    expect(forecastShown()).toBe(23);
    expect(forecastTurns()).toBe(24);
    expect(sharedAt(STRONG, forecastShown() + 1)).toBe(0);
    expect(sharedAt(STRONG, 0)).toBe(8);
    expect(Number.isFinite(partedAt(STRONG))).toBe(true);
  });

  it("price: 3 more digits buy about 8 more turns, about 3 turns for each digit", () => {
    expect(DIGITS_RANGE.max - DIGITS_RANGE.min).toBe(3);
    expect(forecastOf(DIGITS_RANGE.max) - forecastOf(DIGITS_RANGE.min)).toBeCloseTo(7.5, 1);
    expect(turnsPerTime()).toBeGreaterThan(0);
    expect(Math.round(turnsOf(DIGITS_RANGE.max) - turnsOf(DIGITS_RANGE.min))).toBe(8);
    expect(Math.round(turnsOf(DIGITS_RANGE.min + 1) - turnsOf(DIGITS_RANGE.min))).toBe(tenfoldTurns());
    expect(settled("price", { digits: DIGITS_RANGE.max }).value("scale", "sel")).toBe(DIGITS_RANGE.max);
    expect(settled("price", { digits: DIGITS_RANGE.min }).value("scale", "sel")).toBe(DIGITS_RANGE.min);
  });

  it("meaning: the scale shows 8 and 11 digits", () => {
    expect(forecastOf(8)).toBeCloseTo(22.5, 1);
    expect(forecastOf(11)).toBeCloseTo(30, 1);
    expect(settled("meaning").value("scale", "sel")).toBe(DIGITS_RANGE.max);
  });

  it("calm: with medium heating the starts stay together and no digit is lost", () => {
    expect(sharedAt(MEDIUM, 0)).toBe(8);
    expect(sharedAt(MEDIUM, 32)).toBeGreaterThanOrEqual(8);
    expect(lossTimes(MEDIUM)).toHaveLength(0);
  });
});
