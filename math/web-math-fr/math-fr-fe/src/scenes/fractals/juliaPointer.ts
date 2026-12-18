import { ACT_RANGE } from "@/scenes/fractals/juliaActs";
import { ACT_RANGE_B, MARK_SPEC, laidAt } from "@/scenes/fractals/juliaBActs";
import { JULIA_SPEC } from "@/scenes/fractals/juliaKit";
import { dragOf, grabRadius, nearest } from "@/scenes/stage/drag";
import { heroesOf } from "@/scenes/stage/engine";
import type { Point } from "@/scenes/stage/geometry";
import type { PlaneSpec } from "@/scenes/stage/planeAxes";
import type { Items, Scene } from "@/scenes/stage/types";
import type { C } from "@/systems/escape";

/**
 * the drags of the page on Julia sets, for the page to wire to the picture: a point of a step is taken by a pointer that comes down within the reach of a finger of it
 * (`dragOf` of the stage), it keeps the distance the pointer had from it, and each move sets the two acts of the point to the numbers under it, held to the range of the act
 * (and to the limit of the step, where it has one). the pair of starts of the step at the edge is taken the same way, and each move sets the angle it stands at. the dot
 * that is taken is the one the scene draws, read from the last frame; the plane it stands on is read from its drawn axes, so one reading serves both stages. the canvas of
 * the page keeps the page from scrolling under a finger
 */

type Values = Record<string, number>;
/** what the page gives the drag of a step: the step, the values of the acts, and the way to set them */
export type At = { step: { id: string }; values: Values; change: (next: Values) => void };
/** the picture the page draws: the stage point under a pointer, and the values an item has in the last frame */
export type Picture = { pointOf: (x: number, y: number) => { x: number; y: number; narrow: boolean }; layerValues: (item: string) => Record<string, number> };

/** a point of a plane that is dragged: its step, the plane it stands on, its two acts, the position of its axes and of its dot among the main items of the step, and a limit */
export type Row = { step: string; plane: "starts" | "values"; across: string; up: string; axes: number; dot: number; limit?: number };

const PLANES: Record<Row["plane"], PlaneSpec> = { starts: JULIA_SPEC, values: MARK_SPEC };
const RANGES: Record<string, { min: number; max: number }> = { ...ACT_RANGE, ...ACT_RANGE_B };

export const ROWS: Row[] = [
  { step: "mirror", plane: "starts", across: "mirrorRe", up: "mirrorIm", axes: 0, dot: 1, limit: ACT_RANGE.mirrorRe.limit },
  { step: "inside", plane: "starts", across: "insideRe", up: "insideIm", axes: 0, dot: 1 },
  { step: "two", plane: "starts", across: "twoRe", up: "twoIm", axes: 0, dot: 1 },
  { step: "mark", plane: "values", across: "markRe", up: "markIm", axes: 0, dot: 1 },
];

/** the step where the pair of starts is dragged along the edge: the axes, then the start that stays and the one that escapes, among its main items */
export const EDGE = { step: "edge", act: "edgeAt", axes: 0, dots: [1, 2] } as const;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const limited = (act: string, v: number): number => clamp(v, RANGES[act].min, RANGES[act].max);

/** the angle in whole degrees, from 0 to 359, of a point round a centre, counterclockwise from the axis across */
export function degreesAround(centre: Point, at: Point): number {
  const turned = (Math.atan2(at[1] - centre[1], at[0] - centre[0]) * 180) / Math.PI;
  return Math.round(((turned % 360) + 360) % 360) % 360;
}

type Taken = { step: string; drag: ReturnType<typeof dragOf>; row: Row | null };

export function pointerOf<Is extends Items>(scene: Scene<Is>, picture: Picture) {
  let taken: Taken | null = null;
  const stepOf = (id: string): number => scene.steps.findIndex((s) => s.id === id);
  const dotAt = (name: string): Point => {
    const own = picture.layerValues(name);
    return [own.x, own.y];
  };
  /** the box a plane has been drawn at, read from its axes */
  const boxOf = (axes: string) => picture.layerValues(axes);

  const press = (id: string, pointer: Point, narrow: boolean): Taken | null => {
    const radius = grabRadius(narrow);
    const heroes = heroesOf(scene.steps[stepOf(id)]);
    const edge = id === EDGE.step;
    const row = ROWS.find((r) => r.step === id) ?? null;
    if (!row && !edge) return null;
    // the dots that can be taken: the one of the point, or the two of the pair at the edge
    const dots = (row ? [dotAt(heroes[row.dot])] : EDGE.dots.map((k) => dotAt(heroes[k]))) as Point[];
    const k = nearest(dots, pointer, radius);
    if (k < 0) return null;
    const drag = dragOf(radius);
    drag.press(dots[k], pointer);
    return { step: id, drag, row };
  };

  return {
    onDrag(sx: number, sy: number, at: At): void {
      const id = at.step.id;
      if (!ROWS.some((r) => r.step === id) && id !== EDGE.step) return;
      const place = picture.pointOf(sx, sy);
      const pointer: Point = [place.x, place.y];
      // a drag that was begun on another step is let go
      if (taken && taken.step !== id) taken = null;
      taken ??= press(id, pointer, place.narrow);
      const target = taken?.drag.move(pointer);
      if (!taken || !target) return;
      const heroes = heroesOf(scene.steps[stepOf(id)]);
      if (taken.row === null) {
        // the pair stands where the ray from the centre of the plane through the pointer meets the edge: the pointer sets the angle
        const box = boxOf(heroes[EDGE.axes]);
        const centre: Point = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
        at.change({ ...at.values, [EDGE.act]: limited(EDGE.act, degreesAround(centre, target)) });
        return;
      }
      const { row } = taken;
      const [spec, box] = [PLANES[row.plane], boxOf(heroes[row.axes])];
      const numbers: C = [spec.xMin + ((target[0] - box.x0) / (box.x1 - box.x0)) * (spec.xMax - spec.xMin), spec.yMin + ((target[1] - box.y0) / (box.y1 - box.y0)) * (spec.yMax - spec.yMin)];
      // the point is held to the plane and to the limit of its step before it is written, so the acts hold the point the picture shows
      const reach = row.limit ?? Infinity;
      const held: C = [clamp(numbers[0], Math.max(spec.xMin, -reach), Math.min(spec.xMax, reach)), clamp(numbers[1], Math.max(spec.yMin, -reach), Math.min(spec.yMax, reach))];
      const next = { ...at.values, [row.across]: limited(row.across, held[0]), [row.up]: limited(row.up, held[1]) };
      // a point that lays marks lays one where it stands
      at.change(row.step === "mark" ? laidAt(next, [next[row.across], next[row.up]]) : next);
    },
    onRelease(): void {
      taken = null;
    },
  };
}
