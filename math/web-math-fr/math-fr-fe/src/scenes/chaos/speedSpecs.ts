import type { Point } from "@/scenes/stage/geometry";
import { mapIn } from "@/scenes/stage/parts";
import type { AxesSpec } from "@/scenes/stage/parts";
import type { Box } from "@/scenes/stage/sheet";
import { BALL_STOP, BRAKE_STOP, HILL_LENGTH } from "@/systems/derivative";

/**
 * what the steps of the page on the derivative share: the ranges of its graphs and a chart, which is a box of the stage together with the
 * range it stands for. the sizes of text, the colours and the places of labels are the shared builder's
 */

// the highest values the graphs hold: a little above the highest value they show
const WAY_TOP = 45;
const SPEED_TOP = 22;
const BALL_TOP = 22;
const HILL_TOP = 22;
const BACK_TOP = 30;

/** the way of the braking car */
export const WAY: AxesSpec = { xMax: BRAKE_STOP, yMin: 0, yMax: WAY_TOP, xTicks: [1, 2, 3, 4], yTicks: [10, 20, 30, 40] };
/** the derivative of the way: the speed of the braking car, drawn as the derivative on the step function */
export const RATE: AxesSpec = { xMax: BRAKE_STOP, yMin: 0, yMax: SPEED_TOP, xTicks: [1, 2, 3, 4], yTicks: [10, 20] };
/** the speed of the braking car on the steps second and back */
export const SPEED: AxesSpec = { xMax: BRAKE_STOP, yMin: 0, yMax: SPEED_TOP, xTicks: [1, 2, 3, 4], yTicks: [5, 10, 15, 20] };
/** the speed again on the step back, with room over its highest bar for the numbers that stand over the bars */
export const BACK: AxesSpec = { xMax: BRAKE_STOP, yMin: 0, yMax: BACK_TOP, xTicks: [1, 2, 3, 4], yTicks: [5, 10, 15, 20, 25] };
/** the same graphs with no numbers under the axis, for the upper graph of two that share their time axis */
export const WAY_BAND: AxesSpec = { ...WAY, xNumbers: false };
/** the height of the ball and its derivative, which is minus where the ball falls */
export const BALL: AxesSpec = { xMax: BALL_STOP, yMin: 0, yMax: BALL_TOP, xTicks: [1, 2, 3, 4], yTicks: [10, 20] };
export const BALL_RATE: AxesSpec = { xMax: BALL_STOP, yMin: -BALL_TOP, yMax: BALL_TOP, xTicks: [1, 2, 3, 4], yTicks: [-20, -10, 0, 10, 20] };
export const BALL_BAND: AxesSpec = { ...BALL, xNumbers: false };
/** the profile of the road */
export const ROAD: AxesSpec = { xMax: HILL_LENGTH, yMin: 0, yMax: HILL_TOP, xTicks: [100, 200], yTicks: [10, 20] };
/** the small graph of the way that stays beside the graph of the speed, with no numbers */
export const MINI: AxesSpec = { xMax: BRAKE_STOP, yMin: 0, yMax: WAY_TOP, xTicks: [], yTicks: [], xNumbers: false };

/** a box of the stage with the range it stands for: where a moment and a value stand in it */
export type Chart = { box: Box; spec: AxesSpec; at: (t: number, v: number) => Point };

export const chartOf = (box: Box, spec: AxesSpec): Chart => ({ box, spec, at: (t, v) => mapIn(box, spec, t, v) });

/** the middle of a box */
export const middleOf = (box: Box): Point => [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];

/** the width of a glyph of text in heights of its text, for the boxes that a tie or a label is kept clear of before the text is measured */
export const GLYPH = 0.6;
