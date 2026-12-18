import { PLAY_MOST } from "@/scenes/fractals/ifsActs";
import { PER_LEVEL, cloudOf, imageOf, piecesOf } from "@/scenes/fractals/ifsKit";
import type { Win } from "@/scenes/fractals/ifsKit";
import { frameBox } from "@/scenes/stage/frames";
import type { Frame } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { fitFigure, heightOf, nameGap, widthOf } from "@/scenes/stage/measure";
import { fixedTo } from "@/scenes/stage/plain";
import { lazyOf } from "@/scenes/stage/prepare";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Base, Box, Sheet } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";
import { FERN, FERN_POINTS, FIRST_DROPPED, SIERPINSKI, TRIANGLE, applyAffine, playGame } from "@/systems/ifs";
import type { Map2 } from "@/systems/ifs";

/**
 * the parts of the page on iterated function systems that both halves of the chapter use: the windows of the plane, the shapes a figure may start from, the played games
 * (each worked out once, a step ahead of the reader), the Sierpinski triangle with its three copies, the fern drawn from its 90 000 points, the table of the numbers of the maps,
 * and a counter with its head. the second half of the chapter (`ifsB.ts`) takes them from here
 */

export type Where = { wide: Frame; narrow: Frame };
/** the box a frame of the field gives on this sheet's stage */
export const boxOf = (s: Sheet, where: Where): Box => frameBox(s.narrow, s.narrow ? where.narrow : where.wide);

/** the part of the plane that the triangle of Sierpinski stands in, with a margin; the unit square with a margin; the fern; the plane a game from a far start is played in */
export const TRI_WIN: Win = { x0: -0.06, y0: -0.06, x1: 1.06, y1: 0.93 };
export const PLANE_WIN: Win = { x0: -0.04, y0: -0.04, x1: 1.04, y1: 1.04 };
export const FERN_WIN: Win = { x0: -2.8, y0: -0.2, x1: 2.8, y1: 10.2 };
export const FAR_WIN: Win = { x0: -0.1, y0: -0.1, x1: 1.75, y1: 1.3 };
/** the part of the plane the picture of the game of the step `game` shows: the triangle with room round its corners for their numbers */
export const GAME_WIN: Win = { x0: -0.14, y0: -0.14, x1: 1.14, y1: 1.06 };

/** the shapes a figure may start from, in the unit square: a square, a circle, and the letter F (a polygon with no hole, so it is told from the others by its corners) */
export const SQUARE: Point[] = [[0, 0], [1, 0], [1, 1], [0, 1]];
export const CIRCLE: Point[] = Array.from({ length: 24 }, (_, k): Point => [0.5 + 0.5 * Math.cos((2 * Math.PI * k) / 24), 0.5 + 0.5 * Math.sin((2 * Math.PI * k) / 24)]);
export const LETTER: Point[] = [[0.15, 0.05], [0.37, 0.05], [0.37, 0.4], [0.65, 0.4], [0.65, 0.58], [0.37, 0.58], [0.37, 0.77], [0.85, 0.77], [0.85, 0.95], [0.15, 0.95]];
export const START_SHAPES: Point[][] = [SQUARE, CIRCLE, LETTER];

/** the level of pieces the triangle of Sierpinski is drawn at when it stands for the figure the maps lead to */
export const DEEP_LEVEL = 6;

// --- the games, worked out once ---

/** the seed and the start of the game of the steps game, play and address; of the game from a far start (step why); and of the game that draws the fern */
export const GAME_SEED = 11;
export const GAME_START: Point = [0.62, 0.18];
export const FAR_SEED = 5;
export const FAR_START: Point = [1.55, 1.15];
export const FERN_SEED = 3;
export const FAR_THROWS = 6000;
/** how many points of the far game the step why draws after the first 20 */
export const FAR_SHOWN = 5000;
/** how many points of the game the step address draws */
export const ADDRESS_SHOWN = 8000;

export const TRI_GAME = lazyOf(() => playGame(SIERPINSKI, { throws: PLAY_MOST, seed: GAME_SEED, startx: GAME_START[0], starty: GAME_START[1] }));
export const FAR_GAME = lazyOf(() => playGame(SIERPINSKI, { throws: FAR_THROWS, seed: FAR_SEED, startx: FAR_START[0], starty: FAR_START[1] }));
export const FERN_GAME = lazyOf(() => playGame(FERN, { throws: FERN_POINTS + FIRST_DROPPED, seed: FERN_SEED, startx: 0, starty: 0 }));

/** the clouds of points of the page, each with the bitmap it keeps */
const ONE_TONE = [ROLE_TONES.one];
export const FERN_CLOUD = cloudOf({ win: FERN_WIN, cols: 270, rows: 500, dot: 1, from: FIRST_DROPPED + 1, tones: ONE_TONE, byMode: false, data: FERN_GAME, smooth: true });
/** under this many points a point of the step play is drawn this many cells wide: on a phone a cell is under a pixel, and 100 points of two cells would not be seen */
export const FEW_POINTS = { below: 1000, dot: 6 };
export const PLAY_CLOUD = cloudOf({ win: TRI_WIN, cols: 450, rows: 400, dot: 2, from: 1, tones: ONE_TONE, byMode: false, data: TRI_GAME, few: FEW_POINTS });
export const FAR_CLOUD = cloudOf({ win: FAR_WIN, cols: 460, rows: 348, dot: 2, from: FIRST_DROPPED + 1, tones: ONE_TONE, byMode: false, data: FAR_GAME });
export const ADDRESS_CLOUD = cloudOf({ win: TRI_WIN, cols: 450, rows: 400, dot: 2, from: FIRST_DROPPED + 1, tones: [ROLE_TONES.one, ROLE_TONES.two, ROLE_TONES.sky], byMode: true, data: TRI_GAME });

// --- where a window of the plane stands in a box ---

export type Placing = { box: Box; scale: number; props: { x0: number; y0: number; x1: number }; at: (q: Point) => Point };

/** the largest figure of the window that stands in an area, centred in it: its box, the stage length of a unit of the plane, the three values an item of the window takes, and the place of a point of the plane */
export function windowIn(area: Box, win: Win): Placing {
  const box = fitFigure(area, (win.y1 - win.y0) / (win.x1 - win.x0));
  const scale = (box.x1 - box.x0) / (win.x1 - win.x0);
  return { box, scale, props: { x0: box.x0, y0: box.y0, x1: box.x1 }, at: ([u, v]) => [box.x0 + (u - win.x0) * scale, box.y0 + (v - win.y0) * scale] };
}

// --- the triangle of Sierpinski with its copies ---

/** the centre of each of the three copies of the triangle of Sierpinski: the middle of the corners of its image under the map, which is the middle of the empty triangle of the copy */
export const COPY_CENTRES: Point[] = SIERPINSKI.map((m): Point => {
  const corners = TRIANGLE.map((c) => applyAffine(m, c));
  return [(corners[0][0] + corners[1][0] + corners[2][0]) / 3, (corners[0][1] + corners[1][1] + corners[2][1]) / 3];
});

/** the figure the three maps lead to: the triangle cut into the pieces of a deep level, the same item on every step that names it */
export const TRIANGLE_ITEM = piecesOf({ win: TRI_WIN, maps: SIERPINSKI, shape: TRIANGLE, colour: ROLE_TONES.one, alpha: 0.75, weight: 1 });
/** the outline of the image of the triangle under each map */
export const COPY_ITEMS = SIERPINSKI.map((map) => imageOf({ win: TRI_WIN, map, shape: TRIANGLE, grid: 0, fill: false, colour: ROLE_TONES.two, weight: 2 }));

/** the triangle of Sierpinski in a placing, as the one item `triangle` that stays where it stands from step to step */
export function sierpinskiIn(s: Sheet, placing: Placing, o: Base = {}): string {
  return s.use("triangle", TRIANGLE_ITEM, { ...placing.props, lv: DEEP_LEVEL * PER_LEVEL }, o);
}

/** the three copies of the triangle outlined in the tone of a part, each with its number at its centre (the same look as the copies of chapter 1); the names of the outlines and of the numbers */
export function copiesOn(s: Sheet, placing: Placing, o: Base = {}): { outlines: string[]; numbers: string[] } {
  const outlines = COPY_ITEMS.map((item, k) => s.own(`copy${k}`, item, { ...placing.props, w: 1 }, o));
  const numbers = COPY_CENTRES.map((centre, k) => s.num(...placing.at(centre), k + 1, { whole: true, tone: "two", ...o }));
  return { outlines, numbers };
}

// --- the fern ---

/** the fern drawn from its points, the same item on every step that names it: its box and the name of the item */
export function fernIn(s: Sheet, area: Box, o: Base & { points?: number } = {}): { name: string; placing: Placing } {
  const placing = windowIn(area, FERN_WIN);
  const { points, ...base } = o;
  s.need(FERN_GAME);
  return { name: s.use("fern_cloud", FERN_CLOUD.item, { ...placing.props, h: (points ?? FERN_POINTS) / 100, mode: 0 }, base), placing };
}

// --- the table of the numbers of the maps ---

/** the letters that head the columns of the table, and the number of a column that is the chance */
export const COLUMN_HEADS = ["a", "b", "c", "d", "e", "f", "p"] as const;
/** how wide a written number is on this sheet's stage: the pictures set text in a monospace font, so every character, the sign and the decimal sign too, is as wide as a digit */
export const numberWidth = (s: Sheet, text: string): number => widthOf(s, text, "number");

/** the most a gap between two columns of the table is, in heights of a number */
const WIDEST_GAP = 2.5;
// the room between two rows of the table, in heights of a number
const ROW_PITCH = 2.3;

export type Table = {
  /** the names of the numbers: `cells[row][column]`, the column of the chance last */
  cells: string[][];
  /** the names of the letters over the columns */
  heads: string[];
  /** the boxes of each row: one on a wide stage, from its first number to its last, and two on a phone, where the table is in two blocks (the four numbers of the shape of the map over the three of the shift and the chance) */
  rows: Box[][];
  pitch: number;
};

/** a number of a map, written with two digits after the decimal sign of the language of the page, and the chance in whole percent */
export const cellText = (m: Map2, column: number): string => (column === COLUMN_HEADS.length - 1 ? `${Math.round(m.p * 100)} %` : fixedTo(m[COLUMN_HEADS[column] as "a"], 2));

/**
 * the six numbers of each map and its chance, one map to a row, the numbers set under their letters: each column is as wide as its widest number and the columns share
 * out what room the box has, so on a phone the numbers do not touch. the numbers are read from the maps, never typed. the table is centred in its area
 */
export function mapsTable(s: Sheet, area: Box, maps: readonly Map2[], o: Base = {}): Table {
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  const widths = COLUMN_HEADS.map((_, j) => Math.max(...maps.map((m) => numberWidth(s, cellText(m, j)))));
  // six numbers and a chance in a row do not fit the width of a phone at the size of a number, so on a phone they stand in two blocks one under the other
  const blocks = s.narrow ? [[0, 1, 2, 3], [4, 5, 6]] : [[0, 1, 2, 3, 4, 5, 6]];
  const sum = (cols: number[]): number => cols.reduce((a, j) => a + widths[j], 0);
  const widest = Math.max(...blocks.map(sum));
  const between = Math.min(Math.max(0, area.x1 - area.x0 - widest) / (Math.max(...blocks.map((b) => b.length)) - 1), WIDEST_GAP * num);
  const pitch = Math.min(ROW_PITCH * num, (area.y1 - area.y0) / (blocks.length * (maps.length + 1)));
  const high = blocks.length * (maps.length + 1) * pitch;
  const colX: number[] = [];
  const cells: string[][] = maps.map(() => []);
  const rows: Box[][] = maps.map(() => []);
  const heads: string[] = [];
  blocks.forEach((cols, b) => {
    const total = sum(cols) + between * (cols.length - 1);
    const left = (area.x0 + area.x1) / 2 - total / 2;
    const top = (area.y0 + area.y1) / 2 + high / 2 - b * (maps.length + 1) * pitch - pitch / 2;
    cols.forEach((j, at) => {
      colX[j] = left + cols.slice(0, at + 1).reduce((a, c) => a + widths[c], 0) + between * at;
      heads.push(s.lit(colX[j], top, COLUMN_HEADS[j], { align: "right", tone: "muted", ...o }));
      maps.forEach((m, i) => {
        const y = top - pitch * (i + 1);
        cells[i][j] = j === COLUMN_HEADS.length - 1 ? s.num(colX[j], y, Math.round(m.p * 100), { align: "right", whole: true, unit: "%", ...o }) : s.num(colX[j], y, m[COLUMN_HEADS[j] as "a"], { align: "right", fixed: 2, ...o });
      });
    });
    maps.forEach((_, i) => rows[i].push({ x0: colX[cols[0]] - widths[cols[0]] - gap, y0: top - pitch * (i + 1) - pitch / 2, x1: colX[cols[cols.length - 1]] + gap, y1: top - pitch * (i + 1) + pitch / 2 }));
  });
  return { cells, heads, rows, pitch };
}

// --- a counter with its head ---

/** a live number with its head over it, at the left of an area from its top: the head is a word of the page, the number follows the picture through a link */
export function counterIn(s: Sheet, area: Box, head: string, start: number, follow: (read: Read<Items>) => number, o: { digits?: number } = {}): string {
  const [lab, num, gap] = [heightOf(s, "label"), heightOf(s, "number"), nameGap(s)];
  s.label(head, area.x0, area.y1 - lab / 2, { align: "left" });
  const value = s.num(area.x0, area.y1 - lab - gap - num / 2, start, { align: "left", whole: o.digits === undefined, digits: o.digits, solo: true });
  s.link(value, "value", follow);
  return value;
}
