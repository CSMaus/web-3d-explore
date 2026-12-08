import type { CustomItem, Drawer, LayerItem } from "@/scenes/stage/types";

const zeros = (def: CustomItem | LayerItem) => ({ ...Object.fromEntries(def.props.map((name) => [name, 0])), ...def.defaults });

/** an item of a kind the engine does not know: the scene gives its drawing */
export const custom: Drawer<CustomItem> = {
  start: zeros,
  draw: (ctx, def, p) => def.draw(ctx, p),
  marks: (ctx, def, p) => def.marks?.(ctx, p) ?? [],
  anchor: (_def, p) => [p.x ?? 0, p.y ?? 0],
};

/** a layer is drawn under the canvas by the page, so nothing is drawn here */
export const layer: Drawer<LayerItem> = {
  start: zeros,
  draw: () => {},
  marks: (ctx, def, p) => def.marks?.(ctx, p) ?? [],
  anchor: () => [0, 0],
};
