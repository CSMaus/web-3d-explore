import { ACTION, ACT_RANGE, C_RANGE, pickBud } from "@/scenes/fractals/mandelbrotActs";
import { ACT_RANGE_B, AXIS_RANGE, heldInPlane } from "@/scenes/fractals/mandelbrotBActs";
import { AXIS_FROM, AXIS_LENGTH } from "@/scenes/fractals/mandelbrotBKit";
import { GRAB_PX, dragOf, grabRadius, nearest } from "@/scenes/stage/drag";
import { heroesOf } from "@/scenes/stage/engine";
import type { Point } from "@/scenes/stage/geometry";
import type { Items, Scene } from "@/scenes/stage/types";
import type { C } from "@/systems/complex";

/**
 * the drags and the press of the page on the Mandelbrot set, for the page to wire to the picture: a point of a step is taken by a pointer that comes down within the reach of a finger
 * of it (`dragOf` of the stage), it keeps the distance the pointer had from it, and each move sets the acts of the point to the numbers under it, held to the part it belongs to (the heart
 * of step `heart`, the circle of step `disc`, the plane of step `julia`) and to the range of the act. the point of step `doubling` is led along the axis: it takes only the number across.
 * a press on the picture of step `buds` takes the nearest bud within the reach of a finger, which is larger than the bud itself. the dot that is taken is the one the scene draws, read
 * from the last frame; the plane it stands on is read from its drawn axes, so one reading serves both stages. the canvas of the page keeps the page from scrolling under a finger
 */

type Values = Record<string, number>;
/** what the page gives the drag of a step: the step, the values of the acts, and the way to set them */
export type At = { step: { id: string }; values: Values; change: (next: Values) => void };
/** the picture the page draws: the stage point under a pointer, and the values an item has in the last frame */
export type Picture = { pointOf: (x: number, y: number) => { x: number; y: number; narrow: boolean }; layerValues: (item: string) => Record<string, number> };

/** a point dragged over a plane: its step, its two acts, the places of its axes and of its dot among the main items of the step, and how it is held to its part */
export type Row = { step: string; across: string; up: string; axes: number; dot: number; hold: (c: C) => C };

export const ROWS: Row[] = [
  { step: ACTION.heart.step, across: "heartRe", up: "heartIm", axes: 0, dot: 3, hold: ACTION.heart.hold },
  { step: ACTION.disc.step, across: "discRe", up: "discIm", axes: 0, dot: 3, hold: ACTION.disc.hold },
  { step: "julia", across: "juliaRe", up: "juliaIm", axes: 0, dot: 1, hold: heldInPlane },
];

/** the step where the point is led along the axis: the axes of the set, then the dot, among its main items */
export const SLIDE = { step: "doubling", act: "doubling", axes: 0, dot: 1 } as const;
/** the step where a press chooses a bud: the axes of the plane are the first of its main items */
export const CHOOSE = { step: ACTION.buds.step, act: "bud", axes: 0 } as const;

const RANGES: Record<string, { min: number; max: number }> = { ...ACT_RANGE, ...ACT_RANGE_B };
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const limited = (act: string, v: number): number => clamp(v, RANGES[act].min, RANGES[act].max);

type Taken = { step: string; drag: ReturnType<typeof dragOf>; row: Row | null };

export function pointerOf<Is extends Items>(scene: Scene<Is>, picture: Picture) {
  let taken: Taken | null = null;
  const stepOf = (id: string): number => scene.steps.findIndex((s) => s.id === id);
  const dotAt = (name: string): Point => {
    const own = picture.layerValues(name);
    return [own.x, own.y];
  };
  /** the box a plane has been drawn at, read from its axes; none before the first frame */
  const boxOf = (axes: string): { x0: number; y0: number; x1: number; y1: number } | null => {
    const b = picture.layerValues(axes);
    return Number.isFinite(b.x0) && Number.isFinite(b.x1) && b.x1 > b.x0 ? { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 } : null;
  };

  const press = (id: string, pointer: Point, narrow: boolean): Taken | null => {
    const radius = grabRadius(narrow);
    const heroes = heroesOf(scene.steps[stepOf(id)]);
    const row = ROWS.find((r) => r.step === id) ?? null;
    if (!row && id !== SLIDE.step) return null;
    const dot = dotAt(heroes[row ? row.dot : SLIDE.dot]);
    if (nearest([dot], pointer, radius) < 0) return null;
    const drag = dragOf(radius);
    drag.press(dot, pointer);
    return { step: id, drag, row };
  };

  /** the bud under a press: the numbers under the pointer on the drawn plane, and the reach of a finger in pixels to the unit of the plane */
  const budUnder = (id: string, pointer: Point, narrow: boolean): number => {
    const box = boxOf(heroesOf(scene.steps[stepOf(id)])[CHOOSE.axes]);
    if (!box) return -1;
    const perUnit = (box.x1 - box.x0) / (C_RANGE.xMax - C_RANGE.xMin);
    const point: C = [C_RANGE.xMin + ((pointer[0] - box.x0) / (box.x1 - box.x0)) * (C_RANGE.xMax - C_RANGE.xMin), C_RANGE.yMin + ((pointer[1] - box.y0) / (box.y1 - box.y0)) * (C_RANGE.yMax - C_RANGE.yMin)];
    return pickBud(point, (perUnit * GRAB_PX) / grabRadius(narrow));
  };

  return {
    onDrag(sx: number, sy: number, at: At): void {
      const id = at.step.id;
      const place = picture.pointOf(sx, sy);
      const pointer: Point = [place.x, place.y];
      if (id === CHOOSE.step) {
        const k = budUnder(id, pointer, place.narrow);
        if (k >= 0 && k !== Math.round(at.values[CHOOSE.act])) at.change({ ...at.values, [CHOOSE.act]: k });
        return;
      }
      if (!ROWS.some((r) => r.step === id) && id !== SLIDE.step) return;
      // a drag that was begun on another step is let go
      if (taken && taken.step !== id) taken = null;
      taken ??= press(id, pointer, place.narrow);
      const target = taken?.drag.move(pointer);
      if (!taken || !target) return;
      const heroes = heroesOf(scene.steps[stepOf(id)]);
      const box = boxOf(heroes[taken.row ? taken.row.axes : SLIDE.axes]);
      if (!box) return;
      const across = (target[0] - box.x0) / (box.x1 - box.x0);
      if (taken.row === null) {
        // the point goes along the axis only: the number across, held to the stretch the set lies on
        at.change({ ...at.values, [SLIDE.act]: clamp(AXIS_FROM + across * AXIS_LENGTH, AXIS_RANGE.min, AXIS_RANGE.max) });
        return;
      }
      const { row } = taken;
      const numbers: C = [C_RANGE.xMin + across * (C_RANGE.xMax - C_RANGE.xMin), C_RANGE.yMin + ((target[1] - box.y0) / (box.y1 - box.y0)) * (C_RANGE.yMax - C_RANGE.yMin)];
      // the point is held to its part and to the plane before it is written, so the acts hold the point the picture shows
      const held = row.hold(numbers);
      at.change({ ...at.values, [row.across]: limited(row.across, held[0]), [row.up]: limited(row.up, held[1]) });
    },
    onRelease(): void {
      taken = null;
    },
  };
}
