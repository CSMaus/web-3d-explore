import { ACT_RANGE } from "@/scenes/fractals/mandelbulbActs";
import { POINT_R, pointOf, pointerAt, shapeOf, turnedBy } from "@/scenes/fractals/mandelbulbSpace";
import type { GlobeProps } from "@/scenes/fractals/mandelbulbSpace";
import { grabRadius } from "@/scenes/stage/drag";
import type { Point } from "@/scenes/stage/geometry";

/**
 * what a pointer does on the ball of the steps `angles` and `double`: a pointer that comes down within the reach of the point (the width of a fingertip, round the point, on the near
 * side of the ball) takes the point and drags it over the ball, setting its longitude and its latitude; a pointer that comes down anywhere else turns the ball. the page keeps the
 * state between the events of one touch and does not scroll while a finger moves on the picture (the canvas takes no touch for scrolling)
 */

export type Held = { mode: "point" | "ball"; last: Point };

/** the values of the acts of the ball of a step: `a` for the step `angles`, `d` for the step `double` */
export type BallActs = { lon: string; lat: string; yaw: string; pitch: string };
export const ACTS_OF: Record<"angles" | "double", BallActs> = {
  angles: { lon: "aLon", lat: "aLat", yaw: "aYaw", pitch: "aPitch" },
  double: { lon: "dLon", lat: "dLat", yaw: "dYaw", pitch: "dPitch" },
};

const box = (g: Record<GlobeProps, number>) => ({ x0: g.x0, y0: g.y0, x1: g.x1, y1: g.y1 });

/** whether a pointer at a place of the stage is within reach of the point of the ball, which must stand on the near side of it */
export function reaches(globe: Record<GlobeProps, number>, at: Point, narrow: boolean): boolean {
  const shape = shapeOf(globe);
  const p = pointOf(globe.lon, globe.lat, POINT_R);
  if (shape.depth(p) > 0) return false;
  const [x, y] = shape.at(p);
  return Math.hypot(x - at[0], y - at[1]) <= grabRadius(narrow);
}

/** a pointer comes down: it takes the point or the ball */
export const press = (globe: Record<GlobeProps, number>, at: Point, narrow: boolean): Held => ({ mode: reaches(globe, at, narrow) ? "point" : "ball", last: at });

/** a pointer moves: the values of the acts it sets, and the state to keep for the next move */
export function move(held: Held, globe: Record<GlobeProps, number>, at: Point, acts: BallActs): { held: Held; set: Record<string, number> } {
  if (held.mode === "point") {
    const found = pointerAt(box(globe), { yaw: globe.yaw, pitch: globe.pitch }, at);
    return { held: { ...held, last: at }, set: { [acts.lon]: clamp(found.lon, ACT_RANGE.aLon), [acts.lat]: clamp(found.lat, ACT_RANGE.aLat) } };
  }
  const radius = shapeOf(globe).radius;
  const view = turnedBy({ yaw: globe.yaw, pitch: globe.pitch }, at[0] - held.last[0], at[1] - held.last[1], radius);
  return { held: { ...held, last: at }, set: { [acts.yaw]: view.yaw, [acts.pitch]: clamp(view.pitch, ACT_RANGE.aPitch) } };
}

const clamp = (v: number, r: { min: number; max: number }): number => Math.max(r.min, Math.min(r.max, v));
