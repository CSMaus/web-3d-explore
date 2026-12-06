import type { Pen } from "@/components/Plot";
import { stageOf, withAlpha } from "@/scenes/kit";
import { HIDDEN, readOf, valuesOf } from "@/scenes/stage/engine";
import { drawerOf } from "@/scenes/stage/kinds";
import { drawLabels } from "@/scenes/stage/labels";
import type { Label } from "@/scenes/stage/labels";
import { SIDES, TEXT_SIZE, placeOf, plateBox, spaceOf, spotsAround } from "@/scenes/stage/place";
import type { Mark, Spot } from "@/scenes/stage/place";
import type { Ctx, Items, Scene, State } from "@/scenes/stage/types";

/** what a frame puts on the stage apart from the labels: each shown item with what a label keeps clear of */
export type Shown = { item: string; alpha: number; marks: Mark[] };

/**
 * where the labels of a frame stand. a label beside an item takes the first spot around the item's anchor that
 * keeps a clear space from every shown item and from the labels placed before it; a label with no item stands
 * at its own x and y. the same call gives the drawing its labels and the checks their boxes. `kept` holds, per
 * label, which spot around its item it stood at; that spot is kept while it stays clear and on the stage
 */
export function layoutOf<Is extends Items>(ctx: Ctx, scene: Scene<Is>, state: State, kept: Map<string, number> = new Map()): { shown: Shown[]; labels: Label[] } {
  const read = readOf(scene, state);
  const gap = spaceOf(ctx.st).gap;
  const shown: Shown[] = [];
  for (const [name, def] of Object.entries(scene.items)) {
    const alpha = read.alpha(name);
    if (alpha < HIDDEN || def.kind === "label") continue;
    shown.push({ item: name, alpha, marks: drawerOf(def).marks(ctx, def, valuesOf(state, name)) });
  }
  const hard: Mark[] = shown.filter((s) => s.alpha >= HIDDEN).flatMap((s) => s.marks);
  // a label at its own place is kept clear of by every label that stands beside an item, whatever the order of the items
  for (const [name, def] of Object.entries(scene.items)) {
    if (def.kind !== "label" || def.of || read.alpha(name) < HIDDEN) continue;
    const p = valuesOf(state, name);
    hard.push({ box: plateBox(ctx.pen, ctx.st, state.texts[name] ?? "", { x: p.x, y: p.y, align: def.align }) });
  }
  const labels: Label[] = [];
  for (const [name, def] of Object.entries(scene.items)) {
    const alpha = read.alpha(name);
    if (def.kind !== "label") continue;
    if (alpha < HIDDEN) {
      kept.delete(name);
      continue;
    }
    const p = valuesOf(state, name);
    const s = state.texts[name] ?? "";
    let spot: Spot = { x: p.x, y: p.y, align: def.align };
    if (def.of) {
      const target = scene.items[def.of];
      const at = drawerOf(target).anchor(target, valuesOf(state, def.of));
      const placed = placeOf(ctx.pen, ctx.st, s, spotsAround(ctx.pen, ctx.st, s, at, gap, def.sides ?? SIDES, TEXT_SIZE), hard, [], TEXT_SIZE, kept.get(name));
      kept.set(name, placed.at);
      spot = placed.spot;
      hard.push({ box: placed.box });
    }
    labels.push({ s, spot, alpha, colour: def.colour, marks: [], first: def.first });
  }
  return { shown, labels };
}

/** one frame of a scene in a state: the items in the order the scene lists them, then the labels */
export function drawScene<Is extends Items>(pen: Pen, scene: Scene<Is>, state: State, kept?: Map<string, number>): void {
  const ctx: Ctx = { pen, st: stageOf(pen) };
  const read = readOf(scene, state);
  for (const [name, def] of Object.entries(scene.items)) {
    const alpha = read.alpha(name);
    if (alpha < HIDDEN) continue;
    withAlpha(pen, alpha, () => drawerOf(def).draw(ctx, def, valuesOf(state, name)));
  }
  drawLabels(pen, ctx.st, layoutOf(ctx, scene, state, kept).labels);
}
