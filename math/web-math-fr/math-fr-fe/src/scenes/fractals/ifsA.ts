import { ACT_RANGE } from "@/scenes/fractals/ifsActs";
import { PER_LEVEL, POINTS_PER_UNIT, attractorOf, dieOf, earlyOf, imageOf, piecesOf, throwsOf } from "@/scenes/fractals/ifsKit";
import {
  ADDRESS_CLOUD,
  ADDRESS_SHOWN,
  COPY_CENTRES,
  FAR_CLOUD,
  FAR_GAME,
  FAR_SHOWN,
  FAR_WIN,
  GAME_WIN,
  PLAY_CLOUD,
  PLANE_WIN,
  START_SHAPES,
  TRI_GAME,
  TRI_WIN,
  boxOf,
  copiesOn,
  counterIn,
  fernIn,
  mapsTable,
  sierpinskiIn,
  windowIn,
} from "@/scenes/fractals/ifsParts";
import type { Where } from "@/scenes/fractals/ifsParts";
import { heightOf, nameGap, widthOf } from "@/scenes/stage/measure";
import type { Point } from "@/scenes/stage/geometry";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { ENTER_AFTER } from "@/scenes/stage/sheet";
import type { Plan, Sheet } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";
import { FERN, FIRST_DROPPED, IDENTITY, SIERPINSKI, TRIANGLE, applyAffine, distancesUnder } from "@/systems/ifs";

/**
 * steps 1 to 11 of the page on iterated function systems (ask, copies, move, apply, any, shrink, attractor, game, play, why, address): the fern and the table of its four maps,
 * the triangle of Sierpinski as three copies and three maps, the maps applied again and again to a square, a circle and a letter, the two points the maps bring together, the
 * figure that the maps do not change, and the game of chance that draws the same figure with one point. the picture of a game is the one of `playGame` with a seed, the same
 * at every opening of the page, and the points of a game are kept as a bitmap that grows (see `cloudOf`). the shared things (the triangle, the fern, the table, the
 * counter) are in `ifsParts.ts`, which the second half of the chapter uses too
 */

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const [WHOLE, HEAD_ROOM] = [0.001, 1];

// the room of the picture and of what stands beside it (under it on a phone), in percent of the field
const BESIDE: Where = { wide: [64, 98, 8, 92], narrow: [4, 96, 68, 99] };

// --- step 1, ask: the fern from its points and the table of the numbers of its four maps ---

// on a phone the table takes only the width its numbers need, so the fern has the rest: as tall as the room allows
const FERN_AREA: Where = { wide: [4, 34, 4, 96], narrow: [1, 27, 2, 98] };
const TABLE_AREA: Where = { wide: [38, 98, 12, 88], narrow: [28, 99, 3, 97] };

function ask(s: Sheet): string[] {
  const { name } = fernIn(s, boxOf(s, FERN_AREA));
  mapsTable(s, boxOf(s, TABLE_AREA), FERN);
  return [name];
}

// --- step 2, copies: the triangle of Sierpinski with its three copies outlined and numbered ---

const COPIES_AREA: Where = { wide: [10, 90, 4, 96], narrow: [4, 96, 4, 94] };

function copies(s: Sheet): string[] {
  const placing = windowIn(boxOf(s, COPIES_AREA), TRI_WIN);
  const triangle = sierpinskiIn(s, placing);
  copiesOn(s, placing);
  return [triangle];
}

// --- step 3, move: the plane with its grid squeezed by each map in turn ---

const PLANE_AREA: Where = { wide: [3, 58, 4, 96], narrow: [4, 96, 1.5, 66] };
const LIST_AREA: Where = { wide: [62, 98, 8, 92], narrow: [4, 96, 68, 99] };
// the lines of the grid across the plane
const GRID = 4;
// the cell of the grid whose image each map's number stands in: the centre of the cell of the third column and the third row
const NUMBER_CELL: Point = [0.375, 0.375];
// when each map is applied, in seconds into the step, how long the plane takes to be squeezed, and how long after the squeeze starts the arrow and the number come
const MAP_AT = [ENTER_AFTER + 0.4, ENTER_AFTER + 2.4, ENTER_AFTER + 4.4];
const SQUEEZE_OVER = 1.2;
const SIGN_AFTER = 0.7;
// how far along the way from the whole to a copy the arrow goes
const ARROW_REACH = 0.4;
const MAP_WORDS = ["map.one", "map.two", "map.three"];
// the room between two labels one under another, in stage units: the clear space the layout keeps between two labels, with the margin of their plates
const LABEL_ROOM = 5;

const PLANE_GRID = imageOf({ win: PLANE_WIN, map: IDENTITY, shape: [], grid: GRID, fill: false, colour: ROLE_TONES.muted, weight: 1 });
const WHOLE_TRIANGLE = piecesOf({ win: PLANE_WIN, maps: SIERPINSKI, shape: TRIANGLE, colour: ROLE_TONES.one, alpha: 0.75, weight: 1 });
const SQUEEZED = SIERPINSKI.map((map) => imageOf({ win: PLANE_WIN, map, shape: TRIANGLE, grid: GRID, fill: true, colour: ROLE_TONES.two, weight: 2 }));
// the middle of the whole triangle, where each arrow starts
const WHOLE_CENTRE: Point = [0.5, 0.866 / 3];

function move(s: Sheet): string[] {
  const placing = windowIn(boxOf(s, PLANE_AREA), PLANE_WIN);
  s.own("plane_grid", PLANE_GRID, { ...placing.props, w: 0 });
  const whole = s.own("whole", WHOLE_TRIANGLE, { ...placing.props, lv: 0 });
  const lab = heightOf(s, "label");
  const list = boxOf(s, LIST_AREA);
  SQUEEZED.forEach((item, k) => {
    const image = s.own(`squeezed${k}`, item, { ...placing.props, w: 0 }, { off: true });
    s.cue(image, "alpha", 1, MAP_AT[k], 0.3);
    s.cue(image, "w", 1, MAP_AT[k], SQUEEZE_OVER);
    const [from, centre] = [placing.at(WHOLE_CENTRE), placing.at(COPY_CENTRES[k])];
    s.arrow(from[0], from[1], from[0] + (centre[0] - from[0]) * ARROW_REACH, from[1] + (centre[1] - from[1]) * ARROW_REACH, { tone: "two", at: MAP_AT[k] + SIGN_AFTER });
    const [nx, ny] = placing.at(applyAffine(SIERPINSKI[k], NUMBER_CELL));
    s.num(nx, ny, k + 1, { whole: true, tone: "ink", at: MAP_AT[k] + SIGN_AFTER });
    // on a wide stage the three names stand in a column beside the plane, on a phone in a column under it, one under another
    const row = (s.narrow ? list.y1 - lab / 2 : (list.y0 + list.y1) / 2 + lab) - k * (lab + LABEL_ROOM);
    s.label(MAP_WORDS[k], list.x0, row, { align: "left", tone: "ink", at: MAP_AT[k] + SIGN_AFTER });
  });
  return [whole];
}

// --- steps 4 and 5, apply and any: all three maps applied to a start, again and again ---

const FIGURE_AREA: Where = { wide: [3, 58, 4, 96], narrow: [4, 96, 1.5, 66] };
const FIGURE_WEIGHT = 1;

const SQUARE_FIGURE = (shape: Point[]) => piecesOf({ win: PLANE_WIN, maps: SIERPINSKI, shape, colour: ROLE_TONES.one, alpha: 0.6, weight: FIGURE_WEIGHT });
const START_ITEMS = START_SHAPES.map(SQUARE_FIGURE);

/** the number of figures after this many presses: three to the power of the level the figure is drawn at */
const figuresAt = (lv: number): number => SIERPINSKI.length ** Math.max(0, Math.floor(lv / PER_LEVEL + WHOLE));
const levelOf = (item: string) => (read: Read<Items>): number => figuresAt(read.value(item, "lv"));

function apply(s: Sheet): string[] {
  const placing = windowIn(boxOf(s, FIGURE_AREA), PLANE_WIN);
  const figure = s.own("figure", START_ITEMS[0], { ...placing.props, lv: ACT_RANGE.apply.start * PER_LEVEL });
  s.act("apply", (v) => ({ [figure]: { lv: v * PER_LEVEL } }));
  const side = boxOf(s, BESIDE);
  counterIn(s, { ...side, y1: side.y1 - HEAD_ROOM }, "shapes.count", 1, levelOf(figure));
  return [figure];
}

function any(s: Sheet): string[] {
  const placing = windowIn(boxOf(s, FIGURE_AREA), PLANE_WIN);
  const figures = START_ITEMS.map((item, k) => s.own(`start${k}`, item, { ...placing.props, lv: ACT_RANGE.any.start * PER_LEVEL }, { off: true }));
  s.act("any", (v) => Object.fromEntries(figures.map((figure) => [figure, { lv: v * PER_LEVEL }])));
  // the chosen start is drawn and the others are not: the switch of the start crosses one over into the other
  s.act("anyShape", (v) => Object.fromEntries(figures.map((figure, k) => [figure, { alpha: clamp01(1 - Math.abs(v - k)) }])));
  const side = boxOf(s, BESIDE);
  counterIn(s, { ...side, y1: side.y1 - HEAD_ROOM }, "shapes.count", 1, levelOf(figures[0]));
  return figures;
}

// --- step 6, shrink: two far points and their images under one map ---

const SHRINK_AREA: Where = { wide: [6, 66, 4, 96], narrow: [3, 80, 6, 94] };
const TRIANGLE_OUTLINE = imageOf({ win: TRI_WIN, map: IDENTITY, shape: TRIANGLE, grid: 0, fill: false, colour: ROLE_TONES.muted, weight: 1 });
// the two points the step starts from: the left and the right corner, which the third map draws towards the top corner, and the map that does it
const SHRINK_START: [Point, Point] = [TRIANGLE[0], TRIANGLE[1]];
const SHRINK_MAP = SIERPINSKI[2];

/** the two points after this many steps of the map, and the distance between them (worked out from the points, not typed) */
export function pairAt(steps: number): { p: Point; q: Point; length: number } {
  let [p, q] = SHRINK_START;
  for (let k = 0; k < steps; k += 1) [p, q] = [applyAffine(SHRINK_MAP, p), applyAffine(SHRINK_MAP, q)];
  return { p, q, length: distancesUnder(SHRINK_MAP, SHRINK_START[0], SHRINK_START[1], steps)[steps] };
}

function shrink(s: Sheet): string[] {
  const placing = windowIn(boxOf(s, SHRINK_AREA), TRI_WIN);
  s.own("outline", TRIANGLE_OUTLINE, { ...placing.props, w: 0 });
  const gap = nameGap(s);
  const top = placing.at(TRIANGLE[2]);
  s.label(MAP_WORDS[2], top[0] + gap * 2, top[1] - gap, { align: "left", tone: "ink" });
  const rows = Array.from({ length: ACT_RANGE.shrink.max + 1 }, (_, k) => {
    const { p, q, length } = pairAt(k);
    const [a, b] = [placing.at(p), placing.at(q)];
    const line = s.seg(a[0], a[1], b[0], b[1], { tone: "ink", weight: 2, off: true });
    const dots = [s.dot(a[0], a[1], { tone: "two", off: true, trail: 0 }), s.dot(b[0], b[1], { tone: "sky", off: true, trail: 0 })];
    const number = s.num(b[0] + gap * 1.5, b[1], length, { align: "left", digits: 4, tone: "ink", off: true });
    return [line, ...dots, number];
  });
  s.act("shrink", (v) => Object.fromEntries(rows.flatMap((names, k) => names.map((name) => [name, { alpha: clamp01(v - k + 1) }]))));
  return rows.map((names) => names[0]);
}

// --- step 7, attractor: the three maps applied to the figure itself ---

const ATTRACTOR_AREA: Where = { wide: [6, 66, 4, 96], narrow: [4, 96, 2, 86] };
const ATTRACTOR_ITEM = attractorOf({ win: TRI_WIN, maps: SIERPINSKI, shape: TRIANGLE, level: 5, whole: ROLE_TONES.one, copy: ROLE_TONES.two });

function attractor(s: Sheet): string[] {
  const placing = windowIn(boxOf(s, ATTRACTOR_AREA), TRI_WIN);
  const figure = s.own("attractor", ATTRACTOR_ITEM, { ...placing.props, w: ACT_RANGE.attractor.start });
  s.act("attractor", (v) => ({ [figure]: { w: v } }));
  const [lab, gap] = [heightOf(s, "label"), nameGap(s)];
  const top = placing.at(TRIANGLE[2]);
  // the name stands beside the top corner on a wide stage and under the picture on a phone
  if (s.narrow) s.label("attractor.name", (placing.box.x0 + placing.box.x1) / 2, placing.box.y0 - gap - lab / 2, { align: "center", tone: "ink" });
  else s.label("attractor.name", placing.box.x1 + gap * 3 + widthOf(s, s.book.word("attractor.name"), "label") / 2, top[1], { align: "center", tone: "ink" });
  return [figure];
}

// --- step 8, game: one point, a die, and a jump half way to a corner ---

const GAME_AREA: Where = { wide: [3, 60, 4, 96], narrow: [4, 96, 1.5, 66] };
const DIE_AREA: Where = { wide: [66, 96, 20, 80], narrow: [4, 96, 68, 99] };
const DIE_SIDE = { wide: 12, narrow: 14 };
const CORNER_NUMBERS_OFF: Point[] = [[-1, -1], [1, -1], [0, 1]];
const faceAt = (n: number): number => (n >= 1 ? TRI_GAME().who[Math.min(n, TRI_GAME().who.length - 1)] + 1 : 0);
const GAME_OUTLINE = imageOf({ win: GAME_WIN, map: IDENTITY, shape: TRIANGLE, grid: 0, fill: false, colour: ROLE_TONES.muted, weight: 1 });
const THROWS_ITEM = throwsOf({ win: GAME_WIN, played: TRI_GAME, corners: TRIANGLE, trail: ROLE_TONES.one, jump: ROLE_TONES.two, rest: ROLE_TONES.muted, now: ROLE_TONES.two });
const DIE_ITEM = dieOf(ROLE_TONES.ink, faceAt);

function game(s: Sheet): string[] {
  const placing = windowIn(boxOf(s, GAME_AREA), GAME_WIN);
  s.need(TRI_GAME);
  s.own("game_outline", GAME_OUTLINE,{ ...placing.props, w: 0 });
  const throws = s.own("throws", THROWS_ITEM, { ...placing.props, n: ACT_RANGE.game.start });
  s.act("game", (v) => ({ [throws]: { n: v } }));
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  // the number of each corner stands outside it, away from the triangle
  TRIANGLE.forEach((corner, k) => {
    const [x, y] = placing.at(corner);
    const [dx, dy] = CORNER_NUMBERS_OFF[k];
    s.dot(x, y, { tone: "ink", trail: 0 });
    s.num(x + dx * (gap + num / 2), y + dy * (gap + num / 2), k + 1, { whole: true, tone: "ink" });
  });
  const area = boxOf(s, DIE_AREA);
  const side = s.narrow ? DIE_SIDE.narrow : DIE_SIDE.wide;
  const die = s.own("die", DIE_ITEM, { x: (area.x0 + area.x1) / 2, y: (area.y0 + area.y1) / 2, edge: side, n: ACT_RANGE.game.start });
  s.act("game", (v) => ({ [die]: { n: v } }));
  return [throws];
}

// --- step 9, play: many throws, the points kept as a bitmap ---

const PLAY_AREA: Where = { wide: [3, 60, 4, 96], narrow: [4, 96, 1.5, 66] };

function play(s: Sheet): string[] {
  const placing = windowIn(boxOf(s, PLAY_AREA), TRI_WIN);
  s.need(TRI_GAME);
  const cloud = s.use("play_cloud", PLAY_CLOUD.item, { ...placing.props, h: ACT_RANGE.play.start / POINTS_PER_UNIT, mode: 0 });
  s.act("play", (v) => ({ [cloud]: { h: v / POINTS_PER_UNIT } }));
  const side = boxOf(s, BESIDE);
  counterIn(s, { ...side, y1: side.y1 - HEAD_ROOM }, "points.count", ACT_RANGE.play.start, (read) => Math.round(read.value(cloud, "h") * POINTS_PER_UNIT));
  return [cloud];
}

// --- step 10, why: the first twenty throws from a far start, apart from the rest ---

const FAR_AREA: Where = { wide: [3, 62, 4, 96], narrow: [4, 96, 1.5, 70] };
const FAR_SIDE: Where = { wide: [66, 98, 8, 92], narrow: [4, 96, 72, 99] };
const EARLY_ITEM = earlyOf({ win: FAR_WIN, played: FAR_GAME, count: FIRST_DROPPED, colour: ROLE_TONES.sky, weight: 1.5 });

function why(s: Sheet): string[] {
  const placing = windowIn(boxOf(s, FAR_AREA), FAR_WIN);
  s.need(FAR_GAME);
  const cloud = s.own("far_cloud", FAR_CLOUD.item, { ...placing.props, h: FAR_SHOWN / POINTS_PER_UNIT, mode: 0 });
  const early = s.own("early", EARLY_ITEM, placing.props);
  // the head and the number of the first points, in the colour of the points they name
  const [lab, num, gap] = [heightOf(s, "label"), heightOf(s, "number"), nameGap(s)];
  const side = boxOf(s, FAR_SIDE);
  s.label("points.count", side.x0, side.y1 - lab / 2, { align: "left" });
  s.num(side.x0, side.y1 - lab - gap - num / 2, FIRST_DROPPED, { align: "left", whole: true, tone: "sky" });
  return [early, cloud];
}

// --- step 11, address: the points coloured by the last map thrown, or the one before it ---

const ADDRESS_AREA: Where = { wide: [3, 60, 4, 96], narrow: [4, 96, 1.5, 66] };
const LEGEND_TONES = ["one", "two", "sky"] as const;

function address(s: Sheet): string[] {
  const placing = windowIn(boxOf(s, ADDRESS_AREA), TRI_WIN);
  s.need(TRI_GAME);
  const cloud = s.own("address_cloud", ADDRESS_CLOUD.item, { ...placing.props, h: ADDRESS_SHOWN / POINTS_PER_UNIT, mode: ACT_RANGE.address.start });
  s.act("address", (v) => ({ [cloud]: { mode: v } }));
  // the number of each copy stands in the empty triangle at its middle, as the copies of step 2 do
  COPY_CENTRES.forEach((centre, k) => s.num(...placing.at(centre), k + 1, { whole: true, tone: "ink" }));
  // the key: a dot in the colour of each map with its number, one under another beside the picture and in a row under it
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  const side = boxOf(s, BESIDE);
  const step = s.narrow ? (side.x1 - side.x0) / LEGEND_TONES.length : 0;
  LEGEND_TONES.forEach((tone, k) => {
    const [x, y] = s.narrow ? [side.x0 + step * k + gap * 2, (side.y0 + side.y1) / 2] : [side.x0 + gap * 2, (side.y0 + side.y1) / 2 + (1 - k) * (num + gap * 3)];
    s.dot(x, y, { tone, size: 6, trail: 0 });
    s.num(x + gap * 3, y, k + 1, { whole: true, tone: "ink", align: "left" });
  });
  return [cloud];
}

export const FIRST_HALF_STEPS: Plan[] = [
  { id: "ask", layout: "pair", build: ask },
  { id: "copies", layout: "solo", build: copies },
  { id: "move", layout: "pair", build: move },
  { id: "apply", layout: "pair", acts: ["apply"], build: apply },
  { id: "any", layout: "pair", acts: ["any", "anyShape"], build: any },
  { id: "shrink", layout: "solo", acts: ["shrink"], build: shrink },
  { id: "attractor", layout: "pair", acts: ["attractor"], build: attractor },
  { id: "game", layout: "pair", acts: ["game"], build: game },
  { id: "play", layout: "pair", acts: ["play"], build: play },
  { id: "why", layout: "pair", build: why },
  { id: "address", layout: "pair", acts: ["address"], build: address },
];
