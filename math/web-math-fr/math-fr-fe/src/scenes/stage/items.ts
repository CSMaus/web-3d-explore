import type { BarItem, DotItem, FrameItem, LabelItem, NumberItem, PathItem, ScaleItem, SegmentItem } from "@/scenes/stage/types";
import type { Point } from "@/scenes/stage/geometry";
import type { Side } from "@/scenes/stage/place";

/**
 * items whose colour is read from the page's colours each time it is drawn, so a scene made once follows the
 * theme when it changes. each builder takes a function that gives the colour, such as `() => INK`
 */
type Colour = () => string;

/** a copy of an item definition whose colour is read, not stored */
export function live<I extends { colour: string }>(def: Omit<I, "colour">, colour: Colour): I {
  return Object.defineProperty({ ...def }, "colour", { get: colour, enumerable: true }) as I;
}

export const dotOf = (colour: Colour): DotItem => live<DotItem>({ kind: "dot" }, colour);
export const segmentOf = (colour: Colour, weight = 1): SegmentItem => live<SegmentItem>({ kind: "segment", weight }, colour);
export const pathOf = (colour: Colour, pts: Point[], weight = 1): PathItem => live<PathItem>({ kind: "path", pts, weight }, colour);
export const barOf = (colour: Colour): BarItem => live<BarItem>({ kind: "bar" }, colour);
export const frameOf = (colour: Colour, weight = 1): FrameItem => live<FrameItem>({ kind: "frame", weight }, colour);
export const scaleOf = (colour: Colour, divisions: number): ScaleItem => live<ScaleItem>({ kind: "scale", divisions }, colour);
export const labelOf = (colour: Colour, align: CanvasTextAlign, beside?: { of: string; sides?: Side[]; first?: boolean }): LabelItem =>
  live<LabelItem>({ kind: "label", align, ...beside }, colour);
export const numberOf = (colour: Colour, align: CanvasTextAlign, format: (value: number) => string): NumberItem =>
  live<NumberItem>({ kind: "number", align, format }, colour);
