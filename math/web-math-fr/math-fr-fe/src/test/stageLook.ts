import { fitView } from "@/scenes/stage/camera";
import { narrowOn } from "@/scenes/stage/draw";
import { actValues, heroesOf, settle, valuesOf } from "@/scenes/stage/engine";
import { CAMERA_WIDE, COLUMNS_FROM, FIELD_HEIGHT, FIELD_PX, FIELD_WIDTH } from "@/scenes/stage/field";
import type { Stage } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { clearance, spaceOf } from "@/scenes/stage/place";
import type { Box, Mark } from "@/scenes/stage/place";
import { pixelsOf } from "@/scenes/stage/type";
import type { Items, Scene, StepLayout, TieItem } from "@/scenes/stage/types";
import { picked, sizesOf, stubPen } from "@/test/stageCheck";
import { boxOfGeometry, boxOfMark, extentsOf, inkOf, pictureFrame, union } from "@/test/stageField";
import type { Extent, Geometry } from "@/test/stageField";

/**
 * the checks of the visual language, section 4 of docs/story-pack-6/10-visual-language.md, each on the settled
 * picture of every step on both widths. what they read from the engine, by the names of section 3:
 * an item of kind `formula`; an item of kind `tie` with the fixed fields `from` and `to`, each the name of an
 * item (a part is written `item.part`); `layout` and `hero` on a step, the name of its layout and of its main item or
 * group; `side` of an item in the pose, above 0.5 for a secondary item
 */
// the least text sizes in pixels at a canvas width of 1200 and of 390: a label, a number or a calculation, a main formula
const LEAST = { label: [13, 13], number: [13, 13], calc: [14, 14], main: [20, 18] } as const;
// the share of the field that is margin on a side, at the least and at the most, on the axis that is fitted
const MARGIN_LEAST = 0.02;
const MARGIN_MOST = 0.04;
const MARGIN_TOL = 0.005;
// the farthest the centre of the picture may stand from the centre of the field, in shares of the field
const CENTRE_MOST = 0.08;
// the share of the field the main item fills at the least, and the `side` above which an item is a secondary one
const HERO_LEAST = 1 / 3;
const SIDE_MOST = 0.5;
const LAYOUTS: readonly StepLayout[] = ["solo", "pair", "source", "rows", "stack"];
// the share of the field an empty rectangle inside the picture may have at the most, and the grid it is looked for on
const VOID_MOST = 0.25;
const GRID = 48;
// the neighbouring parts of a group stand at most this many text heights apart
const GROUP_GAPS = 1.5;
// a text may leave its declared box by this many pixels
const WIDTH_PX = 1;
// a curve of this many vertices is declared by boxes of its segments: the boxes take at most this share of its frame
const CURVE_VERTICES = 4;
const CURVE_SHARE = 0.6;
const CURVE_SIDE = 2;
const TOL = 1e-6;

type Look = { id: string; step: number; win: number; w: number; h: number; wide: number; st: Stage; items: Extent[]; labels: { s: string; alpha: number; box: Box }[]; layout: string; hero: string[]; sides: Record<string, number>; formulas: Record<string, number> };

const fields = (x: unknown) => x as Record<string, unknown>;
const names = (x: unknown): string[] => (Array.isArray(x) ? x.map(String) : []);
const partOf = (name: unknown) => String(name).split(".")[0];

/** the settled picture of every step on both widths; `wide` is 0 for the wide canvas and 1 for the narrow */
function looksOf<Is extends Items>(scene: Scene<Is>): Look[] {
  const values = actValues(scene);
  return sizesOf(scene).flatMap(({ win, w, h }) =>
    scene.steps.flatMap((step, i): Look[] => {
      if (!picked(step.id)) return [];
      const narrow = narrowOn(scene, w, h);
      const view = scene.camera ? fitView(stubPen(w, h), scene, { step: i, values, narrow }) : undefined;
      const state = settle(scene, { step: i, values, t: 0, narrow, view });
      const { st, items, labels } = extentsOf(scene, state, w, h);
      const sides = Object.fromEntries(items.map((e) => [e.item, valuesOf(state, e.item).side ?? 0]));
      const formulas = Object.fromEntries(items.filter((e) => e.kind === "formula").map((e) => [e.item, pixelsOf(st, "main") * (valuesOf(state, e.item).scale ?? 1)]));
      return [{ id: step.id, step: i, win, w, h, wide: narrow ? 1 : 0, st, items, labels, layout: step.layout ?? "", hero: heroesOf(step), sides, formulas }];
    }),
  );
}

/** a box of the stage as shares of the field: the canvas the reader sees */
const inField = (b: Box, look: Look): Box => {
  const [xa, xb] = [look.st.px(b.x0) / look.w, look.st.px(b.x1) / look.w];
  const [ya, yb] = [look.st.py(b.y0) / look.h, look.st.py(b.y1) / look.h];
  return { x0: Math.min(xa, xb), x1: Math.max(xa, xb), y0: Math.min(ya, yb), y1: Math.max(ya, yb) };
};
const share = (b: Box) => Math.max(0, b.x1 - b.x0) * Math.max(0, b.y1 - b.y0);
const percent = (v: number) => `${Math.round(v * 100)}%`;
const at = (look: Look) => `${look.id} settled w${look.win}`;

const pictureOf = (look: Look) => {
  const picture = pictureFrame(look.items, look.labels, look.st);
  return picture ? inField(picture.frame, look) : null;
};

/** the pixels of a label's text: its plate less the margin on both sides */
const labelPx = (look: Look, box: Box) => (box.y1 - box.y0 - spaceOf(look.st).pad * 2) * look.st.unit;

/**
 * the size of every text, in pixels: no text is under the least of its stage (14 with a camera, 9 on a wide and 11 on a narrow
 * stage without one); the sizes by kind are held only for a scene with a camera
 */
export function typeProblems<Is extends Items>(scene: Scene<Is>): string[] {
  const out: string[] = [];
  for (const look of looksOf(scene)) {
    const less = (what: string, px: number, least: number) => {
      if (px < least - TOL) out.push(`type ${at(look)}: ${what} is ${Math.round(px * 10) / 10} pixels, the least is ${least}`);
    };
    const formulas = look.items.filter((e) => e.kind === "formula" && e.alpha > 0);
    const largest = Math.max(0, ...formulas.map((e) => look.formulas[e.item]));
    look.items.forEach((e) => {
      for (const g of e.geometry) {
        if (g.kind !== "text" || !g.s.trim()) continue;
        less(`the text "${g.s}" of ${e.item}`, g.px, look.st.least);
        if (scene.camera && e.kind === "number") less(`the number "${g.s}" of ${e.item}`, g.px, LEAST.number[look.wide]);
      }
    });
    if (!scene.camera) continue;
    formulas.forEach((e) => {
      less(`the formula ${e.item}`, look.formulas[e.item], LEAST.number[look.wide]);
      if (look.formulas[e.item] === largest) less(`the largest formula ${e.item}`, largest, LEAST.calc[look.wide]);
    });
    for (const l of look.labels) if (l.s.trim()) less(`the label "${l.s}"`, labelPx(look, l.box), LEAST.label[look.wide]);
  }
  return [...new Set(out)];
}

/** a scene with a camera has the wide stage of its wide field, 100 by 57.14 (7 to 4), and names no other: the checks and the page lay it out on that field */
export function fieldProblems<Is extends Items>(scene: Scene<Is>): string[] {
  const own = scene.wide;
  if (!scene.camera || !own || (own.w === CAMERA_WIDE.w && own.h === CAMERA_WIDE.h)) return [];
  return [`field scene: the wide stage is ${own.w} by ${own.h}, a scene with a camera has ${CAMERA_WIDE.w} by ${CAMERA_WIDE.h}, the ratio of the wide field`];
}

/** the story sets the picture with the numbers of `scenes/stage/field.ts`, over the whole width of the block: the classes are literals for the stylesheet, so the source of the story is read for them, and it must have no class of columns */
export function pictureProblems(source: string): string[] {
  const needs = [`min-[${COLUMNS_FROM}px]:aspect-[${FIELD_WIDTH}/${FIELD_HEIGHT}]`, `max-[${COLUMNS_FROM - 1}px]:aspect-square`, `min-[${COLUMNS_FROM}px]:max-w-[${FIELD_PX}px]`];
  const missing = needs.filter((c) => !source.includes(c)).map((c) => `field story: the class ${c} is not in the story, so the page is not the field the checks lay a scene out on`);
  const columns = /(?:^|[\s"'`])(?:[\w[\]-]+:)*(?:grid-cols-\d+|gap-x-\d+)(?=[\s"'`])/.test(source) ? ["field story: the story has columns, and the picture must take the whole width of the block with the text under it"] : [];
  return [...missing, ...columns];
}

/** the picture lies inside the field and stands off its edge by 2 to 4 % on at least one axis */
export function fitProblems<Is extends Items>(scene: Scene<Is>): string[] {
  const out: string[] = [];
  for (const look of looksOf(scene)) {
    const f = pictureOf(look);
    if (!f) {
      out.push(`fit ${at(look)}: nothing is shown`);
      continue;
    }
    const m = { left: f.x0, right: 1 - f.x1, top: f.y0, bottom: 1 - f.y1 };
    const outside = Object.entries(m).filter(([, v]) => v < -TOL).map(([k]) => k);
    if (outside.length) out.push(`fit ${at(look)}: the picture leaves the field at the ${outside.join(" and ")}`);
    const fitted = (a: number, b: number) => Math.min(a, b) >= MARGIN_LEAST - MARGIN_TOL && Math.max(a, b) <= MARGIN_MOST + MARGIN_TOL;
    if (!outside.length && !fitted(m.left, m.right) && !fitted(m.top, m.bottom)) {
      out.push(`fit ${at(look)}: margins are ${percent(m.left)} and ${percent(m.right)} across, ${percent(m.top)} and ${percent(m.bottom)} down; one axis must have 2 to 4 % on both sides`);
    }
  }
  return out;
}

/** the centre of the picture stands within 8 % of the field from the centre of the field */
export function centreProblems<Is extends Items>(scene: Scene<Is>): string[] {
  const out: string[] = [];
  for (const look of looksOf(scene)) {
    const f = pictureOf(look);
    if (!f) continue;
    const [dx, dy] = [(f.x0 + f.x1) / 2 - 0.5, (f.y0 + f.y1) / 2 - 0.5];
    if (Math.abs(dx) > CENTRE_MOST || Math.abs(dy) > CENTRE_MOST) out.push(`centre ${at(look)}: the picture stands ${percent(dx)} across and ${percent(dy)} down from the centre of the field, the most is ${percent(CENTRE_MOST)}`);
  }
  return out;
}

/** the box around the items a step lists as its hero (a name that is a `group` item stands for its members as well) fills a third of the field; a step names a hero, and it is not a secondary item */
export function heroProblems<Is extends Items>(scene: Scene<Is>): string[] {
  const out: string[] = [];
  for (const look of looksOf(scene)) {
    if (!look.hero.length) {
      out.push(`hero ${at(look)}: the step names no hero`);
      continue;
    }
    const named = new Set(look.hero.flatMap((name) => {
      const def = scene.items[name];
      return [name, ...(def.kind === "group" ? names(def.members) : [])];
    }));
    const label = look.hero.join(", ");
    const parts = look.items.filter((e) => named.has(e.item));
    const side = Math.min(...parts.map((e) => look.sides[e.item]));
    const frame = union(parts.flatMap((e) => {
      const ink = inkOf(e, look.st);
      return ink ? [inField(ink, look)] : [];
    }));
    if (!frame) out.push(`hero ${at(look)}: the hero ${label} is not shown`);
    else if (side > SIDE_MOST) out.push(`hero ${at(look)}: the hero ${label} is a secondary item, its side is ${Math.round(side * 10) / 10}, the most is ${SIDE_MOST}`);
    else if (share(frame) < HERO_LEAST - TOL) out.push(`hero ${at(look)}: the hero ${label} fills ${percent(share(frame))} of the field, the least is a third`);
  }
  return [...new Set(out)];
}

/** the largest empty rectangle, as a share of the field, among boxes given as shares of the field, inside their frame */
function emptiest(boxes: Box[]): number {
  const frame = union(boxes);
  if (!frame) return 0;
  const [cw, ch] = [(frame.x1 - frame.x0) / GRID, (frame.y1 - frame.y0) / GRID];
  if (cw <= 0 || ch <= 0) return 0;
  const free = Array.from({ length: GRID }, (_, r) =>
    Array.from({ length: GRID }, (_, c) => {
      const cell = { x0: frame.x0 + c * cw, x1: frame.x0 + (c + 1) * cw, y0: frame.y0 + r * ch, y1: frame.y0 + (r + 1) * ch };
      return !boxes.some((b) => Math.min(b.x1, cell.x1) - Math.max(b.x0, cell.x0) > TOL && Math.min(b.y1, cell.y1) - Math.max(b.y0, cell.y0) > TOL);
    }),
  );
  const heights = new Array<number>(GRID).fill(0);
  let best = 0;
  for (const row of free) {
    row.forEach((ok, c) => {
      heights[c] = ok ? heights[c] + 1 : 0;
    });
    for (let a = 0; a < GRID; a += 1) {
      let low = Infinity;
      for (let b = a; b < GRID && heights[b] > 0; b += 1) {
        low = Math.min(low, heights[b]);
        best = Math.max(best, low * (b - a + 1));
      }
    }
  }
  return best * cw * ch;
}

/** no empty rectangle of more than a quarter of the field inside the frame of what is shown */
export function voidProblems<Is extends Items>(scene: Scene<Is>): string[] {
  const out: string[] = [];
  for (const look of looksOf(scene)) {
    const parts = [
      ...look.items.flatMap((e) => {
        const ink = inkOf(e, look.st);
        return ink ? [inField(ink, look)] : [];
      }),
      ...look.labels.filter((l) => l.alpha > 0 && l.s.trim()).map((l) => inField(l.box, look)),
    ];
    const gap = emptiest(parts);
    if (gap > VOID_MOST) out.push(`void ${at(look)}: an empty rectangle of ${percent(gap)} of the field lies inside the picture, the most is ${percent(VOID_MOST)}`);
  }
  return out;
}

const gapBetween = (a: Box, b: Box) => Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.y0 - b.y1, b.y0 - a.y1));

/** the parts of a group stand no further from the next part than one and a half heights of its text */
export function groupProblems<Is extends Items>(scene: Scene<Is>): string[] {
  const out: string[] = [];
  for (const look of looksOf(scene)) {
    for (const e of look.items) {
      const def = scene.items[e.item];
      if (def.kind !== "group") continue;
      const parts = look.items.filter((p) => names(def.members).includes(p.item) && p.frame);
      const height = Math.max(0, ...parts.flatMap((p) => p.geometry.flatMap((g) => (g.kind === "text" ? [g.box.y1 - g.box.y0] : []))));
      if (parts.length < 2 || height <= 0) continue;
      for (const p of parts) {
        const near = Math.min(...parts.filter((o) => o !== p).map((o) => gapBetween(p.frame as Box, o.frame as Box)));
        if (near > GROUP_GAPS * height + TOL) out.push(`group ${at(look)}: ${p.item} of ${e.item} stands ${Math.round((near / height) * 10) / 10} text heights from the next part, the most is ${GROUP_GAPS}`);
      }
    }
  }
  return out;
}

/** a step names one of the five layouts; every formula of a step whose layout is `source` is tied, by a tie item that is shown, to an item */
export function tiedProblems<Is extends Items>(scene: Scene<Is>): string[] {
  const out: string[] = [];
  for (const look of looksOf(scene)) {
    if (!LAYOUTS.includes(look.layout as StepLayout)) out.push(`tied ${at(look)}: the step names no layout of ${LAYOUTS.join(", ")}`);
    if (look.layout !== "source") continue;
    const ties = look.items.filter((e) => e.kind === "tie" && e.alpha > 0).map((e) => fields(scene.items[e.item]));
    for (const f of look.items.filter((e) => e.kind === "formula" && e.alpha > 0)) {
      if (!ties.some((t) => partOf(t.from) === f.item || partOf(t.to) === f.item)) out.push(`tied ${at(look)}: the formula ${f.item} has no tie`);
    }
  }
  return [...new Set([...out, ...wayProblems(scene)])];
}

/**
 * the way of every shown tie: it ends on the item it ties to, and it crosses no item that is shown but the two it joins (an axis or a tick may be crossed).
 * a tie the engine finds no free way for is not drawn, and then the two items it joins must be of one colour, the colour of the role they share: it is the
 * tie of the chapter that says so, since a part of a formula is coloured by the role of the item it stands for
 */
export function wayProblems<Is extends Items>(scene: Scene<Is>): string[] {
  const out: string[] = [];
  for (const look of looksOf(scene)) {
    for (const e of look.items.filter((item) => item.kind === "tie" && item.alpha > 0.5)) {
      const def = scene.items[e.item] as TieItem;
      const way = e.marks.find((m): m is Extract<Mark, { pts: Point[] }> => "pts" in m);
      if (!way) {
        const target = scene.items[def.to] as { colour?: string };
        if (!target.colour || target.colour !== def.colour) out.push(`way ${at(look)}: the tie ${e.item} has no free way, and it is not of the colour of the item it ties to`);
        continue;
      }
      // the ends of the way and the places along it, a few every stage unit, the last stretch (the item it ends on and what stands under it) left out
      const along = alongOf(way.pts, WAY_STEP);
      const end = way.pts[way.pts.length - 1];
      const target = look.items.find((item) => item.item === def.to);
      if (target && target.kind !== "label") {
        const reach = Math.min(...target.marks.map((m) => clearance(pointBox(end), m)));
        if (reach > WAY_REACH) out.push(`way ${at(look)}: the tie ${e.item} ends ${Math.round(reach * 10) / 10} stage units from the item it ties to`);
      }
      for (const other of look.items) {
        if ([e.item, def.from, def.to, def.within].includes(other.item) || other.kind === "tie" || other.alpha < 0.1) continue;
        for (const m of other.marks) {
          if (!("box" in m) && m.through) continue;
          if (along.some((p) => clearance(pointBox(p), m) < 0 && Math.hypot(p[0] - end[0], p[1] - end[1]) > WAY_TAIL && Math.hypot(p[0] - way.pts[0][0], p[1] - way.pts[0][1]) > WAY_TAIL)) out.push(`way ${at(look)}: the tie ${e.item} crosses ${other.item}`);
        }
      }
    }
  }
  return [...new Set(out)];
}

// the places looked at along a way are this far apart, in stage units; a way ends this near the item it ties to (a text's plate is kept a clear space off); the first and
// the last stretch of a way, this long, are the items it starts at and ends on and what stands under them
const WAY_STEP = 0.25;
const WAY_REACH = 2.5;
const WAY_TAIL = 3;
const pointBox = (p: Point): Box => ({ x0: p[0], y0: p[1], x1: p[0], y1: p[1] });
function alongOf(pts: Point[], step: number): Point[] {
  const out: Point[] = [pts[0]];
  for (let i = 0; i + 1 < pts.length; i += 1) {
    const length = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    for (let k = 1; k * step < length; k += 1) out.push([pts[i][0] + ((pts[i + 1][0] - pts[i][0]) * k * step) / length, pts[i][1] + ((pts[i + 1][1] - pts[i][1]) * k * step) / length]);
    out.push(pts[i + 1]);
  }
  return out;
}

const boxMarks = (e: Extent) => e.marks.flatMap((m) => ("box" in m ? [m.box] : []));
const textsOf = (e: Extent) => e.geometry.filter((g): g is Extract<Geometry, { kind: "text" }> => g.kind === "text" && g.s.trim() !== "");

/** an item declares the frames of its text and lines; a curve is declared by the boxes of its segments */
export function seenProblems<Is extends Items>(scene: Scene<Is>): string[] {
  const out: string[] = [];
  for (const look of looksOf(scene)) {
    for (const e of look.items) {
      if (!["custom", "layer", "formula", "tie"].includes(e.kind) || e.threw) continue;
      // a tie that has no free way is not drawn, so it declares nothing (`tied` holds it to the colour of its item)
      if (!e.marks.length && e.kind !== "tie") out.push(`seen ${at(look)}: ${e.item} declares no frame`);
      for (const g of e.geometry) {
        if (g.kind !== "line" || g.pts.length < CURVE_VERTICES || e.kind !== "custom") continue;
        const frame = boxOfGeometry(g);
        const [w, h] = [frame.x1 - frame.x0, frame.y1 - frame.y0];
        if (w < CURVE_SIDE || h < CURVE_SIDE) continue;
        const exact = e.marks.some((m: Mark) => "pts" in m && m.pts.length >= g.pts.length / CURVE_SIDE);
        const taken = boxMarks(e).reduce((sum, b) => sum + share(b), 0);
        if (!exact && taken > CURVE_SHARE * w * h) out.push(`seen ${at(look)}: the curve of ${e.item} is declared by boxes that fill ${percent(taken / (w * h))} of its frame, the most is ${percent(CURVE_SHARE)}`);
      }
    }
  }
  return [...new Set(out)];
}

/** the text of an item, by the table of widths of the site's font, lies in a box the item declares */
export function widthProblems<Is extends Items>(scene: Scene<Is>): string[] {
  const out: string[] = [];
  for (const look of looksOf(scene)) {
    const tol = WIDTH_PX / look.st.unit;
    for (const e of look.items) {
      if (e.kind === "label" || e.threw) continue;
      const boxes = [...boxMarks(e), ...e.marks.flatMap((m) => ("pts" in m ? [boxOfMark(m)] : []))];
      for (const g of textsOf(e)) {
        // the box that holds the text: one that holds it whole, else the box in the text's row that it overlaps the most
        const row = boxes.filter((b) => b.y0 - tol <= g.box.y0 && b.y1 + tol >= g.box.y1 && Math.min(b.x1, g.box.x1) - Math.max(b.x0, g.box.x0) > 0);
        const holds = (b: Box) => b.x0 - tol <= g.box.x0 && b.x1 + tol >= g.box.x1;
        if (row.some(holds)) continue;
        const room = row.reduce<Box | null>((best, b) => (!best || Math.min(b.x1, g.box.x1) - Math.max(b.x0, g.box.x0) > Math.min(best.x1, g.box.x1) - Math.max(best.x0, g.box.x0) ? b : best), null);
        if (!room) out.push(`width ${at(look)}: the text "${g.s}" of ${e.item} stands in no box the item declares`);
        else out.push(`width ${at(look)}: the text "${g.s}" of ${e.item} is ${Math.round(Math.max(room.x0 - g.box.x0, g.box.x1 - room.x1) * look.st.unit)} pixels wider than its declared box`);
      }
    }
  }
  return [...new Set(out)];
}
