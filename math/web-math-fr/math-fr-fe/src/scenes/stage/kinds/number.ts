import { sText } from "@/scenes/kit";
import { plateBox } from "@/scenes/stage/place";
import { sizeOf } from "@/scenes/stage/type";
import type { Drawer, NumberItem } from "@/scenes/stage/types";

export const number: Drawer<NumberItem> = {
  start: () => ({ x: 0, y: 0, value: 0 }),
  draw: ({ pen, st }, def, p) => sText(pen, st, def.format(p.value), p.x, p.y, def.colour, def.align, sizeOf(st, "number")),
  marks: ({ pen, st }, def, p) => [{ box: plateBox(pen, st, def.format(p.value), { x: p.x, y: p.y, align: def.align }, sizeOf(st, "number")) }],
  anchor: (_def, p) => [p.x, p.y],
};
