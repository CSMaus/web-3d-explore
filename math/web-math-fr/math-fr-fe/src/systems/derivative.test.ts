import { describe, expect, it } from "vitest";
import {
  ACCEL_PIECES,
  BALL_AFTER,
  BALL_BEFORE,
  BRAKE_START,
  BRAKE_STOP,
  CALC,
  FAST_RATE,
  GAPS_METRES,
  GAPS_SECONDS,
  PIECES,
  STEADY_RATE,
  STEP_IDS,
  added,
  brakeSpeed,
  brakeWay,
  climbSlope,
  hillBack,
  hillForward,
  hillHeight,
  meanAfter,
  meanBefore,
  speedupSpeed,
  steadyWay,
  sumEnd,
  sumStart,
} from "./derivative";

/** a value rounded to the digits the table shows */
const round = (value: number, digits: number) => Number(value.toFixed(digits));

const MOMENTS = [0, 1, 2, 3, 4];

describe("The data of the chapter on the derivative", () => {
  it("steady and fast car: way at moments 1, 2, 3", () => {
    expect([1, 2, 3].map((t) => steadyWay(STEADY_RATE, t))).toEqual([20, 40, 60]);
    expect([1, 2, 3].map((t) => steadyWay(FAST_RATE, t))).toEqual([30, 60, 90]);
  });

  it("braking car: speed and way at moments 0 to 4", () => {
    expect(MOMENTS.map(brakeSpeed)).toEqual([20, 15, 10, 5, 0]);
    expect(MOMENTS.map(brakeWay)).toEqual([0, 17.5, 30, 37.5, 40]);
    expect(BRAKE_START).toBe(20);
    expect(BRAKE_STOP).toBe(4);
  });

  it("increments of the way of the braking car", () => {
    expect([1, 2, 3, 4].map((t) => brakeWay(t) - brakeWay(t - 1))).toEqual([17.5, 12.5, 7.5, 2.5]);
  });

  it("mean speed after moment 2 for gaps 1, 0.1, 0.01", () => {
    expect(GAPS_SECONDS.map((g) => round(meanAfter(brakeWay, 2, g), 3))).toEqual([7.5, 9.75, 9.975]);
  });

  it("mean speed before moment 2 for gaps 1, 0.1, 0.01", () => {
    expect(GAPS_SECONDS.map((g) => round(meanBefore(brakeWay, 2, g), 3))).toEqual([12.5, 10.25, 10.025]);
  });

  it("the way added after moment 2 in a tenth and a hundredth of a second", () => {
    expect(round(added(brakeWay, 2, 0.1), 5)).toBe(0.975);
    expect(round(added(brakeWay, 2, 0.01), 5)).toBe(0.09975);
  });

  it("mean speeds at moment 1 for gaps 1 and 0.1", () => {
    expect([1, 0.1].map((g) => round(meanAfter(brakeWay, 1, g), 3))).toEqual([12.5, 14.75]);
    expect([1, 0.1].map((g) => round(meanBefore(brakeWay, 1, g), 3))).toEqual([17.5, 15.25]);
  });

  it("speeding-up car: speed 0, 3, 6", () => {
    expect([0, 1, 2].map(speedupSpeed)).toEqual([0, 3, 6]);
  });

  it("even climb: slope 0.1", () => {
    expect(round(climbSlope(), 3)).toBe(0.1);
  });

  it("hill: height 5 and 20 at 100 and 200 metres", () => {
    expect([100, 200].map(hillHeight)).toEqual([5, 20]);
  });

  it("hill slope at 100 metres, forward and back", () => {
    expect(GAPS_METRES.map((g) => round(hillForward(100, g), 4))).toEqual([0.15, 0.105, 0.1005]);
    expect(GAPS_METRES.map((g) => round(hillBack(100, g), 4))).toEqual([0.05, 0.095, 0.0995]);
  });

  it("ball: minus 3 and 3", () => {
    expect([BALL_BEFORE, BALL_AFTER]).toEqual([-3, 3]);
  });

  it("sums with the speed at the start and at the end of each piece", () => {
    expect(PIECES.map(sumStart)).toEqual([50, 45, 42.5]);
    expect(PIECES.map(sumEnd)).toEqual([30, 35, 37.5]);
  });

  it("speed changes in the step accel: minus 5 on every piece", () => {
    expect(round(brakeSpeed(1) - brakeSpeed(0), 3)).toBe(-5);
    expect(round(brakeSpeed(0.5) - brakeSpeed(0), 3)).toBe(-2.5);
    for (const piece of ACCEL_PIECES) {
      expect(round((brakeSpeed(piece) - brakeSpeed(0)) / piece, 3)).toBe(-5);
    }
  });
});

/** a calc line parsed into numbers and operators, or null for the unknown result */
function parse(line: string) {
  const text = line.replace(/−/g, "-").replace(/(?<=\d) (?=\d{3}\b)/g, "");
  const match = /^(-?[\d.]+(?: [-+×÷] -?[\d.]+)+) = (-?[\d.]+|\?)$/.exec(text);
  if (!match) throw new Error(`cannot parse: ${line}`);
  const parts = match[1].split(" ");
  const operands = parts.filter((_, i) => i % 2 === 0).map(Number);
  const ops = parts.filter((_, i) => i % 2 === 1);
  const written = match[2];
  return { operands, ops, written };
}

function compute(operands: number[], ops: string[]): number {
  return operands.slice(1).reduce((acc, value, i) => {
    const op = ops[i];
    if (op === "+") return acc + value;
    if (op === "-") return acc - value;
    if (op === "×") return acc * value;
    return acc / value;
  }, operands[0]);
}

const digitsOf = (written: string) => (written.split(".")[1] ?? "").length;

describe("The calc lines of the steps", () => {
  it("name the 28 steps, each once", () => {
    expect(STEP_IDS.length).toBe(28);
    expect(new Set(STEP_IDS).size).toBe(28);
    expect(Object.keys(CALC).sort()).toEqual([...STEP_IDS].sort());
  });

  it("recompute to the written result, to the digits written", () => {
    let checked = 0;
    for (const id of STEP_IDS) {
      for (const line of CALC[id]) {
        const { operands, ops, written } = parse(line);
        if (line === "0 ÷ 0 = ?") continue;
        const value = compute(operands, ops);
        expect(round(value, digitsOf(written)), `${id}: ${line}`).toBe(Number(written));
        checked += 1;
      }
    }
    expect(checked).toBe(25);
  });

  it("show 0 divided by 0 as not computable", () => {
    const { operands, ops, written } = parse("0 ÷ 0 = ?");
    expect(written).toBe("?");
    expect(Number.isFinite(compute(operands, ops))).toBe(false);
    expect(CALC.zero).toEqual(["0 ÷ 0 = ?"]);
  });

  it("take their numbers from the rules", () => {
    expect(CALC.cover).toEqual([`${steadyWay(STEADY_RATE, 1)} ÷ 1 = 20`, `${steadyWay(STEADY_RATE, 2)} ÷ 2 = 20`]);
    expect(CALC.faster).toEqual([`${steadyWay(FAST_RATE, 1)} ÷ 1 = 30`]);
    expect(CALC.brake).toEqual([
      `${brakeWay(2)} − ${brakeWay(1)} = ${brakeWay(2) - brakeWay(1)}`,
      `${brakeWay(3)} − ${brakeWay(2)} = ${brakeWay(3) - brakeWay(2)}`,
    ]);
    expect(CALC.ask).toEqual([`${brakeWay(2)} ÷ 2 = ${brakeWay(2) / 2}`]);
    expect(CALC.delta).toEqual([
      `${brakeWay(3)} − ${brakeWay(2)} = ${brakeWay(3) - brakeWay(2)}`,
      "3 − 2 = 1",
      `${brakeWay(3) - brakeWay(2)} ÷ 1 = ${meanAfter(brakeWay, 2, 1)}`,
    ]);
    expect(CALC.shorter).toEqual([
      `${round(added(brakeWay, 2, 0.1), 5)} × 10 = ${round(meanAfter(brakeWay, 2, 0.1), 3)}`,
      `${round(added(brakeWay, 2, 0.01), 5)} × 100 = ${round(meanAfter(brakeWay, 2, 0.01), 3)}`,
    ]);
    expect(CALC.before).toEqual([`${brakeWay(2)} − ${brakeWay(1)} = ${meanBefore(brakeWay, 2, 1)}`]);
    expect(CALC.accel).toEqual([
      `${brakeSpeed(1)} − ${brakeSpeed(0)} = ${brakeSpeed(1) - brakeSpeed(0)}`.replace(/-/g, "−"),
      `${brakeSpeed(0.5)} − ${brakeSpeed(0)} = ${brakeSpeed(0.5) - brakeSpeed(0)}`.replace(/-/g, "−"),
      "−2.5 × 2 = −5",
    ]);
    expect(CALC.three).toEqual([
      `${speedupSpeed(1)} − ${speedupSpeed(0)} = 3`,
      `${speedupSpeed(2)} − ${speedupSpeed(1)} = 3`,
    ]);
    expect(CALC.slope).toEqual(["10 ÷ 100 = 0.1"]);
    expect(CALC.back).toEqual([`${BRAKE_START} × ${BRAKE_STOP} = 80`]);
    expect(CALC.sums).toEqual([
      `${brakeSpeed(0)} + ${brakeSpeed(1)} + ${brakeSpeed(2)} + ${brakeSpeed(3)} = ${sumStart(1)}`,
      `${brakeSpeed(1)} + ${brakeSpeed(2)} + ${brakeSpeed(3)} + ${brakeSpeed(4)} = ${sumEnd(1)}`,
    ]);
  });
});
