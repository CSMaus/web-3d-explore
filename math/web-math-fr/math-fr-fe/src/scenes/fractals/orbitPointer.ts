import { ACT_RANGE, DRAGS, HOLD, LINE_DRAG, SUM_PLANE, UNIT_PLANE } from "@/scenes/fractals/orbitActs";
import { ACT_RANGE_B, CLOSE_PLANE, DRAGS_B, HOLD_B } from "@/scenes/fractals/orbitBActs";
import { dragOf, grabRadius, nearest } from "@/scenes/stage/drag";
import type { Drag } from "@/scenes/stage/drag";
import { actValues, heroesOf, settle, valuesOf } from "@/scenes/stage/engine";
import type { Point } from "@/scenes/stage/geometry";
import type { PlaneSpec } from "@/scenes/stage/planeAxes";
import type { Items, Scene } from "@/scenes/stage/types";
import type { C } from "@/systems/complex";

/**
 * the drags of the page on iteration on the plane, for the page to wire to the picture: a point of a step is taken by a pointer that comes down within the reach of a finger
 * of it (`dragOf` of the stage, the reach of `moverOn`), it keeps the distance the pointer had from it, and each move sets the two acts of the point to the numbers under it
 * after the step's holding (a start inside the circle, on it, outside it, a point within a disc). the dot that is taken is the one the scene draws, read from the last
 * frame; the plane it stands on is read from its drawn axes, so one reading serves both stages. the page's canvas keeps the page from scrolling under a finger
 */

type Values = Record<string, number>;
/** what the page gives the drag of a step: the step, the values of the acts, and the way to set them */
export type At = { step: { id: string }; values: Values; change: (next: Values) => void };
/** the picture the page draws: the stage point under a pointer, and the values an item has in the last frame */
export type Picture = { pointOf: (x: number, y: number) => { x: number; y: number; narrow: boolean }; layerValues: (item: string) => Record<string, number> };

const PLANES: Record<"sum" | "unit" | "close", PlaneSpec> = { sum: SUM_PLANE, unit: UNIT_PLANE, close: CLOSE_PLANE };
const HOLDS: Record<string, (z: C) => C> = { ...HOLD, ...HOLD_B };
const RANGES: Record<string, { min: number; max: number }> = { ...ACT_RANGE, ...ACT_RANGE_B };

type Row = { step: string; plane: "sum" | "unit" | "close"; across: string; up: string; hold: string };
/** the dragged points of both halves, in the order the scene lists them on their step: the dot of the first of a step is the second item of its hero, the next the third */
export const ROWS: Row[] = [...DRAGS, ...DRAGS_B];

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const limited = (act: string, v: number): number => clamp(v, RANGES[act].min, RANGES[act].max);

type Taken = { step: string; drag: Drag; row: Row | null };

export function pointerOf<Is extends Items>(scene: Scene<Is>, picture: Picture) {
  let taken: Taken | null = null;
  // the stage points the number line of step `line` holds its two ends at, for each width: read from the settled scene once
  const ends = new Map<boolean, [number, number]>();

  const stepOf = (id: string) => scene.steps.findIndex((s) => s.id === id);
  const dotAt = (name: string): Point => {
    const own = picture.layerValues(name);
    return [own.x, own.y];
  };

  /** the stage x of the start of the line at its two ends, `ACT_RANGE.line.min` and `.max` */
  const lineEnds = (narrow: boolean): [number, number] => {
    const known = ends.get(narrow);
    if (known) return known;
    const [index, dot] = [stepOf(LINE_DRAG.step), heroesOf(scene.steps[stepOf(LINE_DRAG.step)])[0]];
    const at = (v: number): number => valuesOf(settle(scene, { step: index, values: { ...actValues(scene), [LINE_DRAG.act]: v }, t: 6, narrow }), dot).x;
    const made: [number, number] = [at(ACT_RANGE.line.min), at(ACT_RANGE.line.max)];
    ends.set(narrow, made);
    return made;
  };

  const press = (id: string, pointer: Point, narrow: boolean, rows: Row[]): Taken | null => {
    const radius = grabRadius(narrow);
    const heroes = heroesOf(scene.steps[stepOf(id)]);
    // a point of the plane is the dot after the axes in the hero of its step, in the order of its rows; the start on the line is the first item
    const dots = id === LINE_DRAG.step ? [dotAt(heroes[0])] : rows.map((_, i) => dotAt(heroes[i + 1]));
    const k = nearest(dots, pointer, radius);
    if (k < 0) return null;
    const drag = dragOf(radius);
    drag.press(dots[k], pointer);
    return { step: id, drag, row: id === LINE_DRAG.step ? null : rows[k] };
  };

  return {
    onDrag(sx: number, sy: number, at: At): void {
      const id = at.step.id;
      const rows = ROWS.filter((r) => r.step === id);
      if (!rows.length && id !== LINE_DRAG.step) return;
      const place = picture.pointOf(sx, sy);
      const pointer: Point = [place.x, place.y];
      // a drag that was begun on another step is let go
      if (taken && taken.step !== id) taken = null;
      taken ??= press(id, pointer, place.narrow, rows);
      const target = taken?.drag.move(pointer);
      if (!taken || !target) return;
      if (taken.row === null) {
        const [a, b] = lineEnds(place.narrow);
        const { min, max } = ACT_RANGE.line;
        at.change({ ...at.values, [LINE_DRAG.act]: limited(LINE_DRAG.act, min + ((target[0] - a) / (b - a)) * (max - min)) });
        return;
      }
      const { row } = taken;
      const [spec, axes] = [PLANES[row.plane], heroesOf(scene.steps[stepOf(id)])[0]];
      const box = picture.layerValues(axes);
      const numbers: C = [spec.xMin + ((target[0] - box.x0) / (box.x1 - box.x0)) * (spec.xMax - spec.xMin), spec.yMin + ((target[1] - box.y0) / (box.y1 - box.y0)) * (spec.yMax - spec.yMin)];
      // the point is held as the step holds it before it is written, so the acts hold the point the picture shows
      const held = HOLDS[row.hold]([clamp(numbers[0], spec.xMin, spec.xMax), clamp(numbers[1], spec.yMin, spec.yMax)]);
      at.change({ ...at.values, [row.across]: limited(row.across, held[0]), [row.up]: limited(row.up, held[1]) });
    },
    onRelease(): void {
      taken = null;
    },
  };
}
