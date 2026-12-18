/**
 * the acts of the page on Julia sets of the first half (steps 1 to 10), one for each action of a step, named like the step. a slider, a button or a dragged point of the page
 * sets the value of the act between `min` and `max` in steps of `step`; `start` is the value the step enters with. the page reads the table to build its controls. the
 * second half of the chapter (`juliaB.ts`) has its own table and gives the starting values of its acts as `SECOND_START`
 *
 * a dragged point is two acts, its number across and its number up (`...Re`, `...Im`); the page takes the pointer with `dragOf` and sets both. what the page holds in
 * `limit` it keeps the point inside: a start of the mirror is held within 1,1 of the centre, so its first step stays on the plane
 */
export type ActRange = { min: number; max: number; step: number; start: number; limit?: number };

export const ACT_RANGE = {
  /** step `small`: the slider "Сдвинуть c от нуля": how far c has gone from 0 towards -0,1 + 0,1i, from 0 to 1 */
  shift: { min: 0, max: 1, step: 0.01, start: 0 },
  /** step `zoom`: the button "Увеличить": how many times the frame has been halved, from 0 to 6 */
  zoom: { min: 0, max: 6, step: 1, start: 0 },
  /** step `mirror`: the start z that is dragged, its number across and up; the second start is -z */
  mirrorRe: { min: -1.1, max: 1.1, step: 0.001, start: 0.6, limit: 1.1 },
  mirrorIm: { min: -1.1, max: 1.1, step: 0.001, start: 0.8, limit: 1.1 },
  /** step `inside`: the start that is dragged inside the figure of the rabbit */
  insideRe: { min: -1.8, max: 1.8, step: 0.001, start: -0.25 },
  insideIm: { min: -1.8, max: 1.8, step: 0.001, start: 0.25 },
  /** step `edge`: the pair of starts that is dragged along the edge: the angle of the ray from the centre it stands on, in degrees, from 0 to 359 */
  edgeAt: { min: 0, max: 359, step: 1, start: 20 },
  /** step `two`: the start that is dragged inside the figure of c = -1 */
  twoRe: { min: -1.8, max: 1.8, step: 0.001, start: -0.8 },
  twoIm: { min: -1.8, max: 1.8, step: 0.001, start: 0.15 },
} as const satisfies Record<string, ActRange>;

export type FirstAct = keyof typeof ACT_RANGE;

/** the starting value of each act */
export const ACT_START: Record<FirstAct, number> = {
  shift: ACT_RANGE.shift.start,
  zoom: ACT_RANGE.zoom.start,
  mirrorRe: ACT_RANGE.mirrorRe.start,
  mirrorIm: ACT_RANGE.mirrorIm.start,
  insideRe: ACT_RANGE.insideRe.start,
  insideIm: ACT_RANGE.insideIm.start,
  edgeAt: ACT_RANGE.edgeAt.start,
  twoRe: ACT_RANGE.twoRe.start,
  twoIm: ACT_RANGE.twoIm.start,
};
