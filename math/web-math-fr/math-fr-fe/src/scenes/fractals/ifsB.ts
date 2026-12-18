import { ACT_RANGE_B, FERN_HUNDREDS, SECOND_START as ACT_START_B, generalMap, mainAt } from "@/scenes/fractals/ifsBActs";
import {
  BARNSLEY_SHARES,
  CHANCE_CLOUDS,
  CHANCE_DATA,
  CHANCE_POINTS,
  FERN_RANGE,
  FERN_SIDE,
  FIGURES,
  GENERAL_NUMBERS,
  GENERAL_WIN,
  GROW_CLOUD,
  IMAGE_CLOUDS,
  PARTS_CLOUD,
  PART_TONES,
  SHARE_BAR,
  SHARE_TONES,
  TRIANGLE_RANGE,
  TRIANGLE_SIDE,
  TWEAKED,
  TWEAK_WIN,
  cellsDimension,
  fernCells,
  fernTable,
  frameRow,
  generalOf,
  sharesAt,
  triangleCells,
} from "@/scenes/fractals/ifsBKit";
import type { FernTable } from "@/scenes/fractals/ifsBKit";
import { POINTS_PER_UNIT } from "@/scenes/fractals/ifsKit";
import type { Cloud } from "@/scenes/fractals/ifsKit";
import { COPY_ITEMS, FERN_GAME, FERN_WIN, SQUARE, TRI_GAME, TRI_WIN, boxOf, counterIn, fernIn, numberWidth, sierpinskiIn, windowIn } from "@/scenes/fractals/ifsParts";
import type { Placing, Where } from "@/scenes/fractals/ifsParts";
import type { Plan, Sheet, Tone } from "@/scenes/fractals/ifsSheet";
import { ruleRows, turtleItem, uprightRot } from "@/scenes/fractals/lsystemBItems";
import { unitPx } from "@/scenes/stage/frames";
import type { Point } from "@/scenes/stage/geometry";
import { heightOf, nameGap, widthOf } from "@/scenes/stage/measure";
import type { Mark } from "@/scenes/stage/place";
import { lazyOf } from "@/scenes/stage/prepare";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Box } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";
import { TRIANGLE, applyAffine } from "@/systems/ifs";
import { LSYS_PRESETS, expand, parseRules } from "@/systems/lsystem";

/**
 * steps 12 to 22 of the page on iterated function systems (general, stem, main, leaves, collage, chance, grow, tweak, others, dim, next): a map of six numbers that turns, squeezes and
 * shifts the square, the four maps of the fern one by one (the image of the whole fern under each, over the fern, with its row of the table), the fern as the four copies, the
 * chances that pick the maps, the fern that grows from the points of a game, the fern that is drawn again as a number of its main map moves, other figures drawn the same way, the
 * cells that count the dimension of the triangle and of the fern, and the hand-over to the rewriting of words. the acts are named like their steps (`ifsBActs.ts`); the first half of the
 * chapter is in `ifsA.ts`, and the parts both halves use are in `ifsParts.ts`
 */

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const THIN = 1;
const hundreds = (points: number): number => points / POINTS_PER_UNIT;

// --- step 12, general: the square under a map of six numbers ---

// on a wide stage the square and its image take the whole height and the six numbers stand beside them, in two rows as on a phone
const GENERAL_AREA: Where = { wide: [3, 60, 2, 98], narrow: [4, 96, 1.5, 56] };
const SIX_AREA: Where = { wide: [62, 98, 25, 75], narrow: [2, 98, 58, 99] };
const GENERAL_ITEM = generalOf();
// the numbers of the map in two groups: the four of the shape, and the two of the shift, each with its name
const SIX_GROUPS = [[0, 1, 2, 3], [4, 5]];
const SIX_WORDS = ["six.shape", "six.shift"];
const SIX_WIDEST = "−0,00";

/**
 * the six numbers of the map the sliders make, in two groups, each under its own bracket and its name, in the colour of what it sets: one group to a row, on both stages.
 * each number follows the picture through a link, so it can never disagree with the image it is the number of
 */
function sixNumbers(s: Sheet, area: Box, image: string, start: { turn: number; squeeze: number }): void {
  const [num, lab, gap] = [heightOf(s, "number"), heightOf(s, "label"), nameGap(s)];
  const w = numberWidth(s, SIX_WIDEST);
  const between = Math.min(gap * 2, Math.max(0, (area.x1 - area.x0 - 4 * w) / 3));
  const groupGap = between * 3;
  const groupWidth = (group: number[]): number => group.length * w + (group.length - 1) * between;
  const rows = SIX_GROUPS.map((group) => [group]);
  const block = num + gap * 2 + lab;
  const total = rows.length * block + (rows.length - 1) * gap * 2;
  const m = generalMap(start.turn, start.squeeze);
  rows.forEach((groups, r) => {
    const rowWidth = groups.reduce((sum, group) => sum + groupWidth(group), 0) + (groups.length - 1) * groupGap;
    let left = (area.x0 + area.x1) / 2 - rowWidth / 2;
    const y = (area.y0 + area.y1) / 2 + total / 2 - r * (block + gap * 2) - num / 2;
    groups.forEach((group) => {
      const tone = GENERAL_NUMBERS[group[0]].tone;
      group.forEach((index, i) => {
        const number = GENERAL_NUMBERS[index];
        const at = s.num(left + (i + 1) * w + i * between, y, m[number.key], { align: "right", fixed: 2, tone: number.tone, solo: true });
        s.link(at, "value", (read: Read<Items>) => generalMap(read.value(image, "turn"), read.value(image, "squeeze"))[number.key]);
      });
      const [x0, x1, line] = [left, left + groupWidth(group), y - num / 2 - gap];
      s.seg(x0, line, x1, line, { tone, weight: 2 });
      s.label(SIX_WORDS[SIX_GROUPS.indexOf(group)], (x0 + x1) / 2, line - gap - lab / 2, { align: "center", tone });
      left = x1 + groupGap;
    });
  });
}

function general(s: Sheet): string[] {
  const placing = windowIn(boxOf(s, GENERAL_AREA), GENERAL_WIN);
  const start = { turn: ACT_RANGE_B.general.start, squeeze: ACT_RANGE_B.generalSqueeze.start };
  const image = s.own("general_image", GENERAL_ITEM, { ...placing.props, ...start });
  s.act("general", (v) => ({ [image]: { turn: v } }));
  s.act("generalSqueeze", (v) => ({ [image]: { squeeze: v } }));
  sixNumbers(s, boxOf(s, SIX_AREA), image, start);
  return [image];
}

// --- steps 13 to 15, stem, main and leaves: the image of the fern under one map, over the fern, with its row of the table ---

const FERN_SIDE_AREA: Where = { wide: [2, 28, 4, 96], narrow: [18, 82, 1, 50] };
const TABLE_AREA: Where = { wide: [30, 99, 12, 88], narrow: [1.5, 98.5, 52, 99] };
// the heights of the places on the fern where a label or a number stands, in numbers of the plane: at the base of the stem, at the branches, at the main leaf
const STEM_AT = 0.7;
const LEFT_AT = 3.6;
const RIGHT_AT = 2.4;
const MAIN_AT = 6;

type OnFern = { placing: Placing; images: string[]; table: FernTable };

/** the fern as a side picture, the image of the whole fern under each map of `rows` drawn over it in the tone of the row, and the table with its rows framed in the same tones */
function onFern(s: Sheet, rows: number[], tones: Tone[]): OnFern {
  const { placing } = fernIn(s, boxOf(s, FERN_SIDE_AREA), { side: 1 });
  const images = rows.map((k) => {
    s.need(IMAGE_CLOUDS[k].data);
    return s.own(`image${k}`, IMAGE_CLOUDS[k].item, { ...placing.props, h: FERN_HUNDREDS, mode: 0 });
  });
  const table = fernTable(s, boxOf(s, TABLE_AREA), { show: rows, tones: Object.fromEntries(rows.map((k, i) => [k, tones[i]])) });
  rows.forEach((k, i) => frameRow(s, table, k, tones[i]));
  return { placing, images, table };
}

/** the number of a map at the side of the fern, outside its box, at a height of the plane: on the left or on the right */
function sideNumber(s: Sheet, placing: Placing, n: number, plane: number, side: "left" | "right", tone: Tone): string {
  const [gap, w] = [nameGap(s), numberWidth(s, String(n))];
  const x = side === "left" ? placing.box.x0 - gap - w / 2 : placing.box.x1 + gap + w / 2;
  return s.num(x, placing.at([0, plane])[1], n, { whole: true, tone });
}

function stem(s: Sheet): string[] {
  const { placing, images } = onFern(s, [0], ["two"]);
  const gap = nameGap(s);
  // the name stands at the left of the stem on a wide stage, where the room beside it is free, and at the left of the picture on a phone, where it is not
  const x = s.narrow ? placing.box.x0 - gap : placing.at([0, 0])[0] - gap;
  s.label("stem.name", x, placing.at([0, STEM_AT])[1], { align: "right", tone: "two" });
  return images;
}

function main(s: Sheet): string[] {
  const { placing, images } = onFern(s, [1], ["two"]);
  sideNumber(s, placing, 2, MAIN_AT, "right", "two");
  return images;
}

function leaves(s: Sheet): string[] {
  const { placing, images } = onFern(s, [2, 3], ["two", "sky"]);
  sideNumber(s, placing, 3, LEFT_AT, "left", "two");
  sideNumber(s, placing, 4, RIGHT_AT, "right", "sky");
  return images;
}

// --- step 16, collage: the fern as four copies, each in its colour with its number ---

const COLLAGE_AREA: Where = { wide: [20, 80, 3, 97], narrow: [8, 92, 1, 99] };
function collage(s: Sheet): string[] {
  const placing = windowIn(boxOf(s, COLLAGE_AREA), FERN_WIN);
  s.need(FERN_GAME);
  const cloud = s.own("parts_cloud", PARTS_CLOUD.item, { ...placing.props, h: FERN_HUNDREDS, mode: 0 });
  // the four numbers stand outside the fern, each in the colour of its copy, at the height of its copy: the stem's beside the stem, the main leaf's and the right branch's at the right, the left branch's at the left
  const gap = nameGap(s);
  s.num(placing.at([0, 0])[0] - gap - numberWidth(s, "1") / 2, placing.at([0, STEM_AT])[1], 1, { whole: true, tone: PART_TONES[0] });
  sideNumber(s, placing, 2, MAIN_AT, "right", PART_TONES[1]);
  sideNumber(s, placing, 3, LEFT_AT, "left", PART_TONES[2]);
  sideNumber(s, placing, 4, RIGHT_AT, "right", PART_TONES[3]);
  return [cloud];
}

// --- step 17, chance: the fern from 20 000 points with the chances of Barnsley and with equal chances ---

const CHANCE_FERN: Where = { wide: [3, 40, 3, 97], narrow: [20, 80, 1, 62] };
const BAR_AREA: Where = { wide: [46, 98, 24, 36], narrow: [6, 94, 65, 71] };
const LEGEND_AREA: Where = { wide: [46, 98, 42, 96], narrow: [4, 96, 75, 99] };
// the room between the rows of the legend, in heights of a number
const LEGEND_PITCH = 2;

function chance(s: Sheet): string[] {
  const placing = windowIn(boxOf(s, CHANCE_FERN), FERN_WIN);
  CHANCE_DATA.forEach((data) => s.need(data));
  const clouds = CHANCE_CLOUDS.map((cloud, k) => s.own(`chance_cloud${k}`, cloud.item, { ...placing.props, h: hundreds(CHANCE_POINTS), mode: 0 }, { off: true }));
  const bar = boxOf(s, BAR_AREA);
  const strip = s.own("chance_bar", SHARE_BAR, { x0: bar.x0, y0: bar.y0, x1: bar.x1, y1: bar.y1, mode: ACT_RANGE_B.chance.start });
  s.act("chance", (v) => ({ ...Object.fromEntries(clouds.map((cloud, k) => [cloud, { alpha: clamp01(1 - Math.abs(v - k)) }])), [strip]: { mode: v } }));
  // the key: a dot in the colour of each map, its number, and its chance, which follows the bar; one under another on a wide stage, two columns on a phone
  const [num, gap] = [heightOf(s, "number"), nameGap(s)];
  const legend = boxOf(s, LEGEND_AREA);
  const pitch = LEGEND_PITCH * num;
  const columns = s.narrow ? 2 : 1;
  const rows = Math.ceil(BARNSLEY_SHARES.length / columns);
  const top = (legend.y0 + legend.y1) / 2 + ((rows - 1) * pitch) / 2;
  const colWidth = (legend.x1 - legend.x0) / columns;
  BARNSLEY_SHARES.forEach((share, k) => {
    const [x, y] = [legend.x0 + (k % columns) * colWidth + gap * 2, top - Math.floor(k / columns) * pitch];
    s.dot(x, y, { tone: SHARE_TONES[k], size: 6, trail: 0 });
    s.num(x + gap * 3, y, k + 1, { whole: true, tone: "ink", align: "left" });
    const percent = s.num(x + gap * 3 + numberWidth(s, "1") + gap * 2, y, Math.round(share * 100), { whole: true, unit: "%", tone: "ink", align: "left", solo: true });
    s.link(percent, "value", (read: Read<Items>) => Math.round(100 * sharesAt(read.value(strip, "mode"))[k]));
  });
  return clouds;
}

// --- step 18, grow: the fern comes from the points of one game, a portion at a time ---

const GROW_FERN: Where = { wide: [8, 52, 3, 97], narrow: [8, 92, 1, 78] };
const GROW_COUNTER: Where = { wide: [60, 98, 30, 56], narrow: [4, 96, 81, 99] };

function grow(s: Sheet): string[] {
  const placing = windowIn(boxOf(s, GROW_FERN), FERN_WIN);
  s.need(FERN_GAME);
  const cloud = s.own("grow_cloud", GROW_CLOUD.item, { ...placing.props, h: ACT_RANGE_B.grow.start, mode: 0 });
  s.act("grow", (v) => ({ [cloud]: { h: v } }));
  counterIn(s, boxOf(s, GROW_COUNTER), "points.count", 0, (read: Read<Items>) => Math.round(read.value(cloud, "h") * POINTS_PER_UNIT));
  return [cloud];
}

// --- step 19, tweak: the main map turned while the fern is drawn again ---

const TWEAK_FERN: Where = { wide: [1, 33, 2, 98], narrow: [14, 86, 1, 54] };
const TWEAK_TABLE: Where = { wide: [34, 99, 12, 88], narrow: [1.5, 98.5, 55, 99] };
// the first four numbers of the row of the main map are the ones that follow the turn
const TURNED = ["a", "b", "c", "d"] as const;

function tweak(s: Sheet): string[] {
  const placing = windowIn(boxOf(s, TWEAK_FERN), TWEAK_WIN);
  const start = ACT_RANGE_B.tweak.start;
  s.need(lazyOf(() => TWEAKED.warm(start)));
  const fern = s.own("tweak_fern", TWEAKED.item, { ...placing.props, turn: start });
  s.act("tweak", (v) => ({ [fern]: { turn: v } }));
  const table = fernTable(s, boxOf(s, TWEAK_TABLE), { show: [1], solo: true, tones: { 1: "two" } });
  // the four numbers of the main map follow the fern that is drawn, and stand in one frame
  TURNED.forEach((key, j) => s.link(table.cells[1][j], "value", (read: Read<Items>) => mainAt(read.value(fern, "turn"))[key]));
  const gap = nameGap(s);
  const [first, last] = [table.cells[1][0], table.cells[1][TURNED.length - 1]];
  const [left, right] = [Number(s.pose[first].x) - numberWidth(s, SIX_WIDEST) - gap, Number(s.pose[last].x) + gap];
  const row = table.rows[1][0];
  s.frame(left, row.y0, right, row.y1, { tone: "two", weight: 2 });
  return [fern];
}

// --- step 20, others: another figure drawn by the same method, with the images of a square ---

const OTHERS_AREA: Where = { wide: [4, 96, 14, 98], narrow: [4, 96, 14, 98] };
const NAME_AT: Where = { wide: [4, 96, 1, 12], narrow: [4, 96, 1, 12] };
const OTHERS_NAMES = ["others.dragon", "others.levy", "others.tree"];
// the points of each figure the picture holds
const FIGURE_POINTS = 30000;

function others(s: Sheet): string[] {
  const area = boxOf(s, OTHERS_AREA);
  const name = boxOf(s, NAME_AT);
  const r = 1 / unitPx(s.narrow);
  const heroes: string[] = [];
  FIGURES.forEach((figure, f) => {
    const placing = windowIn(area, figure.win);
    s.need(figure.data);
    const cloud = s.own(`others_cloud${f}`, figure.cloud.item, { ...placing.props, h: hundreds(FIGURE_POINTS), mode: 0 }, { off: true });
    const square = s.own(`others_square${f}`, figure.square, { ...placing.props, w: 0 }, { off: true });
    const images = figure.images.map((item, k) => s.own(`others_image${f}_${k}`, item, { ...placing.props, w: 1 }, { off: true }));
    // a number beside each image, at the nearest free place that keeps clear of the outlines of the images and of the square
    const closed = [...SQUARE, SQUARE[0]];
    const avoid: Mark[] = [...figure.maps.map((map): Mark => ({ pts: closed.map((q) => placing.at(applyAffine(map, q))), r })), { pts: closed.map((q) => placing.at(q)), r }];
    const numbers = figure.maps.map((map, k) => {
      const [x, y] = s.room(String(k + 1), placing.at(applyAffine(map, [0.5, 0.5])), { role: "number", bounds: placing.box, avoid });
      return s.num(x, y, k + 1, { whole: true, tone: "ink", off: true });
    });
    const label = s.label(OTHERS_NAMES[f], (name.x0 + name.x1) / 2, (name.y0 + name.y1) / 2, { align: "center", tone: "ink", off: true });
    heroes.push(cloud);
    s.act("others", (v) => Object.fromEntries([cloud, square, label, ...images, ...numbers].map((item) => [item, { alpha: clamp01(1 - Math.abs(v - f)) }])));
  });
  return heroes;
}

// --- step 21, dim: the cells that count the dimension ---

// on a phone the two figures stand one in a row, each as tall as the room allows, with its rows of numbers under it, and the cells are twice as wide so they do not run together
const DIM_TRIANGLE: Where = { wide: [3, 47, 2, 66], narrow: [4, 96, 1, 32.5] };
const DIM_FERN: Where = { wide: [53, 97, 2, 80], narrow: [4, 96, 55, 88.5] };
// the rows under the pictures: the way of counting by the copies (under the triangle), and the way of counting by the cells under the triangle and under the fern
const DIM_COPIES: Where = { wide: [3, 47, 69, 79], narrow: [4, 96, 34.5, 40.5] };
const DIM_TRIANGLE_CELLS: Where = { wide: [3, 47, 85, 95], narrow: [4, 96, 44.5, 50.5] };
const DIM_FERN_CELLS: Where = { wide: [53, 97, 85, 95], narrow: [4, 96, 93.5, 99.5] };
const CELLS_WIDER = 2;

function dim(s: Sheet): string[] {
  const gap = nameGap(s);
  for (const data of [FERN_GAME, TRI_GAME]) s.need(data);
  s.need(lazyOf(() => cellsDimension(TRI_GAME)));
  s.need(lazyOf(() => cellsDimension(FERN_GAME)));
  // the triangle with its cells, and the fern with its cells
  const triangle = windowIn(boxOf(s, DIM_TRIANGLE), TRI_WIN);
  const figure = sierpinskiIn(s, triangle);
  const [a, b] = [triangle.at([TRIANGLE_RANGE.xMin, TRIANGLE_RANGE.yMin]), triangle.at([TRIANGLE_RANGE.xMax, TRIANGLE_RANGE.yMax])];
  const wider = s.narrow ? CELLS_WIDER : 1;
  s.cells({ x0: a[0], y0: a[1], x1: b[0], y1: b[1] }, TRIANGLE_RANGE, triangleCells, TRIANGLE_SIDE * wider);
  const fern = fernIn(s, boxOf(s, DIM_FERN));
  s.cells(fern.placing.box, FERN_RANGE, fernCells, FERN_SIDE * wider);
  // the two ways of counting: by the copies, a name with its number in it, and by the cells, a name and the number of the readout, each centred under its picture
  const [copies] = [boxOf(s, DIM_COPIES)];
  s.label("by.copies", (copies.x0 + copies.x1) / 2, (copies.y0 + copies.y1) / 2, { align: "center", tone: "ink" });
  const counted = (where: Where, game: () => Cloud): void => {
    const row = boxOf(s, where);
    const [name, number] = [widthOf(s, s.book.word("by.boxes"), "label"), numberWidth(s, "0,00")];
    const left = (row.x0 + row.x1) / 2 - (name + gap * 2 + number) / 2;
    const y = (row.y0 + row.y1) / 2;
    s.label("by.boxes", left, y, { align: "left", tone: "ink" });
    const value = s.num(left + name + gap * 2 + number, y, 0, { align: "right", fixed: 2, tone: "ink", solo: true });
    s.link(value, "value", () => cellsDimension(game));
  };
  counted(DIM_TRIANGLE_CELLS, TRI_GAME);
  counted(DIM_FERN_CELLS, FERN_GAME);
  return [figure, fern.name];
}

// --- step 22, next: the three maps and the triangle, and the word that draws the same triangle with one line ---

const NEXT_AREAS: { maps: Where; word: Where } = {
  maps: { wide: [3, 47, 9, 53], narrow: [7, 48, 9, 40] },
  word: { wide: [53, 97, 9, 53], narrow: [52, 97, 9, 40] },
};
// the room between two names of the maps one under another, in stage units, as on the step move, and their words
const NAME_ROOM = 5;
const MAP_WORDS = ["map.one", "map.two", "map.three"];
// where the number of each copy stands off its corner: away from the triangle, the top one beside its apex
const NEXT_NUMBER_OFF: Point[] = [[-1, 0], [1, 0], [1, 0.8]];
const ARROWHEAD = LSYS_PRESETS["Sierpinski arrowhead"];
const ARROWHEAD_PASSES = 6;
const MOST_LETTERS = 1_000_000;
const ARROWHEAD_WORD: string = expand(ARROWHEAD.axiom, parseRules(ARROWHEAD.rules), ARROWHEAD_PASSES, MOST_LETTERS).word;
const TRIANGLE_HEIGHT = Math.sqrt(3) / 2;
// the room between the rows of the rules, in heights of the main text
const RULE_PITCH = 2.2;
const ARROWHEAD_ITEM = turtleItem("ifs_arrowhead", ARROWHEAD_WORD, ARROWHEAD.angle, { weight: THIN + 0.5, tone: ROLE_TONES.one, rot: uprightRot(ARROWHEAD_WORD, ARROWHEAD.angle, 1 / TRIANGLE_HEIGHT) });

function next(s: Sheet): string[] {
  const [text, lab, gap] = [heightOf(s, "main"), heightOf(s, "label"), nameGap(s)];
  const placing = windowIn(boxOf(s, NEXT_AREAS.maps), TRI_WIN);
  const triangle = sierpinskiIn(s, placing);
  // the three maps as the copies they make, outlined as on the step copies; the triangle is too small here to hold a number in each hole, so each number stands outside its copy, at the corner that is its own
  COPY_ITEMS.forEach((item, k) => s.own(`copy${k}`, item, { ...placing.props, w: 1 }));
  const off = gap + heightOf(s, "number") / 2;
  TRIANGLE.forEach((corner, k) => {
    const [x, y] = placing.at(corner);
    const [dx, dy] = NEXT_NUMBER_OFF[k];
    s.num(x + dx * off, y + dy * off, k + 1, { whole: true, tone: "two" });
  });
  // the names of the maps stand one under another as on the step move
  MAP_WORDS.forEach((word, k) => s.label(word, placing.box.x0, placing.box.y0 - gap * 2 - lab / 2 - k * (lab + NAME_ROOM), { align: "left", tone: "ink" }));
  // the triangle of the word is as large as the other one: the same width, standing on the same line
  const [from, to] = [placing.at([0, 0]), placing.at([1, TRIANGLE_HEIGHT])];
  const room = boxOf(s, NEXT_AREAS.word);
  const [width, high] = [to[0] - from[0], to[1] - from[1]];
  const left = (room.x0 + room.x1) / 2 - width / 2;
  const line = s.own("arrowhead", ARROWHEAD_ITEM, { x0: left, y0: from[1], x1: left + width, y1: from[1] + high, jitter: 0, seed: 1 });
  // the rules of the word, one under another, under the line
  const top = from[1] - gap * 2 - text / 2;
  ruleRows(ARROWHEAD.rules).forEach((rule, i) => s.lit((room.x0 + room.x1) / 2, top - i * text * RULE_PITCH, rule, { role: "main", align: "center", tone: "ink" }));
  return [triangle, line];
}

export const SECOND: Plan[] = [
  { id: "general", layout: "pair", acts: ["general", "generalSqueeze"], build: general },
  { id: "stem", layout: "pair", build: stem },
  { id: "main", layout: "pair", build: main },
  { id: "leaves", layout: "pair", build: leaves },
  { id: "collage", layout: "solo", build: collage },
  { id: "chance", layout: "pair", acts: ["chance"], build: chance },
  { id: "grow", layout: "pair", acts: ["grow"], build: grow },
  { id: "tweak", layout: "pair", acts: ["tweak"], build: tweak },
  { id: "others", layout: "solo", acts: ["others"], build: others },
  { id: "dim", layout: "solo", build: dim },
  { id: "next", layout: "pair", build: next },
];

export const SECOND_START: Record<string, number> = { ...ACT_START_B };
