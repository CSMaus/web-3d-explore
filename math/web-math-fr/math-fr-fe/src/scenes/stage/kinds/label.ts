import type { Drawer, LabelItem } from "@/scenes/stage/types";

/** a label is placed and gated with the other labels of the frame by the engine, so this kind draws nothing itself */
export const label: Drawer<LabelItem> = {
  start: () => ({ x: 0, y: 0 }),
  draw: () => {},
  marks: () => [],
  anchor: (_def, p) => [p.x, p.y],
};
