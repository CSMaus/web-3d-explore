import { bar } from "@/scenes/stage/kinds/bar";
import { custom, layer } from "@/scenes/stage/kinds/custom";
import { dot } from "@/scenes/stage/kinds/dot";
import { formula } from "@/scenes/stage/kinds/formula";
import { frame } from "@/scenes/stage/kinds/frame";
import { label } from "@/scenes/stage/kinds/label";
import { number } from "@/scenes/stage/kinds/number";
import { path } from "@/scenes/stage/kinds/path";
import { scale } from "@/scenes/stage/kinds/scale";
import { segment } from "@/scenes/stage/kinds/segment";
import { tie } from "@/scenes/stage/kinds/tie";
import type { Drawer, Item, Kind } from "@/scenes/stage/types";

/** a group has no look of its own: it only carries the opacity of its members */
const group: Drawer<Item> = { start: () => ({}), draw: () => {}, marks: () => [], anchor: () => [0, 0] };

// each drawer is typed for its own kind of item; they are looked up by that kind only
const DRAWERS: Record<Kind, unknown> = { dot, segment, path, bar, frame, label, number, scale, group, custom, layer, formula, tie };

/** the drawer of an item, found by its kind */
export const drawerOf = (item: Item): Drawer<Item> => DRAWERS[item.kind] as Drawer<Item>;
