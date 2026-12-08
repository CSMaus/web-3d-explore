import type { Pen } from "@/components/Plot";
import { sLine, stageOf, withAlpha } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import { HIDDEN, readOf, valuesOf, viewOf } from "@/scenes/stage/engine";
import { stackedOn } from "@/scenes/stage/field";
import { drawerOf } from "@/scenes/stage/kinds";
import { tieEnds } from "@/scenes/stage/kinds/tie";
import { drawLabels } from "@/scenes/stage/labels";
import type { Label } from "@/scenes/stage/labels";
import { SIDES, half, placeOf, plateBox, spaceOf, spotsAround } from "@/scenes/stage/place";
import type { Mark, Spot } from "@/scenes/stage/place";
import { sizeOf } from "@/scenes/stage/type";
import type { Point } from "@/scenes/stage/geometry";
import type { Ctx, Item, Items, Read, Scene, State, TieItem } from "@/scenes/stage/types";

// the opacity and weight a trail is drawn with, in pixels
const TRAIL_ALPHA = 0.4;
const TRAIL_WEIGHT = 1.5;

/** whether a scene is laid out on its narrow stage on a canvas this size: a scene with a camera by the shape of the canvas, the others by its width */
export const narrowOn = <Is extends Items>(scene: Scene<Is>, width: number, height: number): boolean => scene.narrow !== undefined && stackedOn(Boolean(scene.camera), width, height);

/** the stage a scene is fitted to on this pen: its narrow stage on a narrow canvas, its wide stage (100 by 75 when it names none) otherwise */
export const stageFor = <Is extends Items>(pen: Pen, scene: Scene<Is>, state?: Pick<State, "cells">): Stage => {
  const view = scene.camera && state ? viewOf(state) : undefined;
  const camera = Boolean(scene.camera);
  return narrowOn(scene, pen.width, pen.height) ? stageOf(pen, scene.narrow, true, view, camera) : stageOf(pen, scene.wide, false, view, camera);
};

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
    const alpha = alphaOf(read, def, name);
    if (alpha < HIDDEN || def.kind === "label") continue;
    shown.push({ item: name, alpha, marks: marksOf(ctx, scene, state, name) });
  }
  const hard: Mark[] = shown.filter((s) => s.alpha >= HIDDEN).flatMap((s) => s.marks);
  // a label at its own place is kept clear of by every label that stands beside an item, whatever the order of the items
  for (const [name, def] of Object.entries(scene.items)) {
    if (def.kind !== "label" || def.of || read.alpha(name) < HIDDEN) continue;
    const p = valuesOf(state, name);
    hard.push({ box: plateBox(ctx.pen, ctx.st, state.texts[name] ?? "", { x: p.x, y: p.y, align: def.align }, sizeOf(ctx.st, def.role ?? "label")) });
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
    const role = def.role ?? "label";
    if (def.of) {
      const target = scene.items[def.of];
      const at = drawerOf(target).anchor(target, valuesOf(state, def.of));
      const size = sizeOf(ctx.st, role);
      const placed = placeOf(ctx.pen, ctx.st, s, spotsAround(ctx.pen, ctx.st, s, at, gap, def.sides ?? SIDES, size), hard, [], size, kept.get(name));
      kept.set(name, placed.at);
      spot = placed.spot;
      hard.push({ box: placed.box });
    }
    labels.push({ s, spot, alpha, colour: def.colour, role, marks: [], first: def.first });
  }
  return { shown, labels };
}

/** the opacity an item is shown with: a tie is no more shown than the items it joins */
function alphaOf<Is extends Items>(read: Read<Is>, def: Item, name: string): number {
  return def.kind === "tie" ? Math.min(read.alpha(name), read.alpha(def.from), read.alpha(def.to)) : read.alpha(name);
}

/** the ends of a tie in a state: between the anchors of the items it joins, so it follows them as they move */
function tieAt<Is extends Items>(scene: Scene<Is>, state: State, name: string): [Point, Point] {
  const def = scene.items[name] as TieItem;
  const at = (item: string) => drawerOf(scene.items[item]).anchor(scene.items[item], valuesOf(state, item));
  return tieEnds(at(def.from), at(def.to), valuesOf(state, name));
}

/** what a label keeps clear of for an item: its own marks, or for a tie the line between the items it joins */
function marksOf<Is extends Items>(ctx: Ctx, scene: Scene<Is>, state: State, name: string): Mark[] {
  const def = scene.items[name];
  return def.kind === "tie" ? [{ pts: tieAt(scene, state, name), r: half(ctx.st, def.weight) }] : drawerOf(def).marks(ctx, def, valuesOf(state, name));
}

/** one frame of a scene in a state: the items in the order the scene lists them, then the labels */
export function drawScene<Is extends Items>(pen: Pen, scene: Scene<Is>, state: State, kept?: Map<string, number>): void {
  const ctx: Ctx = { pen, st: stageFor(pen, scene, state) };
  const read = readOf(scene, state);
  for (const [name, def] of Object.entries(scene.items)) {
    const alpha = alphaOf(read, def, name);
    if (alpha < HIDDEN) continue;
    const trail = state.trails[name];
    if (def.kind === "dot" && trail && trail.length > 1) withAlpha(pen, alpha * TRAIL_ALPHA, () => sLine(pen, ctx.st, trail, def.colour, TRAIL_WEIGHT));
    if (def.kind === "tie") withAlpha(pen, alpha, () => sLine(pen, ctx.st, tieAt(scene, state, name), def.colour, def.weight));
    else withAlpha(pen, alpha, () => drawerOf(def).draw(ctx, def, valuesOf(state, name)));
  }
  drawLabels(pen, ctx.st, layoutOf(ctx, scene, state, kept).labels);
}
