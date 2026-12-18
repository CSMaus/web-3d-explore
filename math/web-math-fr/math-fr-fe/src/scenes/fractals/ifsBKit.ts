import { toned } from "@/lib/panes";
import { sBox, sDot, sLine, withAlpha } from "@/scenes/kit";
import { generalMap, mainAt } from "@/scenes/fractals/ifsBActs";
import { cloudOf, imageOf } from "@/scenes/fractals/ifsKit";
import type { Cloud, Win } from "@/scenes/fractals/ifsKit";
import { COLUMN_HEADS, FERN_GAME, FERN_SEED, FERN_WIN, SQUARE, TRI_GAME, cellText, numberWidth } from "@/scenes/fractals/ifsParts";
import type { Table } from "@/scenes/fractals/ifsParts";
import { counterOf } from "@/scenes/stage/cells";
import type { Hit } from "@/scenes/stage/cells";
import type { Point } from "@/scenes/stage/geometry";
import { heightOf, nameGap } from "@/scenes/stage/measure";
import { half } from "@/scenes/stage/place";
import type { Mark } from "@/scenes/stage/place";
import { lazyOf } from "@/scenes/stage/prepare";
import type { Lazy } from "@/scenes/stage/prepare";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Tone } from "@/scenes/stage/roles";
import type { Box, Sheet } from "@/scenes/stage/sheet";
import type { Ctx, CustomItem } from "@/scenes/stage/types";
import { FERN, FERN_POINTS, FIRST_DROPPED, IDENTITY, IFS_PRESETS, TRIANGLE, applyAffine, boxDim, playGame } from "@/systems/ifs";
import type { Affine, Map2, Played } from "@/systems/ifs";

/**
 * the parts of the page on iterated function systems that only the second half of the chapter (steps 12 to 22) draws: the unit square under the map of the six numbers, the
 * images of the fern under each of its maps, the fern coloured by the map that placed each point, the fern with the chances of Barnsley and with equal chances, the bar of the
 * chances, the fern that is drawn again while a number of its main map is moved (coarse while it moves, full once it has stopped), the other figures with the images of a square, the
 * cells that count the dimension, and the table of the numbers of the four maps of the fern with the rows it keeps. every text on these pictures is made by the sheet, not by an item
 */

type BoxProps = "x0" | "y0" | "x1";
const WIDE_TO = [0, 1] as const;

const placeOf =
  (win: Win) =>
  (p: Record<BoxProps, number>) => {
    const scale = (p.x1 - p.x0) / (win.x1 - win.x0);
    return ([u, v]: Point): Point => [p.x0 + (u - win.x0) * scale, p.y0 + (v - win.y0) * scale];
  };

/** the outline of a window as a mark: a label keeps off the edge of the picture */
const outlineOf = (win: Win, p: Record<BoxProps, number>, unit: number): Mark => {
  const at = placeOf(win)(p);
  return { pts: [at([win.x0, win.y0]), at([win.x1, win.y0]), at([win.x1, win.y1]), at([win.x0, win.y1]), at([win.x0, win.y0])], r: 1 / 2 / unit };
};

// --- the unit square under the map of six numbers (step general) ---

/** the part of the plane the square and its image stand in: the image never leaves it at any turn or squeeze of the sliders */
export const GENERAL_WIN: Win = { x0: -0.2, y0: -0.2, x1: 1.2, y1: 1.2 };
const GRID = 4;

/** the lines of a grid over the unit square, each as its two ends */
const GRID_LINES: [Point, Point][] = Array.from({ length: GRID + 1 }, (_, k): [Point, Point][] => [[[k / GRID, 0], [k / GRID, 1]], [[0, k / GRID], [1, k / GRID]]]).flat();
const CLOSED_SQUARE: Point[] = [...SQUARE, SQUARE[0]];

export type GeneralProps = BoxProps | "turn" | "squeeze";

/**
 * the unit square with its grid, and its image under the map the turn `turn` (degrees) and the squeeze `squeeze` make (`generalMap`): the grid carried with it, the image filled, and
 * the shift as an arrow from the corner of the square at the origin to its image. the square is drawn in the colour of what helps, the image in the colour of the figure, the shift in
 * the colour of the highlight
 */
export function generalOf(): CustomItem<GeneralProps> {
  const laid = (p: Record<GeneralProps, number>) => {
    const at = placeOf(GENERAL_WIN)(p);
    const m = generalMap(p.turn, p.squeeze);
    const to = (q: Point): Point => at(applyAffine(m, q));
    return { at, to, image: CLOSED_SQUARE.map(to), lines: GRID_LINES.map(([a, b]): [Point, Point] => [to(a), to(b)]), origin: at([0, 0]), moved: to([0, 0]) };
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "turn", "squeeze"],
    draw: ({ pen, st }: Ctx, p) => {
      const { at, image, lines, origin, moved } = laid(p);
      for (const [a, b] of GRID_LINES) sLine(pen, st, [at(a), at(b)], ROLE_TONES.muted(), 1);
      sLine(pen, st, CLOSED_SQUARE.map(at), ROLE_TONES.muted(), 1.5);
      for (const line of lines) sLine(pen, st, line, ROLE_TONES.one(), 1);
      const c = pen.ctx;
      c.beginPath();
      image.forEach(([x, y], i) => (i === 0 ? c.moveTo(st.px(x), st.py(y)) : c.lineTo(st.px(x), st.py(y))));
      c.closePath();
      withAlpha(pen, 0.35, () => {
        c.fillStyle = toned(ROLE_TONES.one());
        c.fill();
      });
      sLine(pen, st, image, ROLE_TONES.one(), 2);
      sLine(pen, st, [origin, moved], ROLE_TONES.two(), 2);
      sDot(pen, st, moved[0], moved[1], 4, ROLE_TONES.two());
    },
    marks: ({ st }: Ctx, p): Mark[] => {
      const { at, image, lines, origin, moved } = laid(p);
      const r = half(st, 1);
      return [
        outlineOf(GENERAL_WIN, p, st.unit),
        ...GRID_LINES.map(([a, b]): Mark => ({ pts: [at(a), at(b)], r })),
        ...lines.map((pts): Mark => ({ pts, r })),
        { pts: image, r: half(st, 2) },
        { pts: [origin, moved], r: half(st, 2) },
      ];
    },
  };
}

/** the six numbers of the map of the step general, by name and in the order the row shows them, from a turn and a squeeze */
export const GENERAL_NUMBERS: { key: keyof Affine; tone: Tone }[] = [
  { key: "a", tone: "one" },
  { key: "b", tone: "one" },
  { key: "c", tone: "one" },
  { key: "d", tone: "one" },
  { key: "e", tone: "two" },
  { key: "f", tone: "two" },
];

// --- the images of the fern under its four maps (steps stem, main, leaves) ---

const CELLS = { cols: 270, rows: 500 };

/** the points of the game that draws the fern, each carried by one map of the fern: they are the points of the image of the fern under that map */
const imageData = (k: number): Lazy<Cloud> =>
  lazyOf(() => {
    const game = FERN_GAME();
    const [xs, ys] = [new Float64Array(game.xs.length), new Float64Array(game.xs.length)];
    for (let i = 0; i < game.xs.length; i += 1) [xs[i], ys[i]] = applyAffine(FERN[k], [game.xs[i], game.ys[i]]);
    return { xs, ys, who: game.who, before: game.before };
  });

const imageCloud = (k: number, tone: Tone, dot: number) => {
  const data = imageData(k);
  return { ...cloudOf({ win: FERN_WIN, ...CELLS, dot, from: FIRST_DROPPED + 1, tones: [ROLE_TONES[tone]], byMode: false, data, smooth: true }), data };
};

/** the image of the whole fern under each map, drawn over the fern in the colour of the highlight: the stem, the main leaf, the left branch and the right one */
export const IMAGE_CLOUDS = [imageCloud(0, "two", 3), imageCloud(1, "two", 2), imageCloud(2, "two", 2), imageCloud(3, "sky", 2)];

/** the colour of each of the four copies of the fern in the step collage: the stem, the main leaf, the left branch and the right one, four roles */
export const PART_TONES: Tone[] = ["two", "one", "sky", "ink"];

/** the fern with each point in the colour of the map that placed it: the four copies, in the colours of four roles */
export const PARTS_CLOUD = cloudOf({ win: FERN_WIN, ...CELLS, dot: 2, from: FIRST_DROPPED + 1, tones: PART_TONES.map((tone) => ROLE_TONES[tone]), byMode: true, data: FERN_GAME, smooth: true });

/** the fern of the step grow: a bitmap of its own, which starts empty and fills as the points come */
export const GROW_CLOUD = cloudOf({ win: FERN_WIN, ...CELLS, dot: 1, from: FIRST_DROPPED + 1, tones: [ROLE_TONES.one], byMode: false, data: FERN_GAME, smooth: true });

/** the middle of the points of each of the four copies, where the number of the copy stands (worked out from the game that draws the fern) */
export const PART_CENTRES = lazyOf((): Point[] =>
  FERN.map((_, k): Point => {
    const game = FERN_GAME();
    let [sx, sy, n] = [0, 0, 0];
    for (let i = FIRST_DROPPED + 1; i < game.xs.length; i += 1) {
      if (game.who[i] !== k) continue;
      sx += game.xs[i];
      sy += game.ys[i];
      n += 1;
    }
    return [sx / Math.max(1, n), sy / Math.max(1, n)];
  }),
);

// --- the chances (step chance) ---

/** the points of the fern of the step chance, and the game that draws them with the chances of Barnsley and with equal chances: the same seed, so only the chances differ */
export const CHANCE_POINTS = 20000;
const chanceGame = (equal: boolean): Lazy<Played> => lazyOf(() => playGame(FERN, { throws: CHANCE_POINTS + FIRST_DROPPED, seed: FERN_SEED, startx: 0, starty: 0, equal }));
export const CHANCE_DATA = [chanceGame(false), chanceGame(true)];
export const CHANCE_CLOUDS = CHANCE_DATA.map((data) => cloudOf({ win: FERN_WIN, ...CELLS, dot: 2, from: FIRST_DROPPED + 1, tones: [ROLE_TONES.one], byMode: false, data, smooth: true }));

/** the share each map of the fern is picked with, with the chances of Barnsley and with equal chances */
const total = FERN.reduce((sum, m) => sum + m.p, 0);
export const BARNSLEY_SHARES: number[] = FERN.map((m) => m.p / total);
export const EQUAL_SHARES: number[] = FERN.map(() => 1 / FERN.length);
export const SHARE_TONES: Tone[] = ["one", "two", "sky", "ink"];
/** the share of each map at a place between the two switch positions */
export const sharesAt = (mode: number): number[] => BARNSLEY_SHARES.map((b, k) => b + (EQUAL_SHARES[k] - b) * mode);

type BarProps = "x0" | "y0" | "x1" | "y1" | "mode";

/** the bar of the chances: four boxes side by side, each as wide as the share of its map, in the colour of its role; the shares move from those of Barnsley to equal ones with `mode` */
export const shareBarOf = (): CustomItem<BarProps> => {
  const boxes = (p: Record<BarProps, number>): Box[] => {
    let at = p.x0;
    return sharesAt(p.mode).map((share): Box => {
      const box = { x0: at, y0: p.y0, x1: at + share * (p.x1 - p.x0), y1: p.y1 };
      at = box.x1;
      return box;
    });
  };
  return {
    kind: "custom",
    props: ["x0", "y0", "x1", "y1", "mode"],
    draw: ({ pen, st }: Ctx, p) => boxes(p).forEach((b, k) => sBox(pen, st, b.x0, b.y0, b.x1, b.y1, ROLE_TONES[SHARE_TONES[k]]())),
    marks: (_ctx: Ctx, p): Mark[] => boxes(p).map((box): Mark => ({ box })),
  };
};

/** the bar of the chances, shared by everything that names it */
export const SHARE_BAR = shareBarOf();

// --- the fern with the main map turned (step tweak) ---

/** the part of the plane the fern stands in while the main map is turned: wide enough for the whole range of the slider */
export const TWEAK_WIN: Win = { x0: -3.9, y0: -0.2, x1: 5.6, y1: 10.9 };
// the cells of the bitmap keep the shape of the window, about 40 to a number of the plane
const TWEAK_CELLS = { cols: 380, rows: 444 };
/** how many points the fern has while its number moves, and when it has stopped; how long it must have stood still to be drawn in full, in milliseconds */
export const TWEAK_COARSE = 9000;
const SETTLE_MS = 160;
const KEPT = 6;

type TweakProps = BoxProps | "turn";

export type Tweaked = {
  item: CustomItem<TweakProps>;
  /** works out the full picture for a turn, once: what a step names a step ahead */
  warm: (turn: number) => void;
  /** how many pictures have been worked out, coarse and full, and how many frames laid one over the canvas */
  stats: () => { coarse: number; full: number; drawn: number };
  /** the page asks to be told when a picture that was drawn coarse has been worked out in full, so it can draw it again */
  onFull: (listener: () => void) => () => void;
};

/** the maps of the fern with the main one turned by `turn` degrees */
export const fernWith = (turn: number): Map2[] => FERN.map((m, k) => (k === 1 ? { ...m, ...mainAt(turn) } : m));

/**
 * the fern drawn from the game with the main map turned by `turn` degrees, the same seed at every turn, so a point moves smoothly as the turn does. while the turn changes the
 * fern is drawn from `TWEAK_COARSE` points, quick; once it has not changed since the last frame, or for `SETTLE_MS`, it is drawn in full (`FERN_POINTS`) and kept
 */
export function tweakedFern(o: { clock?: () => number } = {}): Tweaked {
  const clock = o.clock ?? (() => Date.now());
  const counts = { coarse: 0, full: 0, drawn: 0 };
  const kept = new Map<string, CanvasImageSource>();
  const listeners = new Set<() => void>();
  let [lastKey, changedAt] = ["", 0];
  let pending: ReturnType<typeof setTimeout> | undefined;
  // the canvas of the coarse picture is made once and drawn into again: a canvas is not made on every frame of a moving number
  let scratch: HTMLCanvasElement | null = null;
  const [ww, wh] = [TWEAK_WIN.x1 - TWEAK_WIN.x0, TWEAK_WIN.y1 - TWEAK_WIN.y0];
  const canvas = (): HTMLCanvasElement | null => {
    if (typeof document === "undefined") return null;
    const made = document.createElement("canvas");
    [made.width, made.height] = [TWEAK_CELLS.cols, TWEAK_CELLS.rows];
    return made;
  };

  /** a bitmap of the fern for a turn from this many points, drawn on the canvas given or on a new one */
  const paint = (turn: number, points: number, dot: number, into?: HTMLCanvasElement | null): HTMLCanvasElement | null => {
    const surface = into ?? canvas();
    const c = surface?.getContext("2d");
    if (!surface || !c) return null;
    c.clearRect(0, 0, TWEAK_CELLS.cols, TWEAK_CELLS.rows);
    c.fillStyle = toned(ROLE_TONES.one());
    const game = playGame(fernWith(turn), { throws: points + FIRST_DROPPED, seed: FERN_SEED, startx: 0, starty: 0 });
    for (let i = FIRST_DROPPED + 1; i < game.xs.length; i += 1) {
      c.fillRect(Math.floor(((game.xs[i] - TWEAK_WIN.x0) / ww) * TWEAK_CELLS.cols), Math.floor((1 - (game.ys[i] - TWEAK_WIN.y0) / wh) * TWEAK_CELLS.rows), dot, dot);
    }
    return surface;
  };
  const keyOf = (turn: number): string => `${turn.toFixed(2)}|${toned(ROLE_TONES.one())}`;
  const warm = (turn: number): void => {
    const key = keyOf(turn);
    if (kept.has(key)) return;
    const full = paint(turn, FERN_POINTS, 1);
    if (!full) return;
    counts.full += 1;
    kept.set(key, full);
    if (kept.size > KEPT) kept.delete(kept.keys().next().value as string);
  };
  const item: CustomItem<TweakProps> = {
    kind: "custom",
    props: ["x0", "y0", "x1", "turn"],
    under: true,
    draw: ({ pen, st }: Ctx, p) => {
      const key = keyOf(p.turn);
      const now = clock();
      const still = key === lastKey;
      if (!still) [lastKey, changedAt] = [key, now];
      let image = kept.get(key) ?? null;
      if (image) {
        kept.delete(key);
        kept.set(key, image);
      } else if (still || now - changedAt >= SETTLE_MS) {
        warm(p.turn);
        image = kept.get(key) ?? null;
      } else {
        scratch ??= canvas();
        image = paint(p.turn, TWEAK_COARSE, 2, scratch);
        if (image) counts.coarse += 1;
        // a picture drawn coarse is worked out in full once the number has stood still, and the page is told so it can draw it again
        if (pending) clearTimeout(pending);
        pending = setTimeout(() => {
          pending = undefined;
          if (key !== lastKey || kept.has(key)) return;
          warm(p.turn);
          listeners.forEach((listener) => listener());
        }, SETTLE_MS);
      }
      if (!image) return;
      const at = placeOf(TWEAK_WIN)(p);
      const [left, bottom] = at([TWEAK_WIN.x0, TWEAK_WIN.y0]);
      const [right, top] = at([TWEAK_WIN.x1, TWEAK_WIN.y1]);
      pen.ctx.imageSmoothingEnabled = true;
      if (typeof pen.ctx.drawImage === "function") pen.ctx.drawImage(image, st.px(left), st.py(top), st.px(right) - st.px(left), st.py(bottom) - st.py(top));
      counts.drawn += 1;
    },
    marks: ({ st }: Ctx, p): Mark[] => [outlineOf(TWEAK_WIN, p, st.unit)],
  };
  return {
    item,
    warm,
    stats: () => ({ ...counts }),
    onFull: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** the fern of the step tweak, shared by everything that names it: one item with one cache */
export const TWEAKED = tweakedFern();

// --- the other figures (step others) ---

export type Figure = {
  key: string;
  maps: Map2[];
  win: Win;
  /** the points of the figure, their data worked out a step ahead, and the unit square outlined where it stands */
  cloud: ReturnType<typeof cloudOf>;
  data: Lazy<Cloud>;
  square: CustomItem<BoxProps | "w">;
  /** the image of the unit square under each map, in its tone */
  images: CustomItem<BoxProps | "w">[];
  tones: Tone[];
};

/** the tones of the images of the square, one for each map of a figure, so the maps are told apart by colour; the number of each is written beside its image too */
export const IMAGE_TONES: Tone[] = ["two", "sky", "ink", "muted"];
/** the presets of the experiment under the story that this step shows, in the order of the choice */
export const FIGURE_KEYS = ["Heighway dragon", "Levy C curve", "Barnsley tree"] as const;
const FIGURE_THROWS = 30000;
const FIGURE_SIDE = 320;
const MARGIN = 0.06;

/** the part of the plane a figure and the images of the unit square under its maps stand in: their frame, with a margin */
function windowOf(maps: Map2[]): Win {
  const game = playGame(maps, { throws: 4000, seed: 1, startx: 0, starty: 0 });
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = FIRST_DROPPED + 1; i < game.xs.length; i += 1) {
    xs.push(game.xs[i]);
    ys.push(game.ys[i]);
  }
  for (const m of maps) {
    for (const corner of SQUARE) {
      const [x, y] = applyAffine(m, corner);
      xs.push(x);
      ys.push(y);
    }
  }
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const [mx, my] = [(x1 - x0) * MARGIN, (y1 - y0) * MARGIN];
  return { x0: x0 - mx, y0: y0 - my, x1: x1 + mx, y1: y1 + my };
}

export const FIGURES: Figure[] = FIGURE_KEYS.map((key): Figure => {
  const maps = IFS_PRESETS[key];
  const win = windowOf(maps);
  const rows = Math.round((FIGURE_SIDE * (win.y1 - win.y0)) / (win.x1 - win.x0));
  const data = lazyOf(() => playGame(maps, { throws: FIGURE_THROWS, seed: 2, startx: 0, starty: 0 }));
  const tones = maps.map((_, k) => IMAGE_TONES[k]);
  const images = maps.map((map, k) => imageOf({ win, map, shape: SQUARE, grid: 0, fill: true, colour: ROLE_TONES[tones[k]], weight: 2 }));
  const square = imageOf({ win, map: IDENTITY, shape: SQUARE, grid: 0, fill: false, colour: ROLE_TONES.muted, weight: 1.5 });
  return { key, maps, win, cloud: cloudOf({ win, cols: FIGURE_SIDE, rows, dot: 2, from: FIRST_DROPPED + 1, tones: [ROLE_TONES.one], byMode: false, data, smooth: true }), data, square, images, tones };
});

// --- the cells that count the dimension (step dim) ---

/** the range of the plane the grid over the triangle stands in, and the one over the fern */
export const TRIANGLE_RANGE = { xMin: 0, xMax: 1, yMin: 0, yMax: TRIANGLE[2][1] };
export const FERN_RANGE = { xMin: FERN_WIN.x0, xMax: FERN_WIN.x1, yMin: FERN_WIN.y0, yMax: FERN_WIN.y1 };
/** the side of a cell in the picture of each figure, in numbers of the plane */
export const TRIANGLE_SIDE = 1 / 16;
export const FERN_SIDE = 0.5;

/** whether a cell holds a point of a game: the cells of each side that hold one are worked out once, from the points */
function hitOf(range: { xMin: number; yMin: number }, played: () => Cloud, from: number): Hit {
  const known = new Map<string, Set<number>>();
  return (x0, y0, x1) => {
    const size = x1 - x0;
    const key = size.toPrecision(9);
    let held = known.get(key);
    if (!held) {
      held = new Set<number>();
      const game = played();
      const stride = 100000;
      for (let i = from; i < game.xs.length; i += 1) held.add(Math.floor((game.ys[i] - range.yMin) / size) * stride + Math.floor((game.xs[i] - range.xMin) / size));
      known.set(key, held);
    }
    return held.has(Math.round((y0 - range.yMin) / size) * 100000 + Math.round((x0 - range.xMin) / size));
  };
}

export const triangleCells = counterOf(TRIANGLE_RANGE, hitOf(TRIANGLE_RANGE, TRI_GAME, FIRST_DROPPED + 1));
export const fernCells = counterOf(FERN_RANGE, hitOf(FERN_RANGE, FERN_GAME, FIRST_DROPPED + 1));

/** the dimension a game's points give by counting cells: the number of the readout of the experiment, the first points of the game left out */
const DIMENSIONS = new WeakMap<object, number>();
export const cellsDimension = (game: () => Cloud): number => {
  // worked out once for a game: a number that follows the picture is read on every frame
  const known = DIMENSIONS.get(game);
  if (known !== undefined) return known;
  const played = game();
  const from = FIRST_DROPPED + 1;
  const found = boxDim(played.xs.slice(from), played.ys.slice(from), played.xs.length - from) ?? 0;
  DIMENSIONS.set(game, found);
  return found;
};

// --- the table of the four maps of the fern, with the rows it keeps ---

const WIDEST_GAP = 2.5;
const ROW_PITCH = 2.3;
// how far the frame of a row stands off the numbers, in gaps of a name, and the share of that room the frame takes: the rest is the clear space of the area's edge
const FRAME_OFF = 1.5;
const FRAME_SHARE = 0.8;

export type FernTable = Table & {
  /** the names of the numbers that give the row, `rows[row]` holds one box for each block of the table */
  numbers: string[];
};

/**
 * the six numbers and the chance of each of the four maps of the fern, one map to a row, each row with its number in front, the numbers set under their letters. on a wide stage all
 * four rows stand in one block; on a phone there are two blocks, one under the other, and `show` names the rows that stand there: the others are left out (`hide`), so the rows that
 * matter have the room. the numbers are read from the maps, never typed. `tones` gives the number of a row a colour
 */
export function fernTable(s: Sheet, area: Box, o: { show?: readonly number[]; solo?: boolean; tones?: Partial<Record<number, Tone>> } = {}): FernTable {
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  const widths = COLUMN_HEADS.map((_, j) => Math.max(...FERN.map((m) => numberWidth(s, cellText(m, j)))));
  const blocks = s.narrow ? [[0, 1, 2, 3], [4, 5, 6]] : [[0, 1, 2, 3, 4, 5, 6]];
  const slots = FERN.map((_, i) => (s.narrow && o.show ? o.show.indexOf(i) : i));
  const laid = Math.max(1, slots.filter((k) => k >= 0).length);
  // the number of a row stands before the row on a wide stage; a phone has no room for it, and a row is told there by the tone of its frame and the number beside the fern
  const lead = s.narrow ? 0 : numberWidth(s, "1") + gap * 2;
  const sum = (cols: number[]): number => cols.reduce((a, j) => a + widths[j], 0);
  // the frame of a row stands this far off its numbers, so a number never lies on the line; the frame stays inside the area, so the table stands in what is left of it
  const pad = gap * FRAME_OFF;
  const [x0, x1] = [area.x0 + pad, area.x1 - pad];
  const widest = Math.max(...blocks.map(sum)) + lead;
  const between = Math.min(Math.max(0, x1 - x0 - widest) / (Math.max(...blocks.map((b) => b.length)) - 1), WIDEST_GAP * num);
  const pitch = Math.min(ROW_PITCH * num, (area.y1 - area.y0) / (blocks.length * (laid + 1)));
  const high = blocks.length * (laid + 1) * pitch;
  const colX: number[] = [];
  const cells: string[][] = FERN.map(() => []);
  const rows: Box[][] = FERN.map(() => []);
  const heads: string[] = [];
  const numbers: string[] = [];
  const solo = o.solo === true;
  blocks.forEach((cols, b) => {
    const total = lead + sum(cols) + between * (cols.length - 1);
    const left = (x0 + x1) / 2 - total / 2;
    const top = (area.y0 + area.y1) / 2 + high / 2 - b * (laid + 1) * pitch - pitch / 2;
    // the number of a row stands before its first block only (a phone has the same rows in two blocks, and the number of each is told by its place); it is made first, so a phone and a wide stage make the items in one order
    if (b === 0) {
      FERN.forEach((_, i) => {
        const y = top - pitch * (Math.max(0, slots[i]) + 1);
        numbers.push(s.num(left + lead - gap * 2, y, i + 1, { align: "right", whole: true, tone: o.tones?.[i] ?? "ink", hide: s.narrow || slots[i] < 0, solo }));
      });
    }
    cols.forEach((j, at) => {
      colX[j] = left + lead + cols.slice(0, at + 1).reduce((a, c) => a + widths[c], 0) + between * at;
      heads.push(s.lit(colX[j], top, COLUMN_HEADS[j], { align: "right", tone: "muted", solo }));
      FERN.forEach((m, i) => {
        const y = top - pitch * (Math.max(0, slots[i]) + 1);
        const own = { align: "right" as const, hide: slots[i] < 0, solo };
        cells[i][j] = j === COLUMN_HEADS.length - 1 ? s.num(colX[j], y, Math.round(m.p * 100), { ...own, whole: true, unit: "%" }) : s.num(colX[j], y, m[COLUMN_HEADS[j] as "a"], { ...own, fixed: 2 });
      });
    });
    FERN.forEach((_, i) => {
      const y = top - pitch * (Math.max(0, slots[i]) + 1);
      rows[i].push({ x0: left - pad * FRAME_SHARE, y0: y - pitch / 2, x1: colX[cols[cols.length - 1]] + pad * FRAME_SHARE, y1: y + pitch / 2 });
    });
  });
  return { cells, heads, rows, pitch, numbers };
}

/** a frame round each block of a row of the table, in a tone: a phone has two blocks to a row and a wide stage one, so the second frame of a wide row is the first one left unseen */
export function frameRow(s: Sheet, table: FernTable, row: number, tone: Tone): string[] {
  return WIDE_TO.map((block) => {
    const box = table.rows[row][block] ?? table.rows[row][0];
    return s.frame(box.x0, box.y0, box.x1, box.y1, { tone, weight: 2, off: table.rows[row][block] === undefined });
  });
}
