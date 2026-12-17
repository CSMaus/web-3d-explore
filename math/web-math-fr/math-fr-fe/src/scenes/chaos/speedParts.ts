import { ONE, SKY, TWO } from "@/lib/draw";
import { axesOf, curveOf } from "@/scenes/stage/parts";
import type { AxesSpec } from "@/scenes/stage/parts";
import { BALL_AFTER, BRAKE_STOP, SPEEDUP_GAIN, brakeSpeed, brakeWay, hillHeight } from "@/systems/derivative";

/** what the steps of this page share: the ranges of its graphs, their axes and curves; the parts every chapter uses (titles, calc lines, tables, panels) are the stage's */
export { TABLE, calcLines, mapper, onCurve, propsOf, quantities, tableData, titles, valueRow, wideChart } from "@/scenes/stage/parts";
export type { Quantity } from "@/scenes/stage/parts";

// the largest numbers a graph holds
export const WAY_TOP = 45;
export const SPEED_TOP = 22;
export const FAST_TOP = 100;
export const HILL_TOP = 22;
export const HILL_SPAN = 200;
export const ROAD_SPAN = 120;
export const ROAD_TOP = 12;
export const BALL_TOP = 7;
export const BALL_HIT = 2;
export const BACK_TOP = 90;
export const ACC_LOW = -6;
export const ACC_HIGH = 4;

export const WAY_A: AxesSpec = { xMax: 3.5, yMin: 0, yMax: FAST_TOP, xTicks: [1, 2, 3], yTicks: [20, 40, 60, 80, 100] };
export const WAY_B: AxesSpec = { xMax: BRAKE_STOP, yMin: 0, yMax: WAY_TOP, xTicks: [1, 2, 3, 4], yTicks: [10, 20, 30, 40] };
export const SPD_B: AxesSpec = { xMax: BRAKE_STOP, yMin: 0, yMax: SPEED_TOP, xTicks: [1, 2, 3, 4], yTicks: [5, 10, 15, 20] };
export const ACC_B: AxesSpec = { xMax: BRAKE_STOP, yMin: ACC_LOW, yMax: ACC_HIGH, xTicks: [], yTicks: [-5, 3], xNumbers: false };
export const BACK_B: AxesSpec = { xMax: BRAKE_STOP, yMin: 0, yMax: BACK_TOP, xTicks: [1, 2, 3, 4], yTicks: [40, 80] };
export const HILL_B: AxesSpec = { xMax: HILL_SPAN, yMin: 0, yMax: HILL_TOP, xTicks: [100, 200], yTicks: [5, 20] };
export const ROAD_B: AxesSpec = { xMax: ROAD_SPAN, yMin: 0, yMax: ROAD_TOP, xTicks: [100], yTicks: [10] };
export const BALL_B: AxesSpec = { xMax: BRAKE_STOP, yMin: 0, yMax: BALL_TOP, xTicks: [BALL_HIT], yTicks: [] };
export const MINI_B: AxesSpec = { xMax: BRAKE_STOP, yMin: 0, yMax: WAY_TOP, xTicks: [], yTicks: [], xNumbers: false };

export const AXES = {
  wayA: axesOf(WAY_A),
  wayB: axesOf(WAY_B),
  spdB: axesOf(SPD_B),
  accB: axesOf(ACC_B),
  backB: axesOf(BACK_B),
  hillB: axesOf(HILL_B),
  roadB: axesOf(ROAD_B),
  ballB: axesOf(BALL_B),
  mini: axesOf(MINI_B),
};

/** the way of the speeding-up car: the gain of speed each second, a half of it times the time twice */
export const speedupWay = (t: number): number => (SPEEDUP_GAIN / 2) * t * t;
/** the height of the ball: it comes down to the floor at the hit and goes up again, at the speed of the hit */
export const ballHeight = (t: number): number => BALL_AFTER * Math.abs(t - BALL_HIT);

export const CURVES = {
  way: curveOf(WAY_B, [brakeWay], () => ONE, 2),
  spd: curveOf(SPD_B, [brakeSpeed], () => TWO, 2),
  hill: curveOf(HILL_B, [hillHeight], () => ONE, 2),
  ball: curveOf(BALL_B, [ballHeight], () => ONE, 2),
  backWay: curveOf(BACK_B, [brakeWay], () => ONE, 2),
  threeWay: curveOf(WAY_B, [brakeWay, speedupWay], () => ONE, 2),
  threeSpd: curveOf(SPD_B, [brakeSpeed, (t: number) => SPEEDUP_GAIN * t], () => TWO, 2),
  threeAcc: curveOf(ACC_B, [() => -5, () => SPEEDUP_GAIN], () => SKY, 2),
  miniWay: curveOf(MINI_B, [brakeWay], () => ONE, 1),
};
