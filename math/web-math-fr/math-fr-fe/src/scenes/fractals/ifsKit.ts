import { toned } from "@/lib/panes";
import { dieFace, sDot, sLine, withAlpha } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import type { Lazy } from "@/scenes/stage/prepare";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { IDENTITY, applyAffine, composeAffine, lerpAffine, pieceMaps } from "@/systems/ifs";
import type { Affine, Played } from "@/systems/ifs";

/**
 * the parts of the page on iterated function systems that the shared builder does not know: a figure cut into pieces by maps, the image of a plane under a map, the
 * triangle and its three images, a cloud of points kept as a bitmap, the throws of a die, and a die. a data window `Win` is the part of the plane the item shows; the item
 * is drawn with its window's lower left corner at (`x0`, `y0`) of the stage and its width `x1 - x0`, the same unit on both axes. each declares the box it draws, so the checks
 * of layout see it. every text on these pictures is made by the sheet, not by an item
 */
export type Win = { x0: number; y0: number; x1: number; y1: number };

type BoxProps = "x0" | "y0" | "x1";

/** the place on the stage of a point of the plane, for an item whose window is `win` */
const placeOf =
  (win: Win) =>
  (p: Record<BoxProps, number>) => {
    const scale = (p.x1 - p.x0) / (win.x1 - win.x0);
    return (([u, v]: Point): Point => [p.x0 + (u - win.x0) * scale, p.y0 + (v - win.y0) * scale]);
  };

/** the outline of the window: the mark every item of the page declares, so a label keeps off the picture */
const outlineOf = (win: Win, p: Record<BoxProps, number>, st: Pick<Ctx["st"], "unit">): Mark => {
  const at = placeOf(win)(p);
  return { pts: [at([win.x0, win.y0]), at([win.x1, win.y0]), at([win.x1, win.y1]), at([win.x0, win.y1]), at([win.x0, win.y0])], r: half(st as Ctx["st"], 1) };
};

/** the outline of each piece of a shape under maps, as a line the thickness of the one drawn: a label keeps off the edge of a piece and may stand in the room inside it */
function pieceBoxes(shape: readonly Point[], at: (q: Point) => Point, maps: readonly Affine[], r: number): Mark[] {
  const closed: Point[] = [...shape, shape[0]];
  return maps.map((m): Mark => ({ pts: closed.map((q) => at(applyAffine(m, q))), r }));
}

/** a shape under maps, as one path: every piece a closed polygon, filled and outlined in a colour, so a piece laid over another does not darken it */
function drawPieces(ctx: Ctx, at: (q: Point) => Point, shape: readonly Point[], maps: readonly Affine[], colour: string, o: { alpha: number; weight: number; stroke: boolean }): void {
  const { pen, st } = ctx;
  const c = pen.ctx;
  c.beginPath();
  for (const m of maps) {
    shape.forEach((q, i) => {
      const [x, y] = at(applyAffine(m, q as [number, number]));
      if (i === 0) c.moveTo(st.px(x), st.py(y));
      else c.lineTo(st.px(x), st.py(y));
    });
    c.closePath();
  }
  withAlpha(pen, o.alpha, () => {
    c.fillStyle = toned(colour);
    c.fill();
  });
  if (o.stroke) {
    c.strokeStyle = toned(colour);
    c.lineWidth = o.weight;
    c.stroke();
  }
}

// --- a figure cut into the pieces of a level ---

/** how much of a level of pieces one unit of the value `lv` is: a level is `PER_LEVEL` of it, so the engine, which moves an own value at a bounded rate, takes about a second for a level */
export const PER_LEVEL = 50;

export type PiecesSpec = { win: Win; maps: readonly Affine[]; shape: readonly Point[]; colour: () => string; alpha: number; weight: number };

/**
 * the shape cut into the pieces of the level `lv / PER_LEVEL`: a whole level is the pieces the maps made of the pieces before them, and a fraction is the step being made,
 * each piece going from its parent's place to its own, number by number. the level 0 is the shape itself
 */
export const piecesOf = (spec: PiecesSpec): CustomItem<BoxProps | "lv"> => {
  const kept = new Map<number, Affine[]>();
  const level = (k: number): Affine[] => {
    const known = kept.get(k);
    if (known) return known;
    const made = pieceMaps(spec.maps, k);
    kept.set(k, made);
    return made;
  };
  const piecesAt = (lv: number): Affine[] => {
    const [whole, part] = [Math.floor(Math.max(0, lv) / PER_LEVEL + 1e-9), (Math.max(0, lv) / PER_LEVEL) % 1];
    const now = level(whole);
    if (part < 1e-6 || part > 1 - 1e-6) return part > 1 - 1e-6 ? level(whole + 1) : now;
    const next = level(whole + 1);
    return next.map((m, j) => lerpAffine(now[Math.floor(j / spec.maps.length)], m, part));
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "lv"],
    draw: (ctx: Ctx, p) => drawPieces(ctx, placeOf(spec.win)(p), spec.shape, piecesAt(p.lv), spec.colour(), { alpha: spec.alpha, weight: spec.weight, stroke: true }),
    marks: ({ st }: Ctx, p): Mark[] => pieceBoxes(spec.shape, placeOf(spec.win)(p), piecesAt(p.lv), half(st, spec.weight)),
  };
};

// --- the image of a plane under a map ---

export type ImageSpec = { win: Win; map: Affine; shape: readonly Point[]; grid: number; fill: boolean; colour: () => string; weight: number };

/**
 * the plane under a map, a share `w` of the way from the plane as it is to the map applied: its grid (this many lines each way across the window, none for 0), and the shape
 * outlined, filled if the spec says so. at w = 0 it lies on the plane, at w = 1 it is the image
 */
export const imageOf = (spec: ImageSpec): CustomItem<BoxProps | "w"> => {
  // the lines of the grid over the unit square, each as its two ends, and the same lines after the map
  const lines: [Point, Point][] = [];
  for (let k = 0; spec.grid > 0 && k <= spec.grid; k += 1) lines.push([[k / spec.grid, 0], [k / spec.grid, 1]], [[0, k / spec.grid], [1, k / spec.grid]]);
  const placed = (p: Record<BoxProps | "w", number>) => {
    const at = placeOf(spec.win)(p);
    const m = lerpAffine(IDENTITY, spec.map, p.w);
    return { at, m, lines: lines.map(([a, b]): [Point, Point] => [at(applyAffine(m, a)), at(applyAffine(m, b))]) };
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "w"],
    draw: (ctx: Ctx, p) => {
      const { at, m, lines: drawn } = placed(p);
      for (const line of drawn) sLine(ctx.pen, ctx.st, line, spec.colour(), 1);
      drawPieces(ctx, at, spec.shape, [m], spec.colour(), { alpha: spec.fill ? 0.4 : 0, weight: spec.weight, stroke: true });
    },
    marks: ({ st }: Ctx, p): Mark[] => {
      const { at, m, lines: drawn } = placed(p);
      const outline: Mark[] = spec.shape.length ? [{ pts: [...spec.shape, spec.shape[0]].map((q) => at(applyAffine(m, q))), r: half(st, spec.weight) }] : [];
      return [...drawn.map((pts): Mark => ({ pts, r: half(st, 1) })), ...outline];
    },
  };
};

// --- the triangle and its three images ---

export type AttractorSpec = { win: Win; maps: readonly Affine[]; shape: readonly Point[]; level: number; whole: () => string; copy: () => string };

/**
 * the figure the maps lead to (the shape cut into the pieces of a deep level, in the colour of the figure) and, over it, the three maps applied to it, each a share `w` of the
 * way from the figure as it is to its image, in the colour of a copy; at w = 1 each lies on its own part of the figure
 */
export const attractorOf = (spec: AttractorSpec): CustomItem<BoxProps | "w"> => {
  const pieces = pieceMaps(spec.maps, spec.level);
  // the pieces of the figure carried a share `w` of the way to the image under a map
  const copyOf = (m: Affine, w: number): Affine[] => {
    const moved = lerpAffine(IDENTITY, m, w);
    return pieces.map((q) => composeAffine(moved, q));
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "w"],
    draw: (ctx: Ctx, p) => {
      const at = placeOf(spec.win)(p);
      drawPieces(ctx, at, spec.shape, pieces, spec.whole(), { alpha: 0.7, weight: 1, stroke: false });
      for (const m of spec.maps) drawPieces(ctx, at, spec.shape, copyOf(m, p.w), spec.copy(), { alpha: 0.5, weight: 1, stroke: false });
    },
    marks: ({ st }: Ctx, p): Mark[] => {
      const [at, r] = [placeOf(spec.win)(p), half(st, 1)];
      return [...pieceBoxes(spec.shape, at, pieces, r), ...spec.maps.flatMap((m) => pieceBoxes(spec.shape, at, copyOf(m, p.w), r))];
    },
  };
};

// --- a cloud of points kept as a bitmap ---

/** the points of a game and, for each, the map thrown and the map thrown before it */
export type Cloud = Pick<Played, "xs" | "ys" | "who" | "before">;

export type CloudSpec = {
  win: Win;
  /** the size of the bitmap in cells; a point is `dot` cells wide */
  cols: number;
  rows: number;
  dot: number;
  /** the points are the throws `from` and on of the game the data holds */
  from: number;
  /** the colour of a point: one for all, or by the map thrown (mode 0) or the one before it (mode 1) */
  tones: readonly (() => string)[];
  byMode: boolean;
  data: Lazy<Cloud>;
  smooth?: boolean;
  /** while the cloud holds fewer points than `below`, a point is `dot` cells wide instead, so a few points are not lost on the picture */
  few?: { below: number; dot: number };
};

/**
 * the number of points of a cloud is held in hundreds: the engine moves an own value at most 60 a second, so a press that adds 10 000 points (100 hundreds) takes under
 * two seconds and the points are seen coming in, a hundred a frame, instead of the cloud being at its end after a long wait
 */
export const POINTS_PER_UNIT = 100;
export const pointsOf = (hundreds: number): number => Math.max(0, Math.round(hundreds * POINTS_PER_UNIT));

/** how the bitmap of a cloud has been made so far: how many points are on it, the mode and the colours it was made in */
export type CloudStats = { drawn: number; made: number };

/**
 * the first `n` points of the data on a bitmap kept for the item: the points come onto it as `n` grows and none is drawn twice, so a frame that changes nothing only lays the
 * bitmap over the canvas. it is made again from the start when `n` falls, when the mode (`mode`: the map the colour follows) changes, or when the colours of the theme change.
 * it is drawn under every other item of the scene and declares no mark, so labels stand over it
 */
export const cloudOf = (spec: CloudSpec): { item: CustomItem<BoxProps | "h" | "mode">; stats: () => CloudStats } => {
  const stats: CloudStats = { drawn: 0, made: 0 };
  let canvas: HTMLCanvasElement | null = null;
  let ctx2: CanvasRenderingContext2D | null = null;
  let [done, mode, stamp, side] = [0, -1, "", spec.dot];
  const [ww, wh] = [spec.win.x1 - spec.win.x0, spec.win.y1 - spec.win.y0];
  const surface = (): boolean => {
    if (ctx2) return true;
    if (typeof document === "undefined") return false;
    canvas = document.createElement("canvas");
    canvas.width = spec.cols;
    canvas.height = spec.rows;
    ctx2 = canvas.getContext("2d");
    return ctx2 !== null;
  };
  const bring = (n: number, wanted: number): void => {
    const c = ctx2;
    if (!c) return;
    const colours = spec.tones.map((tone) => toned(tone()));
    const now = colours.join(",");
    // the points are drawn large while they are few: the bitmap is made again when the cloud passes the limit, once each way
    const size = spec.few && n < spec.few.below ? spec.few.dot : spec.dot;
    if (n < done || wanted !== mode || now !== stamp || size !== side) {
      c.clearRect(0, 0, spec.cols, spec.rows);
      [done, mode, stamp, side] = [0, wanted, now, size];
      stats.made += 1;
    }
    const data = spec.data();
    let held = -1;
    for (let j = done; j < n; j += 1) {
      const i = spec.from + j;
      if (i >= data.xs.length) break;
      const key = !spec.byMode ? 0 : wanted === 0 ? data.who[i] : data.before[i];
      if (key >= colours.length) continue;
      if (key !== held) {
        c.fillStyle = colours[key];
        held = key;
      }
      c.fillRect(Math.floor(((data.xs[i] - spec.win.x0) / ww) * spec.cols), Math.floor((1 - (data.ys[i] - spec.win.y0) / wh) * spec.rows), side, side);
    }
    stats.drawn = Math.max(done, n);
    done = Math.max(done, n);
  };
  const item: CustomItem<BoxProps | "h" | "mode"> = {
    kind: "custom",
    props: ["x0", "y0", "x1", "h", "mode"],
    under: true,
    draw: ({ pen, st }: Ctx, p) => {
      if (!surface() || !canvas) return;
      bring(pointsOf(p.h), Math.round(p.mode));
      const at = placeOf(spec.win)(p);
      const [left, bottom] = at([spec.win.x0, spec.win.y0]);
      const [right, top] = at([spec.win.x1, spec.win.y1]);
      pen.ctx.imageSmoothingEnabled = spec.smooth === true;
      pen.ctx.drawImage(canvas, st.px(left), st.py(top), st.px(right) - st.px(left), st.py(bottom) - st.py(top));
    },
    // the bitmap is the ground the picture stands on: only the outline of its window is declared, so labels keep off the edge and stand over the points
    marks: ({ st }: Ctx, p): Mark[] => [outlineOf(spec.win, p, st)],
  };
  return { item, stats: () => ({ ...stats }) };
};

// --- the throws of a die ---

export type ThrowsSpec = { win: Win; played: () => Played; corners: readonly Point[]; trail: () => string; jump: () => string; rest: () => string; now: () => string };

/**
 * the game after `n` throws: the places so far as small dots, and the last throw as a line from the place before to the corner the die named, drawn in two halves of one
 * length, the first (the way gone) in the colour of the jump and the second (the way left) in the colour of what is left; the new place, at the middle, as a large dot
 */
export const throwsOf = (spec: ThrowsSpec): CustomItem<BoxProps | "n"> => {
  // the places so far, the last jump as its two halves, and the new place, all on the stage
  const laid = (p: Record<BoxProps | "n", number>) => {
    const at = placeOf(spec.win)(p);
    const game = spec.played();
    const n = Math.max(0, Math.min(game.xs.length - 1, Math.round(p.n)));
    const places = Array.from({ length: n }, (_, i) => at([game.xs[i], game.ys[i]]));
    const jump = n > 0 ? { from: at([game.xs[n - 1], game.ys[n - 1]]), to: at(spec.corners[game.who[n]]) } : null;
    return { places, jump, now: at([game.xs[n], game.ys[n]]) };
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "n"],
    draw: ({ pen, st }: Ctx, p) => {
      const { places, jump, now } = laid(p);
      for (const [x, y] of places) sDot(pen, st, x, y, 3, spec.trail());
      if (jump) {
        const middle: Point = [(jump.from[0] + jump.to[0]) / 2, (jump.from[1] + jump.to[1]) / 2];
        sLine(pen, st, [jump.from, middle], spec.jump(), 2);
        sLine(pen, st, [middle, jump.to], spec.rest(), 1);
      }
      sDot(pen, st, now[0], now[1], 5, spec.now());
    },
    marks: ({ st }: Ctx, p): Mark[] => {
      const { places, jump, now } = laid(p);
      return [...places.map((q): Mark => ({ pts: [q], r: 3 / st.unit })), ...(jump ? [{ pts: [jump.from, jump.to], r: half(st, 2) }] : []), { pts: [now], r: 5 / st.unit }];
    },
  };
};

export type EarlySpec = { win: Win; played: () => Played; count: number; colour: () => string; weight: number };

/** the first throws of a game, joined by a line, each a dot: the way a point goes from a far start towards the figure */
export const earlyOf = (spec: EarlySpec): CustomItem<BoxProps> => {
  const pts = (): Point[] => {
    const game = spec.played();
    return Array.from({ length: spec.count + 1 }, (_, i): Point => [game.xs[i], game.ys[i]]);
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1"],
    draw: ({ pen, st }: Ctx, p) => {
      const placed = pts().map(placeOf(spec.win)(p));
      sLine(pen, st, placed, spec.colour(), spec.weight);
      for (const [x, y] of placed) sDot(pen, st, x, y, 3.5, spec.colour());
    },
    // the line is as thick as a dot is wide, so the dots are covered too
    marks: ({ st }: Ctx, p): Mark[] => [{ pts: pts().map(placeOf(spec.win)(p)), r: 3.5 / st.unit }],
  };
};

// --- a die ---

type DieProps = "x" | "y" | "edge" | "n";
// the half length of the dash of an unthrown die, in edges of the die, and its thickness in pixels
const DASH_SHARE = 0.22;
const DASH_WEIGHT = 3;

/** a die with the edge `edge` centred at (`x`, `y`) showing the face that the throw number `n` of a game gave (`faceAt`); where there is no throw yet (0) it is shown with no dots */
export const dieOf = (colour: () => string, faceAt: (n: number) => number): CustomItem<DieProps> => ({
  kind: "custom",
  props: ["x", "y", "edge", "n"],
  draw: ({ pen, st }: Ctx, p) => {
    const face = faceAt(Math.round(p.n));
    if (face >= 1) dieFace(pen, st, p.x, p.y, p.edge, face, colour());
    else {
      sLine(pen, st, [[p.x - p.edge / 2, p.y - p.edge / 2], [p.x + p.edge / 2, p.y - p.edge / 2], [p.x + p.edge / 2, p.y + p.edge / 2], [p.x - p.edge / 2, p.y + p.edge / 2], [p.x - p.edge / 2, p.y - p.edge / 2]], colour(), 1.6);
      // before the first throw the face holds a dash, as wide as the row of three dots of a face, so the empty die reads as "not thrown yet"
      sLine(pen, st, [[p.x - p.edge * DASH_SHARE, p.y], [p.x + p.edge * DASH_SHARE, p.y]], colour(), DASH_WEIGHT);
    }
  },
  marks: ({ st }: Ctx, p): Mark[] => [
    { pts: [[p.x - p.edge / 2, p.y - p.edge / 2], [p.x + p.edge / 2, p.y - p.edge / 2], [p.x + p.edge / 2, p.y + p.edge / 2], [p.x - p.edge / 2, p.y + p.edge / 2], [p.x - p.edge / 2, p.y - p.edge / 2]], r: half(st, 1.6) },
    // the dash of the die that has not been thrown
    ...(faceAt(Math.round(p.n)) >= 1 ? [] : [{ pts: [[p.x - p.edge * DASH_SHARE, p.y], [p.x + p.edge * DASH_SHARE, p.y]] as Point[], r: half(st, DASH_WEIGHT) }]),
  ],
});
