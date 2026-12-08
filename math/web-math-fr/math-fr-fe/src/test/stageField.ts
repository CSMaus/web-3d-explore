import type { Pen } from "@/components/Plot";
import { GROUND } from "@/lib/draw";
import { toned } from "@/lib/panes";
import { PLAIN_FONT } from "@/scenes/kit";
import type { Stage } from "@/scenes/kit";
import { layoutOf, narrowOn, stageFor } from "@/scenes/stage/draw";
import { actValues, settle, valuesOf } from "@/scenes/stage/engine";
import type { Point } from "@/scenes/stage/geometry";
import { drawerOf } from "@/scenes/stage/kinds";
import { clearance, plateBox } from "@/scenes/stage/place";
import type { Box, Mark } from "@/scenes/stage/place";
import type { Items, Scene, State } from "@/scenes/stage/types";
import { widthOf } from "@/test/glyphs";
import { picked, runsAt, sizesOf } from "@/test/stageCheck";
import type { Run } from "@/test/stageCheck";

/**
 * the checks of the field: what an item really draws, as against what it declares. every item is drawn on a pen
 * that records the text, lines, points and boxes it puts on the canvas, in stage units, so a custom item that
 * declares no box for its text or its lines is seen, and the checks of edge, fill and shift read what is drawn
 */
const SAMPLE_EVERY = 3;
const FRAME = 1 / 60;
// a line may reach this many pixels past the field's edge before it is cut off, and a text may stand this many pixels outside its declared box
const EDGE_PX = 1.5;
const DECLARED_PX = 4;
const DECLARED_LEAST = 0.8;
// the share of the field's width and height the items must fill, in a settled step
export const FILL = 0.7;
// an item drawn at less than this opacity is not seen: it does not count towards what fills the field
const VISIBLE = 0.1;
// a frame or a box at least this share of the stage in width and in height encloses the picture and does not fill it
const ENCLOSURE = 0.5;
// an item whose frame moves this share of the field's width, and further from the centre, has left a place that something must take
const SHIFT_SHARE = 0.1;
const SHIFT_AWAY = 5;
// the smallest share of the field in width or in height that makes a thing an item for the shift check, not a mark
const ITEM_SHARE = 0.2;
// the share of the vacated frame another item must cover to have taken its place
const TAKEN = 0.25;
// the most vertices of a line looked at against the marks, so a long curve costs little
const MOST_VERTICES = 60;
const TOL = 1e-6;

// a box filled with the colour of the page's ground, which hides what is behind it and shows nothing itself
export type Geometry = { kind: "text"; s: string; px: number; box: Box } |{ kind: "box"; box: Box; ground: boolean } | { kind: "line"; pts: Point[]; r: number };
type Matrix = [number, number, number, number, number, number];
type Px = [number, number];
type Raw = { kind: "text"; s: string; at: Px; size: number; font: string; align: string; baseline: string } | { kind: "box"; a: Px; b: Px; ground: boolean } | { kind: "line"; pts: Px[]; weight: number } | { kind: "dot"; at: Px; r: number };

/** a pen that draws nothing and records what is drawn on it, in pixels, with the canvas transforms applied */
function recordingPen(width: number, height: number) {
  const raw: Raw[] = [];
  const own: Record<string, unknown> = { globalAlpha: 1, font: "10px monospace", textAlign: "left", textBaseline: "alphabetic", lineWidth: 1 };
  own.measureText = (s: string) => ({ width: widthOf(String(own.font), s) });
  let m: Matrix = [1, 0, 0, 1, 0, 0];
  const stack: Matrix[] = [];
  let path: Px[] = [];
  const at = (x: number, y: number): Px => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const sizeOf = () => Number(/(\d+(?:\.\d+)?)px/.exec(String(own.font))?.[1] ?? 10);
  const turn = (x: number, y: number, rx: number, ry: number, rot: number, a0: number, a1: number) => {
    for (let k = 0; k <= 8; k += 1) {
      const a = a0 + ((a1 - a0) * k) / 8;
      path.push(at(x + rx * Math.cos(a) * Math.cos(rot) - ry * Math.sin(a) * Math.sin(rot), y + rx * Math.cos(a) * Math.sin(rot) + ry * Math.sin(a) * Math.cos(rot)));
    }
  };
  const put = (weight: number) => {
    if (path.length) raw.push({ kind: "line", pts: path, weight });
  };
  Object.assign(own, {
    save: () => stack.push([...m] as Matrix),
    restore: () => {
      m = stack.pop() ?? m;
    },
    translate: (x: number, y: number) => {
      m = [m[0], m[1], m[2], m[3], m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
    },
    scale: (x: number, y: number) => {
      m = [m[0] * x, m[1] * x, m[2] * y, m[3] * y, m[4], m[5]];
    },
    rotate: (a: number) => {
      const [c, s] = [Math.cos(a), Math.sin(a)];
      m = [m[0] * c + m[2] * s, m[1] * c + m[3] * s, -m[0] * s + m[2] * c, -m[1] * s + m[3] * c, m[4], m[5]];
    },
    beginPath: () => {
      path = [];
    },
    closePath: () => {
      if (path.length) path.push(path[0]);
    },
    moveTo: (x: number, y: number) => path.push(at(x, y)),
    lineTo: (x: number, y: number) => path.push(at(x, y)),
    quadraticCurveTo: (cx: number, cy: number, x: number, y: number) => path.push(at(cx, cy), at(x, y)),
    bezierCurveTo: (ax: number, ay: number, bx: number, by: number, x: number, y: number) => path.push(at(ax, ay), at(bx, by), at(x, y)),
    arc: (x: number, y: number, r: number, a0: number, a1: number) => turn(x, y, r, r, 0, a0, a1),
    ellipse: (x: number, y: number, rx: number, ry: number, rot: number, a0: number, a1: number) => turn(x, y, rx, ry, rot, a0, a1),
    rect: (x: number, y: number, w: number, h: number) => path.push(at(x, y), at(x + w, y), at(x + w, y + h), at(x, y + h), at(x, y)),
    stroke: () => put(Number(own.lineWidth)),
    fill: () => put(0),
    fillRect: (x: number, y: number, w: number, h: number) => raw.push({ kind: "box", a: at(x, y), b: at(x + w, y + h), ground: [GROUND, toned(GROUND)].includes(String(own.fillStyle)) }),
    strokeRect: (x: number, y: number, w: number, h: number) => raw.push({ kind: "box", a: at(x, y), b: at(x + w, y + h), ground: false }),
    fillText: (s: string, x: number, y: number) => raw.push({ kind: "text", s, at: at(x, y), size: sizeOf(), font: String(own.font), align: String(own.textAlign), baseline: String(own.textBaseline) }),
  });
  own.strokeText = own.fillText;
  const ctx = new Proxy(own, {
    get: (target, key: string) => (key in target ? target[key] : () => {}),
    set: (target, key: string, value) => {
      target[key] = value;
      return true;
    },
  });
  const unit = (p: [number, number]): Px => [p[0] * width, (1 - p[1]) * height];
  const pen = {
    ctx,
    width,
    height,
    line: (pts: [number, number][], _colour: string, weight = 1) => raw.push({ kind: "line", pts: pts.map(unit), weight }),
    dot: (x: number, y: number, r: number) => raw.push({ kind: "dot", at: unit([x, y]), r }),
    ring: (x: number, y: number, r: number) => raw.push({ kind: "dot", at: unit([x, y]), r }),
    arrow: () => {},
    axes: () => {},
    text: (s: string, x: number, y: number, _colour: string, align = "left") => raw.push({ kind: "text", s, at: unit([x, y]), size: 12, font: `12px ${PLAIN_FONT}`, align, baseline: "middle" }),
  } as unknown as Pen;
  return { pen, raw };
}

/** what was recorded, in stage units */
function stagedOf(raw: Raw[], st: Stage): Geometry[] {
  const x = (p: Px) => (p[0] - st.px(0)) / st.unit;
  const y = (p: Px) => (st.py(0) - p[1]) / st.unit;
  return raw.map((r): Geometry => {
    if (r.kind === "line") return { kind: "line", pts: r.pts.map((p): Point => [x(p), y(p)]), r: r.weight / 2 / st.unit };
    if (r.kind === "box") return { kind: "box", ground: r.ground, box: { x0: Math.min(x(r.a), x(r.b)), y0: Math.min(y(r.a), y(r.b)), x1: Math.max(x(r.a), x(r.b)), y1: Math.max(y(r.a), y(r.b)) } };
    if (r.kind === "dot") return { kind: "box", ground: false, box: { x0: x(r.at) - r.r / st.unit, y0: y(r.at) - r.r / st.unit, x1: x(r.at) + r.r / st.unit, y1: y(r.at) + r.r / st.unit } };
    return { kind: "text", s: r.s, px: r.size, box: textBox(r, st, x(r.at), y(r.at)) };
  });
}

function textBox(r: Extract<Raw, { kind: "text" }>, st: Stage, cx: number, cy: number): Box {
  const w = widthOf(r.font, r.s) / st.unit;
  const h = r.size / st.unit;
  const left = r.align === "right" || r.align === "end" ? cx - w : r.align === "center" ? cx - w / 2 : cx;
  const mid = r.baseline === "middle" ? cy : r.baseline === "top" ? cy - h / 2 : cy + h / 2;
  return { x0: left, y0: mid - h / 2, x1: left + w, y1: mid + h / 2 };
}

export const boxOfMark = (m: Mark): Box =>
  "box" in m
    ? m.box
    : { x0: Math.min(...m.pts.map((p) => p[0])) - m.r, y0: Math.min(...m.pts.map((p) => p[1])) - m.r, x1: Math.max(...m.pts.map((p) => p[0])) + m.r, y1: Math.max(...m.pts.map((p) => p[1])) + m.r };

export const boxOfGeometry = (g: Geometry): Box =>
  g.kind === "line" ? boxOfMark({ pts: g.pts, r: g.r }) : g.box;

export const union = (boxes: Box[]): Box | null =>
  boxes.length ? { x0: Math.min(...boxes.map((b) => b.x0)), y0: Math.min(...boxes.map((b) => b.y0)), x1: Math.max(...boxes.map((b) => b.x1)), y1: Math.max(...boxes.map((b) => b.y1)) } : null;

/** an item as the picture shows it: what it draws, what it declares, and the frame around both */
export type Extent = { item: string; kind: string; alpha: number; threw: boolean; geometry: Geometry[]; marks: Mark[]; frame: Box | null };

/** the shown items of a state, each with what it draws and what it declares; and the plates of the labels */
export function extentsOf<Is extends Items>(scene: Scene<Is>, state: State, w: number, h: number, kept?: Map<string, number>): { st: Stage; items: Extent[]; labels: { s: string; alpha: number; box: Box }[] } {
  const { pen: base } = recordingPen(w, h);
  const st = stageFor(base, scene, state);
  const { shown, labels } = layoutOf({ pen: base, st }, scene, state, kept);
  const items = shown.map((s): Extent => {
    const def = scene.items[s.item];
    const rec = recordingPen(w, h);
    let threw = false;
    try {
      drawerOf(def).draw({ pen: rec.pen, st }, def, valuesOf(state, s.item));
    } catch {
      // an item whose drawing needs more of a canvas than the record has is checked by its marks alone
      threw = true;
    }
    const geometry = stagedOf(rec.raw, st);
    return { item: s.item, kind: def.kind, alpha: s.alpha, threw, geometry, marks: s.marks, frame: union([...geometry.map(boxOfGeometry), ...s.marks.map(boxOfMark)]) };
  });
  return { st, items, labels: labels.map((l) => ({ s: l.s, alpha: l.alpha, box: plateBox(base, st, l.s, l.spot) })) };
}

const sideOf = (b: Box, st: { w: number; h: number }, tol: number) => (b.x0 < -tol ? "left" : b.x1 > st.w + tol ? "right" : b.y0 < -tol ? "bottom" : b.y1 > st.h + tol ? "top" : "");

/**
 * the first rule of composition: nothing is cut off. every item, with the text and lines it really draws, lies
 * inside the field on the settled picture of each step and every 50 ms of each transition, on both widths
 */
export function edgeProblems<Is extends Items>(scene: Scene<Is>, runs: Run[], only?: number): string[] {
  const found = new Map<string, string>();
  const look = (where: string, win: number, w: number, state: State, h: number, ms: string, kept?: Map<string, number>) => {
    const { st, items, labels } = extentsOf(scene, state, w, h, kept);
    const tol = EDGE_PX / st.unit;
    for (const e of items) {
      const side = e.frame ? sideOf(e.frame, st, tol) : "";
      const key = `${where} w${win} ${e.item}`;
      if (side && !found.has(key)) found.set(key, `edge ${where} w${win}${ms}: ${e.item} is cut off at the ${side} edge of the field`);
    }
    for (const l of labels) {
      const side = sideOf(l.box, st, tol);
      const key = `${where} w${win} label ${l.s}`;
      if (side && !found.has(key)) found.set(key, `edge ${where} w${win}${ms}: label "${l.s}" is cut off at the ${side} edge of the field`);
    }
  };
  const values = actValues(scene);
  for (const { win, w, h } of sizesOf(scene)) {
    const narrow = narrowOn(scene, w, h);
    scene.steps.forEach((step, i) => {
      if ((only === undefined || i === only) && picked(step.id)) look(`${step.id} settled`, win, w, settle(scene, { step: i, values, t: 0, narrow }), h, "");
    });
    const pen = recordingPen(w, h).pen;
    const ctx = { pen, st: stageFor(pen, scene) };
    for (const run of runsAt(runs, narrow)) {
      // the page keeps the spot each label stood at from frame to frame, so the frames are laid out the same way
      const kept = new Map<string, number>();
      run.play((state, k, prev) => {
        if (k === 0 && prev) layoutOf(ctx, scene, prev, kept);
        if ((k + 1) % SAMPLE_EVERY === 0) look(run.name, win, w, state, h, ` at ${Math.round((k + 1) * FRAME * 1000)} ms`, kept);
        else layoutOf(ctx, scene, state, kept);
      });
    }
  }
  return [...found.values()];
}

const percent = (v: number) => `${Math.round(v * 100)}%`;

/**
 * the box of what an item shows to the eye: what it draws, as against what it declares. nothing when it is nearly
 * transparent, when its text is blank, or when it draws only boxes of the colour of the ground; a layer, a formula
 * and a tie, which draw nothing on the canvas of their own, show what their marks declare
 */
export function inkOf(e: Extent, st: { w: number; h: number }): Box | null {
  if (e.alpha < VISIBLE) return null;
  if (e.kind === "layer" || e.kind === "formula" || e.kind === "tie" || e.threw) return union(e.marks.map(boxOfMark));
  // a frame or a box about as big as the stage holds the picture and is not part of it: what stands inside it counts
  const encloses = (g: Geometry) => {
    const b = boxOfGeometry(g);
    const big = b.x1 - b.x0 >= ENCLOSURE * st.w && b.y1 - b.y0 >= ENCLOSURE * st.h;
    return big && (g.kind === "box" || (g.kind === "line" && g.pts.length >= 4 && g.pts.length <= 5 && g.pts[0][0] === g.pts[g.pts.length - 1][0] && g.pts[0][1] === g.pts[g.pts.length - 1][1]));
  };
  return union(e.geometry.filter((g) => (g.kind === "text" ? g.s.trim() !== "" : g.kind === "box" ? !g.ground && !encloses(g) : !encloses(g))).map(boxOfGeometry));
}

/** the frame around everything a settled step shows to the eye: the items as they draw, and the plates of the labels */
export function pictureFrame(items: Extent[], labels: { s: string; box: Box; alpha: number }[], st: { w: number; h: number }): { frame: Box; sides: string } | null {
  const parts = [
    ...items.flatMap((e) => {
      const box = inkOf(e, st);
      return box ? [{ name: e.item, box }] : [];
    }),
    ...labels.filter((l) => l.alpha >= VISIBLE && l.s.trim() !== "").map((l) => ({ name: `"${l.s}"`, box: l.box })),
  ];
  const frame = union(parts.map((p) => p.box));
  if (!frame) return null;
  const by = (pick: (b: Box) => number, best: number) => parts.find((p) => pick(p.box) === best)?.name ?? "";
  return { frame, sides: `left ${by((b) => b.x0, frame.x0)}, right ${by((b) => b.x1, frame.x1)}, bottom ${by((b) => b.y0, frame.y0)}, top ${by((b) => b.y1, frame.y1)}` };
}

/**
 * the third rule of composition: the field is full. in the settled picture of each step the frame around all that is
 * shown to the eye is at least 70 % of the width and of the height of the field, on both widths, and a scene has a
 * narrow stage. the field is the canvas the reader sees, not the stage fitted into it, which is narrower than a wide canvas
 */
export function fillProblems<Is extends Items>(scene: Scene<Is>): string[] {
  const out: string[] = [];
  const values = actValues(scene);
  for (const { win, w, h } of sizesOf(scene)) {
    const narrow = narrowOn(scene, w, h);
    if (win < 600 && !scene.narrow) out.push(`fill scene w${win}: the scene has no narrow stage and no narrow poses`);
    scene.steps.forEach((step, i) => {
      if (!picked(step.id)) return;
      const { st, items, labels } = extentsOf(scene, settle(scene, { step: i, values, t: 0, narrow }), w, h);
      const picture = pictureFrame(items, labels, st);
      const [fw, fh] = picture ? [((picture.frame.x1 - picture.frame.x0) * st.unit) / w, ((picture.frame.y1 - picture.frame.y0) * st.unit) / h] : [0, 0];
      if (fw < FILL || fh < FILL) out.push(`fill ${step.id} settled w${win}: the items fill ${percent(fw)} of the width and ${percent(fh)} of the height of the field, the least is ${percent(FILL)}${picture ? ` (${picture.sides})` : ""}`);
    });
  }
  return out;
}

const centre = (b: Box): Point => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2];
const area = (b: Box) => Math.max(0, b.x1 - b.x0) * Math.max(0, b.y1 - b.y0);
const overlap = (a: Box, b: Box) => area({ x0: Math.max(a.x0, b.x0), y0: Math.max(a.y0, b.y0), x1: Math.min(a.x1, b.x1), y1: Math.min(a.y1, b.y1) });

/**
 * the second rule of composition: no move into emptiness. between two neighbouring steps, in either direction, an
 * item whose frame moves aside, away from the centre of the field, leaves a place; another item must come to it, or
 * the item must fill the field. otherwise the item has moved for nothing
 */
export function shiftProblems<Is extends Items>(scene: Scene<Is>): string[] {
  const out: string[] = [];
  const values = actValues(scene);
  for (const { win, w, h } of sizesOf(scene)) {
    const narrow = narrowOn(scene, w, h);
    const near = (i: number) => picked(scene.steps[i].id) || picked(scene.steps[Math.max(0, i - 1)].id) || picked(scene.steps[Math.min(scene.steps.length - 1, i + 1)].id);
    const looks = scene.steps.map((_, i) => (near(i) ? extentsOf(scene, settle(scene, { step: i, values, t: 0, narrow }), w, h) : null));
    const pair = (from: number, to: number) => {
      if (!picked(scene.steps[from].id) && !picked(scene.steps[to].id)) return;
      const [a, b] = [looks[from], looks[to]];
      if (!a || !b) return;
      const middle: Point = [a.st.w / 2, a.st.h / 2];
      for (const was of a.items) {
        const now = b.items.find((e) => e.item === was.item);
        if (!was.frame || !now?.frame) continue;
        const big = (f: Box) => (f.x1 - f.x0) / a.st.w >= ITEM_SHARE || (f.y1 - f.y0) / a.st.h >= ITEM_SHARE;
        if (!big(was.frame) && !big(now.frame)) continue;
        const [c0, c1] = [centre(was.frame), centre(now.frame)];
        const moved = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]);
        const away = Math.hypot(c1[0] - middle[0], c1[1] - middle[1]) - Math.hypot(c0[0] - middle[0], c0[1] - middle[1]);
        if (moved < SHIFT_SHARE * a.st.w || away < SHIFT_AWAY) continue;
        const fills = (now.frame.x1 - now.frame.x0) / a.st.w >= FILL && (now.frame.y1 - now.frame.y0) / a.st.h >= FILL;
        const taken = b.items.some((e) => e.item !== was.item && e.frame && overlap(e.frame, was.frame as Box) >= TAKEN * area(was.frame as Box) && overlap(a.items.find((o) => o.item === e.item)?.frame ?? { x0: 0, y0: 0, x1: 0, y1: 0 }, was.frame as Box) < TAKEN * area(was.frame as Box));
        if (!fills && !taken) out.push(`shift ${scene.steps[from].id} to ${scene.steps[to].id} w${win}: ${was.item} moves aside and nothing takes its place`);
      }
    };
    for (let i = 0; i + 1 < scene.steps.length; i += 1) {
      pair(i, i + 1);
      pair(i + 1, i);
    }
  }
  return [...new Set(out)];
}

// the share of a text's line box its letters fill, so two rows set close together are not taken for a collision
const INK_HEIGHT = 0.75;
const inkBox = (b: Box): Box => {
  const [mid, tall] = [(b.y0 + b.y1) / 2, ((b.y1 - b.y0) * INK_HEIGHT) / 2];
  return { x0: b.x0, x1: b.x1, y0: mid - tall, y1: mid + tall };
};
const crossing = (a: Box, b: Box, tol: number) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > tol && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > tol;
const holds = (outer: Box, inner: Box) => outer.x0 <= inner.x0 && outer.y0 <= inner.y0 && outer.x1 >= inner.x1 && outer.y1 >= inner.y1;

/**
 * the texts of the picture as the items really draw them: no text of any item lies on the text of another or of its own
 * (the layout of the engine sees the labels and the declared boxes, not two texts a custom item sets down itself), and no text
 * of an item lies on a line or a shape of the same item, unless a plate of the ground colour is under it or a card holds it
 */
export function inkOverlapProblems<Is extends Items>(scene: Scene<Is>): string[] {
  const out: string[] = [];
  const values = actValues(scene);
  for (const { win, w, h } of sizesOf(scene)) {
    const narrow = narrowOn(scene, w, h);
    scene.steps.forEach((step, i) => {
      if (!picked(step.id)) return;
      const { st, items } = extentsOf(scene, settle(scene, { step: i, values, t: 0, narrow }), w, h);
      const tol = 1 / st.unit;
      const seen = items.filter((e) => e.alpha >= VISIBLE);
      const texts = seen.flatMap((e) => e.geometry.flatMap((g) => (g.kind === "text" && g.s.trim() ? [{ item: e.item, s: g.s, box: inkBox(g.box), whole: g.box }] : [])));
      texts.forEach((a, k) => {
        for (const b of texts.slice(k + 1)) if (crossing(a.box, b.box, tol)) out.push(`layout ${step.id} settled w${win}: the text "${a.s}" of ${a.item} covers the text "${b.s}" of ${b.item}`);
      });
      for (const e of seen) {
        const plates = e.geometry.flatMap((g) => (g.kind === "box" && g.ground ? [g.box] : []));
        for (const t of texts.filter((x) => x.item === e.item)) {
          if (plates.some((p) => crossing(p, t.box, tol))) continue;
          const hit = e.geometry.some((g) => {
            if (g.kind === "text") return false;
            if (g.kind === "box") return !g.ground && crossing(g.box, t.box, tol) && !holds(g.box, t.whole);
            return g.r > 0 && clearance(t.box, { pts: g.pts, r: g.r }) < -TOL;
          });
          if (hit) out.push(`layout ${step.id} settled w${win}: the text "${t.s}" of ${e.item} lies on a line or a shape of the same item`);
        }
      }
    });
  }
  return [...new Set(out)];
}

/**
 * the layout check sees everything: a custom item must declare, in its marks, the box of every text it draws and
 * the line of every line it draws. a drawn thing that no mark of the item comes near is one the layout cannot see
 */
export function declaredProblems<Is extends Items>(scene: Scene<Is>): string[] {
  const out: string[] = [];
  const values = actValues(scene);
  for (const { win, w, h } of sizesOf(scene)) {
    const narrow = narrowOn(scene, w, h);
    scene.steps.forEach((step, i) => {
      if (!picked(step.id)) return;
      const { st, items } = extentsOf(scene, settle(scene, { step: i, values, t: 0, narrow }), w, h);
      const tol = Math.max(DECLARED_LEAST, DECLARED_PX / st.unit);
      const near = ([x, y]: Point, marks: Mark[]) => marks.some((m) => clearance({ x0: x, y0: y, x1: x, y1: y }, m) <= tol);
      for (const e of items) {
        if (e.kind !== "custom") continue;
        const text = e.geometry.find((g): g is Extract<Geometry, { kind: "text" }> => g.kind === "text" && !e.marks.some((m) => "box" in m && m.box.x0 - tol <= g.box.x0 && m.box.y0 - tol <= g.box.y0 && m.box.x1 + tol >= g.box.x1 && m.box.y1 + tol >= g.box.y1));
        if (text) out.push(`layout ${step.id} settled w${win}: ${e.item} draws the text "${text.s}" and declares no box for it`);
        const bare = e.geometry.some((g) => {
          if (g.kind === "text") return false;
          const pts = g.kind === "line" ? g.pts : [centre(g.box), [g.box.x0, g.box.y0] as Point, [g.box.x1, g.box.y1] as Point];
          const stride = Math.max(1, Math.ceil(pts.length / MOST_VERTICES));
          return pts.some((p, k) => k % stride === 0 && !near(p, e.marks));
        });
        if (bare) out.push(`layout ${step.id} settled w${win}: ${e.item} draws a line or a shape that its marks do not cover`);
      }
    });
  }
  return [...new Set(out)];
}
