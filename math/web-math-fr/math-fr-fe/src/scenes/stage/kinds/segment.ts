import { lerp, sLine } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { half } from "@/scenes/stage/place";
import type { Drawer, Props, SegmentItem } from "@/scenes/stage/types";

/** the two ends of the drawn part of a segment */
export const drawnEnds = (p: Props): [Point, Point] => [[p.x0, p.y0], [lerp(p.x0, p.x1, p.draw), lerp(p.y0, p.y1, p.draw)]];

export const segment: Drawer<SegmentItem> = {
  start: () => ({ x0: 0, y0: 0, x1: 0, y1: 0, draw: 1 }),
  draw: ({ pen, st }, def, p) => sLine(pen, st, drawnEnds(p), def.colour, def.weight),
  marks: ({ st }, def, p) => [{ pts: drawnEnds(p), r: half(st, def.weight) }],
  anchor: (_def, p) => drawnEnds(p)[1],
};
