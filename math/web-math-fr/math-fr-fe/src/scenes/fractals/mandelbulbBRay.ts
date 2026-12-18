import { facing, marchOf, toward } from "@/systems/bulbBody";
import { BULB_POWER } from "@/systems/bulbRecipe";
import type { V3 } from "@/systems/bulbRecipe";

/**
 * the ray of the steps `eye`, `march` and `light`: the side view of the eye, the screen of cells and the solid, in the vertical plane through the axis of the solid. the eye stands
 * at the first axis, the screen is a column of cells 9 tall, and one ray goes from the eye through one of its cells to the solid. the march along it is the march of the code of
 * the experiment (`marchOf`: the step is the estimate of the distance), taken at the power of the page, so every circle of the picture is the real estimate at its point
 */

/** where the eye stands and where the column of the screen stands, in the unit of the solid (its first axis across, the vertical axis up) */
export const EYE: V3 = [-4, 0, 0];
export const SCREEN_AT = -2.4;
/** the cells of the screen: this many, each this tall, centred on the height of the eye */
export const CELLS = 9;
export const CELL_HIGH = 0.3;
/** the cell the ray goes through, counted from the bottom, and the centre of that cell */
export const RAY_CELL = 5;
export const cellCentre = (k: number): number => (k - (CELLS - 1) / 2) * CELL_HIGH;
export const SCREEN_POINT: V3 = [SCREEN_AT, 0, cellCentre(RAY_CELL)];

export const RAY = marchOf(SCREEN_POINT, toward(EYE, SCREEN_POINT), BULB_POWER);
/** the steps the ray takes before it meets the solid */
export const MARCH_STEPS = RAY.radii.length;
/** where the ray meets the solid */
export const HIT: V3 = RAY.points[RAY.points.length - 1];

/** the way the surface faces at the meeting, as a pair in the plane of the picture (across, up), and a direction to the light turned from it by this much, in degrees */
const flat = ([x, , z]: V3): [number, number] => {
  const long = Math.hypot(x, z) || 1;
  return [x / long, z / long];
};
export const SURFACE_WAY: [number, number] = flat(facing(HIT, BULB_POWER));
export const LIGHT_TURN = 50;
export const lightWay = (turn: number): [number, number] => {
  const a = (turn * Math.PI) / 180;
  return [SURFACE_WAY[0] * Math.cos(a) - SURFACE_WAY[1] * Math.sin(a), SURFACE_WAY[0] * Math.sin(a) + SURFACE_WAY[1] * Math.cos(a)];
};
