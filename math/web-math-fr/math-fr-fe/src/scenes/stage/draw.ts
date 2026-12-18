import type { Pen } from "@/components/Plot";
import { NARROW_STAGE, WIDE_STAGE, sLine, stageOf, withAlpha } from "@/scenes/kit";
import type { Stage, StageSize } from "@/scenes/kit";
import { HIDDEN, readOf, valuesOf, viewOf } from "@/scenes/stage/engine";
import { stackedOn } from "@/scenes/stage/field";
import { drawerOf } from "@/scenes/stage/kinds";
import { drawLabels } from "@/scenes/stage/labels";
import type { Label } from "@/scenes/stage/labels";
import { SIDES, half, placeOf, plateBox, spaceOf, spotsAround } from "@/scenes/stage/place";
import type { Mark, Spot } from "@/scenes/stage/place";
import { routeOf } from "@/scenes/stage/route";
import { sizeOf } from "@/scenes/stage/type";
import { partOf } from "@/scenes/stage/geometry";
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
  const old = Boolean(scene.oldType);
  return narrowOn(scene, pen.width, pen.height) ? stageOf(pen, scene.narrow, true, view, camera, old) : stageOf(pen, scene.wide, false, view, camera, old);
};

/** what a frame puts on the stage apart from the labels: each shown item with what a label keeps clear of */
export type Shown = { item: string; alpha: number; marks: Mark[] };

/** the whole stage a scene is laid out on, for this pen: the field a tie may not leave */
const wholeOf = <Is extends Items>(scene: Scene<Is>, pen: Pen): StageSize => (narrowOn(scene, pen.width, pen.height) ? (scene.narrow ?? NARROW_STAGE) : (scene.wide ?? WIDE_STAGE));

/** what an item keeps clear of, as it stands in a state: a label its plate, any other item its marks */
function boxesOf<Is extends Items>(ctx: Ctx, scene: Scene<Is>, state: State, name: string): Mark[] {
  const def = scene.items[name];
  if (def.kind !== "label") return marksOf(ctx, scene, state, name);
  const p = valuesOf(state, name);
  return [{ box: plateBox(ctx.pen, ctx.st, state.texts[name] ?? "", { x: p.x, y: p.y, align: def.align }, sizeOf(ctx.st, def.role ?? "label")) }];
}

/**
 * the way of a tie in a state: from the anchor of the item it starts at (moved by its offsets) to the item it ends on, the shortest free way (see
 * `route.ts`), or none. the obstacles are what is shown but the two items it joins and the lines of other ties; texts at their own places count
 */
function tieWay<Is extends Items>(ctx: Ctx, scene: Scene<Is>, state: State, name: string, obstacles: { item: string; marks: Mark[] }[]): Point[] | null {
  const def = scene.items[name] as TieItem;
  const own = valuesOf(state, name);
  const at = (item: string): Point => drawerOf(scene.items[item]).anchor(scene.items[item], valuesOf(state, item));
  const [a, b] = [at(def.from), at(def.to)];
  const joined = new Set([def.from, def.to, ...(def.within ? [def.within] : [])]);
  const whole = wholeOf(scene, ctx.pen);
  const [clear, weight] = [spaceOf(ctx.st).gap / 2, def.weight / ctx.st.unit];
  // a way ends a little short of the plate of a text or the box of a formula, so its line never touches the text
  const stop = clear + weight;
  const target = boxesOf(ctx, scene, state, def.to).map((m): Mark => ("box" in m ? { box: { x0: m.box.x0 - stop, y0: m.box.y0 - stop, x1: m.box.x1 + stop, y1: m.box.y1 + stop } } : m));
  const way = routeOf({
    from: [a[0] + own.dx0, a[1] + own.dy0],
    wanted: [b[0] + own.dx1, b[1] + own.dy1],
    target,
    obstacles: obstacles.filter((o) => !joined.has(o.item)).flatMap((o) => o.marks),
    bounds: { x0: 0, y0: 0, x1: whole.w, y1: whole.h },
    clear,
    weight,
  });
  if (!way) return null;
  // a line that starts at a dot starts on its ring, not at its middle
  const start = boxesOf(ctx, scene, state, def.from).find((m) => "pts" in m && m.pts.length === 1);
  if (start && "pts" in start) {
    const [centre, towards] = [start.pts[0], way[1]];
    const reach = start.r + clear;
    const [dx, dy] = [towards[0] - centre[0], towards[1] - centre[1]];
    const length = Math.hypot(dx, dy);
    if (length > reach && Math.hypot(way[0][0] - centre[0], way[0][1] - centre[1]) < reach) way[0] = [centre[0] + (dx / length) * reach, centre[1] + (dy / length) * reach];
  }
  return way;
}

/** what `layoutOf` gives: the shown items, the labels, and the way of every shown tie that has one */
export type Layout = { shown: Shown[]; labels: Label[]; ties: Record<string, Point[]> };

/**
 * where the labels of a frame stand. a label beside an item takes the first spot around the item's anchor that
 * keeps a clear space from every shown item and from the labels placed before it; a label with no item stands
 * at its own x and y. the same call gives the drawing its labels and the checks their boxes. `kept` holds, per
 * label, which spot around its item it stood at; that spot is kept while it stays clear and on the stage.
 * the ties are routed after the items and the texts at their own places and before the labels beside items, which keep clear of them
 */
export function layoutOf<Is extends Items>(ctx: Ctx, scene: Scene<Is>, state: State, kept: Map<string, number> = new Map()): Layout {
  const read = readOf(scene, state);
  const gap = spaceOf(ctx.st).gap;
  const shown: Shown[] = [];
  const joining: [string, number][] = [];
  for (const [name, def] of Object.entries(scene.items)) {
    const alpha = alphaOf(read, def, name);
    if (alpha < HIDDEN || def.kind === "label") continue;
    if (def.kind === "tie") joining.push([name, alpha]);
    else shown.push({ item: name, alpha, marks: marksOf(ctx, scene, state, name) });
  }
  // a text at its own place is kept clear of by every label that stands beside an item, whatever the order of the items
  const texts: Shown[] = [];
  for (const [name, def] of Object.entries(scene.items)) {
    if (def.kind !== "label" || def.of || read.alpha(name) < HIDDEN) continue;
    texts.push({ item: name, alpha: read.alpha(name), marks: boxesOf(ctx, scene, state, name) });
  }
  const ties: Record<string, Point[]> = {};
  const standing: Shown[] = [...shown, ...texts];
  for (const [name, alpha] of joining) {
    const way = tieWay(ctx, scene, state, name, standing);
    // the part of the way that is drawn so far is what it marks
    const drawn = way ? partOf(way, valuesOf(state, name).draw) : null;
    const marks: Mark[] = drawn && way ? [{ pts: drawn, r: half(ctx.st, (scene.items[name] as TieItem).weight) }] : [];
    if (way) ties[name] = way;
    standing.push({ item: name, alpha, marks });
    shown.push({ item: name, alpha, marks });
  }
  const hard: Mark[] = [...shown.filter((s) => s.alpha >= HIDDEN).flatMap((s) => s.marks), ...texts.flatMap((t) => t.marks)];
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
  return { shown, labels, ties };
}

/** the opacity an item is shown with: a tie is no more shown than the items it joins */
function alphaOf<Is extends Items>(read: Read<Is>, def: Item, name: string): number {
  return def.kind === "tie" ? Math.min(read.alpha(name), read.alpha(def.from), read.alpha(def.to)) : read.alpha(name);
}

/** what a label keeps clear of for an item that is not a tie: its own marks */
function marksOf<Is extends Items>(ctx: Ctx, scene: Scene<Is>, state: State, name: string): Mark[] {
  const def = scene.items[name];
  return drawerOf(def).marks(ctx, def, valuesOf(state, name));
}

/** one frame of a scene in a state: the items in the order the scene lists them, the ties on the ways the layout found, then the labels */
export function drawScene<Is extends Items>(pen: Pen, scene: Scene<Is>, state: State, kept?: Map<string, number>): void {
  const ctx: Ctx = { pen, st: stageFor(pen, scene, state) };
  const read = readOf(scene, state);
  const layout = layoutOf(ctx, scene, state, kept);
  // an `under` item is drawn first; the sort is stable, so every other order stays as the scene names it
  const under = (def: Item): number => (def.kind === "custom" && def.under ? 0 : 1);
  for (const [name, def] of Object.entries(scene.items).sort((a, b) => under(a[1]) - under(b[1]))) {
    const alpha = alphaOf(read, def, name);
    if (alpha < HIDDEN) continue;
    const trail = state.trails[name];
    if (def.kind === "dot" && trail && trail.length > 1) withAlpha(pen, alpha * TRAIL_ALPHA, () => sLine(pen, ctx.st, trail, def.colour, TRAIL_WEIGHT));
    if (def.kind === "tie") {
      const way = layout.ties[name];
      if (way) withAlpha(pen, alpha, () => sLine(pen, ctx.st, partOf(way, valuesOf(state, name).draw), def.colour, def.weight));
    } else withAlpha(pen, alpha, () => drawerOf(def).draw(ctx, def, valuesOf(state, name)));
  }
  drawLabels(pen, ctx.st, layout.labels);
}
