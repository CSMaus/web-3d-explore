import { sText } from "@/scenes/kit";
import { TEXT_SIZE, plateBox } from "@/scenes/stage/place";
import type { Drawer, NumberItem } from "@/scenes/stage/types";

export const number: Drawer<NumberItem> = {
  start: () => ({ x: 0, y: 0, value: 0 }),
  draw: ({ pen, st }, def, p) => sText(pen, st, def.format(p.value), p.x, p.y, def.colour, def.align, TEXT_SIZE),
  marks: ({ pen, st }, def, p) => [{ box: plateBox(pen, st, def.format(p.value), { x: p.x, y: p.y, align: def.align }) }],
  anchor: (_def, p) => [p.x, p.y],
};
