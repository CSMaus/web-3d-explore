import { sRing } from "@/scenes/kit";
import { unitsOf } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { mapIn } from "@/scenes/stage/parts";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import type { Plane, PlaneSpec } from "@/scenes/stage/planeAxes";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Base, Sheet } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem } from "@/scenes/stage/types";

/**
 * a point that a reader drags with a mouse or a finger. a finger does not land on a point of four pixels, so the point holds the pointer that comes down
 * within `GRAB_PX` pixels of it, a ring of that size shows the reach, and the point keeps the distance the pointer had from it when it was taken, so it
 * does not jump under the finger. the page asks `dragOf` for each pointer event; the point is set by an act, as every value that follows the reader is
 */

/** the reach of a point in screen pixels: the width of a fingertip */
export const GRAB_PX = 28;

/** the reach of a point in stage units on a stage, from the canvas the checks use */
export const grabRadius = (narrow: boolean): number => unitsOf(narrow, GRAB_PX);

/** the index of the point nearest the pointer, among those within `radius` of it, or -1 when there is none */
export function nearest(points: readonly Point[], pointer: Point, radius: number): number {
  let best = -1;
  let least = Infinity;
  points.forEach((p, i) => {
    const d = Math.hypot(p[0] - pointer[0], p[1] - pointer[1]);
    if (d <= radius && d < least) [best, least] = [i, d];
  });
  return best;
}

/** whether a pointer comes down within reach of a point */
export const reaches = (point: Point, pointer: Point, radius: number): boolean => nearest([point], pointer, radius) === 0;

export type Drag = {
  /** whether a point is held */
  readonly held: boolean;
  /** a pointer comes down: it takes the point when it is within `radius` of it; says whether it did */
  press: (point: Point, pointer: Point) => boolean;
  /** a pointer moves: where the held point goes (the pointer's place and the distance it had from the point), or none when nothing is held */
  move: (pointer: Point) => Point | null;
  release: () => void;
};

/** the holding of one point by a pointer, within `radius` stage units of reach; `anywhere` takes the point wherever the pointer comes down, which then stands under it */
export function dragOf(radius: number, anywhere = false): Drag {
  let offset: Point | null = null;
  return {
    get held() {
      return offset !== null;
    },
    press(point, pointer) {
      if (!anywhere && !reaches(point, pointer, radius)) return false;
      offset = anywhere ? [0, 0] : [point[0] - pointer[0], point[1] - pointer[1]];
      return true;
    },
    move: (pointer) => (offset ? [pointer[0] + offset[0], pointer[1] + offset[1]] : null),
    release() {
      offset = null;
    },
  };
}

type RingProps = "x" | "y";

// the corners of the polygon that stands for the circle of the ring
const CORNERS = 24;
const circleOf = (x: number, y: number, r: number): Point[] => Array.from({ length: CORNERS + 1 }, (_, i): Point => [x + r * Math.cos((2 * Math.PI * i) / CORNERS), y + r * Math.sin((2 * Math.PI * i) / CORNERS)]);

/** the ring of the reach of a point: a faint circle of `GRAB_PX` pixels round it, which says where a finger may land */
const RING: CustomItem<RingProps> = {
  kind: "custom",
  props: ["x", "y"],
  draw: ({ pen, st }: Ctx, p: Record<RingProps, number>) => sRing(pen, st, p.x, p.y, GRAB_PX / st.unit, ROLE_TONES.muted(), 1),
  // the ring declares its circle, a line a tie may cross; a label that stands beside the point keeps clear of it
  marks: ({ st }: Ctx, p: Record<RingProps, number>): Mark[] => [{ pts: circleOf(p.x, p.y, GRAB_PX / st.unit), r: half(st, 1), through: true }],
};

export type Mover = {
  dot: string;
  ring: string;
  /** the reach of the dot in stage units */
  radius: number;
  /** the place of the dot on this stage for a pair of numbers */
  at: (numbers: Point) => Point;
  /** the pair of numbers for a stage point, held inside the plane */
  numbers: (at: Point) => Point;
};

/**
 * a dot on a plane that the reader moves: the first number of its pair is the value of the act `acts.x`, the second the value of `acts.y` (each
 * held to the range of the plane), so it stands where the acts say on both stages. the ring shows its reach. `from` is the pair it starts at
 */
export function moverOn(s: Sheet, plane: Plane, spec: PlaneSpec, from: Point, acts: { x: string; y: string }, o: Base = {}): Mover {
  const [x, y] = plane.toStage(from);
  const held = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const ring = s.own("grab", RING, { x, y }, { ...o, solo: true });
  const dot = s.dot(x, y, { ...o, tone: o.tone ?? "one", solo: true, trail: 0, size: 5 });
  s.act(acts.x, (v) => ({ [dot]: { x: mapIn(plane.box, spec, held(v, spec.xMin, spec.xMax), 0)[0] }, [ring]: { x: mapIn(plane.box, spec, held(v, spec.xMin, spec.xMax), 0)[0] } }));
  s.act(acts.y, (v) => ({ [dot]: { y: mapIn(plane.box, spec, 0, held(v, spec.yMin, spec.yMax))[1] }, [ring]: { y: mapIn(plane.box, spec, 0, held(v, spec.yMin, spec.yMax))[1] } }));
  return { dot, ring, radius: grabRadius(s.narrow), at: plane.toStage, numbers: (at) => plane.toNumbers(at, true) };
}
