/**
 * the acts of the first half of the page on the three-dimensional set (steps 1 to 10), one table for the page to build its controls and its dragging from. the two steps that
 * have an action (`angles`, `double`) have four acts each, all in whole degrees: the longitude and the latitude of the point the reader drags over the ball, and the two angles
 * the ball is turned by (round the vertical axis, and up or down). they are set by the page: a pointer that comes down within reach of the point takes it and sets the
 * longitude and the latitude (`pointerAt` in `mandelbulbSpace.ts` gives them from a place on the stage); a pointer that comes down anywhere else turns the ball (`turnedBy`).
 * the page does not scroll while a finger moves on the picture. the second half of the chapter adds its own table in its own file
 */
export type ActRange = { min: number; max: number; step: number; start: number };

const ANGLES = {
  lon: { min: -180, max: 180, step: 1, start: 40 },
  lat: { min: -90, max: 90, step: 1, start: 25 },
  // the ball starts turned so that the point it starts with (longitude 40, latitude 25) is on the near side, where a finger can take it
  yaw: { min: -180, max: 180, step: 1, start: 60 },
  pitch: { min: -80, max: 80, step: 1, start: 20 },
} as const satisfies Record<string, ActRange>;

export const ACT_RANGE = {
  /** the longitude of the point on the ball of the step `angles`, the latitude of it, and the turn of the ball round the vertical axis and up */
  aLon: ANGLES.lon,
  aLat: ANGLES.lat,
  aYaw: ANGLES.yaw,
  aPitch: ANGLES.pitch,
  /** the same four for the step `double`: the point and the turn of the ball */
  dLon: ANGLES.lon,
  dLat: ANGLES.lat,
  dYaw: ANGLES.yaw,
  dPitch: ANGLES.pitch,
} as const satisfies Record<string, ActRange>;

export type FirstAct = keyof typeof ACT_RANGE;

/** the starting value of each act */
export const ACT_START: Record<FirstAct, number> = {
  aLon: ACT_RANGE.aLon.start,
  aLat: ACT_RANGE.aLat.start,
  aYaw: ACT_RANGE.aYaw.start,
  aPitch: ACT_RANGE.aPitch.start,
  dLon: ACT_RANGE.dLon.start,
  dLat: ACT_RANGE.dLat.start,
  dYaw: ACT_RANGE.dYaw.start,
  dPitch: ACT_RANGE.dPitch.start,
};
