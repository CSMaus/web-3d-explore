import { TEXT_SIZES, unitPx, unitsOf } from "@/scenes/stage/frames";
import type { Edge } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { mapIn } from "@/scenes/stage/parts";
import type { AxesSpec } from "@/scenes/stage/parts";
import { spaceAt } from "@/scenes/stage/place";
import type { Base, Box, Sheet } from "@/scenes/stage/sheet";

/**
 * the plane of two numbers with axes, the mark of the unit on each axis and the names of the axes: the part of the shared builder that every chapter
 * which puts a point on a plane names. the range holds the origin; the unit mark is a tick with the number of the unit
 */
export type PlaneSpec = { xMin: number; xMax: number; yMin: number; yMax: number; unit?: number };

// the axes of a plane spec are made once for each spec, so the steps that name the same plane share one item of axes
const AXES = new WeakMap<PlaneSpec, AxesSpec>();

/** the graph spec of a plane: its range, with a tick at the unit on each axis */
export function axesOfPlane(spec: PlaneSpec): AxesSpec {
  const known = AXES.get(spec);
  if (known) return known;
  if (!(spec.xMin < 0 && spec.xMax > 0 && spec.yMin < 0 && spec.yMax > 0)) throw new Error("a plane holds the origin: its range runs from below zero to above it on both axes");
  const unit = spec.unit ?? 1;
  const made: AxesSpec = { xMin: spec.xMin, xMax: spec.xMax, yMin: spec.yMin, yMax: spec.yMax, xTicks: [unit], yTicks: [unit] };
  AXES.set(spec, made);
  return made;
}

/** the largest box of this width over height that stands in a box, centred in it: a plane drawn in it has one length for a unit on both axes */
export function fitRatio(box: Box, ratio: number): Box {
  const [w, h] = [box.x1 - box.x0, box.y1 - box.y0];
  const [fw, fh] = w / h > ratio ? [h * ratio, h] : [w, w / ratio];
  const [cx, cy] = [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
  return { x0: cx - fw / 2, y0: cy - fh / 2, x1: cx + fw / 2, y1: cy + fh / 2 };
}

/** the stage point of a pair of numbers in a plane box */
export const toStage = (box: Box, spec: PlaneSpec, at: Point): Point => mapIn(box, spec, at[0], at[1]);

/** the pair of numbers at a stage point of a plane box; with `keep` the point is first held inside the box, so a pointer that leaves the plane gives its nearest edge */
export function toNumbers(box: Box, spec: PlaneSpec, at: Point, keep = true): Point {
  const [x, y] = keep ? [Math.max(box.x0, Math.min(box.x1, at[0])), Math.max(box.y0, Math.min(box.y1, at[1]))] : at;
  return [spec.xMin + ((x - box.x0) / (box.x1 - box.x0)) * (spec.xMax - spec.xMin), spec.yMin + ((y - box.y0) / (box.y1 - box.y0)) * (spec.yMax - spec.yMin)];
}

export type Plane = { box: Box; axes: string; toStage: (at: Point) => Point; toNumbers: (at: Point, keep?: boolean) => Point };

// the side room a plane keeps for the line round it, in pixels
const SIDE_ROOM_PX = 6;

/**
 * the room round a plane box that the names of its axes take, in pixels of the canvas: a clear space and a line of label above it and under it, and a little at the sides.
 * a plane fitted into a frame with this edge has its names outside the plane and takes the most width and height the frame leaves
 */
export function planeEdge(narrow: boolean): Edge {
  const { gap, pad } = spaceAt(unitPx(narrow));
  const room = (gap + pad) * unitPx(narrow) + TEXT_SIZES.label;
  return { l: SIDE_ROOM_PX, r: SIDE_ROOM_PX, t: room, b: room };
}

/**
 * a plane with its axes, the unit mark and the names of the axes. `right` and `up` are the ids of the words that name the axes (the name of the horizontal one
 * stands under the right end of the plane, the name of the vertical one over the plane, left of the top end of its axis, both outside the box of the plane, in the room
 * `planeEdge` keeps); `square` (on by default) fits the plane into the box with one length of unit
 * on both axes. it gives back the box the plane takes and the way between stage points and pairs of numbers
 */
export function planeOn(s: Sheet, box: Box, spec: PlaneSpec, o: Base & { right?: string; up?: string; square?: boolean } = {}): Plane {
  const ratio = (spec.xMax - spec.xMin) / (spec.yMax - spec.yMin);
  const own = o.square === false ? box : fitRatio(box, ratio);
  const axes = s.graph(own, axesOfPlane(spec), o);
  const [across] = mapIn(own, spec, 0, 0);
  const label = unitsOf(s.narrow, TEXT_SIZES.label);
  const { gap, pad } = spaceAt(unitPx(s.narrow));
  const titled = { hide: o.hide, ...(o.side === undefined ? {} : { side: o.side }) };
  // the names stand outside the plane box, in the room `planeEdge` keeps for them, so they lie neither on a heavy layer drawn in the box nor in the field of the points that
  // are put on it: the name of the horizontal axis under the right end of the plane, the name of the vertical one over the plane, left of the top end of its axis
  const [rise, drop] = [own.y1 + gap + pad + label / 2, own.y0 - gap - pad - label / 2];
  if (o.right) s.label(o.right, own.x1, drop, { align: "right", ...titled });
  if (o.up) s.label(o.up, across - gap - pad, rise, { align: "right", ...titled });
  return { box: own, axes, toStage: (at) => toStage(own, spec, at), toNumbers: (at, keep) => toNumbers(own, spec, at, keep) };
}
