import { C_HI, C_LO, ZOOM_R, ZOOM_REACH, ZOOM_V, rossData, rossSplits, zoomed } from "@/scenes/chaos/bifurcationData";
import {
  AXES_DEF,
  axisTitle,
  EMPTY,
  FULL,
  LINE_DEF,
  ROSS_DEF,
  ZOOM_DEF,
  boxProps,
  drive,
  geoOf,
  hold,
  overRow,
  rowOf,
  rx,
  ruleMap,
  splitMarks,
  stay,
  title,
  titleUp,
  up,
} from "@/scenes/chaos/bifurcationParts";
import type { Box } from "@/scenes/chaos/bifurcationParts";
import { HIDDEN } from "@/scenes/stage/engine";
import { numberOf } from "@/scenes/stage/items";
import { plainTo } from "@/scenes/stage/plain";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Plan, Sheet } from "@/scenes/stage/sheet";
import type { Items, Read } from "@/scenes/stage/types";

/**
 * steps 10 to 13 of the page on the bifurcations (other, real, zoom, next): the map of a quite different rule beside the first, the factor that both have, one branch of
 * the first map zoomed into, and the hand-over to the next chapter. the splits of the second system are worked out ahead of its step and read only once its map is on show
 */

// the aligns of the numbers of the three splits: the middle one ends at its line and the last starts at it, so two lines close together keep their numbers clear
const ALIGNS = ["center", "right", "left"] as const;
const SPLIT_COUNT = 3;
// the digits of the setting c at a split, and the first gap over the second as the record writes it
const C_DIGITS = 2;
const FACTOR_DIGITS = 1;
// the width of the record of the factor, in glyphs
const FACTOR_CHARS = 10;
const SPLIT_NUMBER = ALIGNS.map((align) => numberOf(ROLE_TONES.ink, align, (v) => plainTo(v, C_DIGITS)));

type Hold = { off?: boolean };

/** the x of a setting c on the second map, read from the drawn map, and the left side of the map while it is not shown, so the data are not read before they are needed */
const splitX = (read: Read<Items>, k: number): number => {
  const [x0, x1] = [read.value("map2", "x0"), read.value("map2", "x1")];
  return read.alpha("map2") < HIDDEN ? x0 : x0 + ((rossSplits()[k] - C_LO) / (C_HI - C_LO)) * (x1 - x0);
};
const splitValue = (read: Read<Items>, k: number): number => (read.alpha("map2") < HIDDEN ? C_LO : rossSplits()[k]);
/** the first gap of the second system over the second, as the record writes it */
const factorOf = (read: Read<Items>): number => {
  const splits = rossSplits();
  return read.alpha("map2") < HIDDEN ? 0 : (splits[1] - splits[0]) / (splits[2] - splits[1]);
};

// the links of an item are set once, whichever step names it
const LINKED = new Set<string>();
const linkOnce = (s: Sheet, item: string, prop: string, of: (read: Read<Items>) => number): void => {
  const key = `${item}.${prop}`;
  if (s.narrow || LINKED.has(key)) return;
  LINKED.add(key);
  s.link(item, prop, of);
};

/**
 * the map of the second system in a box, with its titles, the numbers at the ends of its setting c, and the three splits as lines with their numbers; the names
 * of what the map holds, so a step that lets the reader switch it on can set their opacity
 */
function secondMap(s: Sheet, box: Box, o: Hold): string[] {
  s.need(rossData);
  const names = [
    s.use("map2_axes", AXES_DEF, { ...boxProps(box), lo: 0, hi: 1, show: 0 }, o),
    s.use("map2", ROSS_DEF, { ...boxProps(box), reach: FULL, lines: 0 }, o),
    title(s, "map2_title_y", "axis.peak", box.x0 + 1.5, box.y1 + titleUp(s), "left", o),
    axisTitle(s, "map2_title_x", "axis.c", box, o, true),
  ];
  for (let k = 0; k < SPLIT_COUNT; k += 1) {
    const line = s.use(`map2_split${k}_line`, LINE_DEF, { x0: box.x0, y0: box.y1, x1: box.x0, y1: overRow(s, box, 0), draw: 1 }, o);
    const number = s.use(`map2_split${k}_number`, SPLIT_NUMBER[k], { x: box.x0, y: rowOf(s, box, 0), value: C_LO }, o);
    linkOnce(s, line, "x0", (read) => splitX(read, k));
    linkOnce(s, line, "x1", (read) => splitX(read, k));
    linkOnce(s, number, "x", (read) => splitX(read, k));
    linkOnce(s, number, "value", (read) => splitValue(read, k));
    names.push(line, number);
  }
  return names;
}

/** the three splits of the first map as lines with their numbers */
function firstMap(s: Sheet, box: Box): string {
  const map = ruleMap(s, box, FULL);
  hold(s, map, "reach", FULL);
  splitMarks(s, box);
  return map;
}

// --- step 10, other ---

function otherStep(s: Sheet): string[] {
  const g = geoOf(s.narrow);
  const map = firstMap(s, g.left);
  const names = secondMap(s, g.right, { off: true });
  // the first gap of the second system over its second, as a record that follows the data, and the name of the number both systems have
  const record = s.record((value) => `\\frac{c_2-c_1}{c_3-c_2}\\approx ${plainTo(value, FACTOR_DIGITS)}`, 0, factorOf, g.factor[0], g.factor[1], { chars: FACTOR_CHARS, rows: 2 }, { off: true });
  names.push(record, s.caption("const.name", g.real[0], g.real[1], g.realRows, { tone: "ink", off: true }));
  s.act("other", (value) => Object.fromEntries(names.map((name) => [name, { alpha: value > 0 ? 1 : 0 }])));
  return [map, "map2"];
}

// --- step 11, real ---

function realStep(s: Sheet): string[] {
  const g = geoOf(s.narrow);
  const map = firstMap(s, g.left);
  secondMap(s, g.right, {});
  s.caption("const.name", g.real[0], g.real[1], g.realRows, { tone: "ink" });
  return [map, "map2"];
}

// --- steps 12 and 13, zoom and next ---

/**
 * the piece of the first map that is zoomed into: the first map with a frame on it, and the piece under it with axes, titles, numbers and a frame of its own. `o.off` keeps
 * the piece out until something brings it in; `names` are the items of the piece
 */
function zoomPieces(s: Sheet, reach: number, o: Hold = {}): { map: string; piece: string; names: string[] } {
  const g = geoOf(s.narrow);
  const map = ruleMap(s, g.upper, FULL);
  hold(s, map, "reach", FULL);
  s.frame(rx(g.upper, ZOOM_R[0]), up(g.upper, ZOOM_V[0]), rx(g.upper, ZOOM_R[1]), up(g.upper, ZOOM_V[1]), { tone: "two" });
  s.need(zoomed);
  const box = g.piece;
  const piece = s.use("zoom", ZOOM_DEF, { ...boxProps(box), reach, lines: 0 }, o);
  const names = [
    s.use("zoom_axes", AXES_DEF, { ...boxProps(box), lo: ZOOM_V[0], hi: ZOOM_V[1], show: 1 }, o),
    piece,
    title(s, "zoom_title_y", "axis.share", box.x0 + 1.5, box.y1 + titleUp(s), "left", o),
    axisTitle(s, "zoom_title_x", "axis.r", box, o, true),
    // the numbers of the two ends of the setting stand inside them: the vertical axis has its numbers at the left
    stay(s, "zoom_end_lo", box.x0, rowOf(s, box, 0), ZOOM_R[0], "left", o),
    stay(s, "zoom_end_hi", box.x1, rowOf(s, box, 0), ZOOM_R[1], "right", o),
    s.frame(box.x0, box.y0, box.x1, box.y1, { tone: "two", ...o }),
  ];
  return { map, piece, names };
}

function zoomStep(s: Sheet): string[] {
  // before the button is pressed the lower half holds no empty frame: the piece, with its axes and its frame, comes in with the dots of its branch
  const { map, piece, names } = zoomPieces(s, EMPTY, { off: true });
  drive(s, piece, "reach", "zoom", (value) => (value > 0 ? ZOOM_REACH : EMPTY), 0);
  s.act("zoom", (value) => Object.fromEntries(names.map((name) => [name, { alpha: value > 0 ? 1 : 0 }])));
  return [map, piece];
}

function nextStep(s: Sheet): string[] {
  const { map, piece } = zoomPieces(s, ZOOM_REACH);
  hold(s, piece, "reach", ZOOM_REACH);
  return [map, piece];
}

export const NEXT: Plan[] = [
  { id: "other", layout: "pair", acts: ["other"], build: otherStep },
  { id: "real", layout: "pair", build: realStep },
  { id: "zoom", layout: "pair", acts: ["zoom"], build: zoomStep },
  { id: "next", layout: "pair", build: nextStep },
];
