import { AFTER, BEFORE, PATH, PLAIN, QUIET, SPEED, TIME } from "@/scenes/chaos/speedColours";
import type { Tone } from "@/scenes/chaos/speedColours";
import { arrived, defaultsOf, given, itemOf, spot, widthOf, wrapText } from "@/scenes/chaos/speedShapes";
import type { Shape, Size, Values } from "@/scenes/chaos/speedShapes";
import { word } from "@/scenes/chaos/speedText";
import { clamp01, lerp } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import { fit } from "@/scenes/stage/place";
import { pixelsOf } from "@/scenes/stage/type";
import { BRAKE_STOP, GAPS_METRES, GAPS_SECONDS, PIECES, STEADY_RATE, added, brakeSpeed, brakeWay, hillBack, hillForward, hillHeight, meanAfter, meanBefore, sumEnd, sumStart } from "@/systems/derivative";

/**
 * the shared items made of numbers in rows: the table of the steady car, the two tables of gaps (after a moment and
 * before it), the number line and the three small graphs of a car. like every shared item they are posed by `x`, `y` and `k`.
 * a distance between two cells (`pitch`, `rowGap`, `turnGap`) or the length of the number line (`w`) is in stage units and, left
 * at 0, their default, is the item's own distance times `k`; text does not grow with `k`, so a pose on the narrow stage gives the
 * distance its text needs (`tablePose` of speedShared.ts works it out from a frame). every property has a declared default:
 * `x`, `y` the centre of the wide stage, `k` 1, the numbers of columns and rows shown 3, every other 0, which means none
 */

/** a number as the tables write it: a point for the decimal, the true minus, up to six digits after the point */
export const shown = (v: number): string => {
  const r = Number(v.toFixed(6));
  return r < 0 ? `−${Math.abs(r)}` : String(Math.abs(r));
};

// the table of the steady car: a column of heads and three columns of moments, two rows
export const TAB_SIZE: Size = { w: 56, h: 16 };
const TAB_PITCH = 14;
const TAB_ROW = 8;
const TAB_TURN = 14;
const TAB_COLS = 3;
const FRAME_SHARE = 0.9;

const tabPitch = (p: Values): number => p.pitch || TAB_PITCH * p.k;
const tabRow = (p: Values): number => p.rowGap || TAB_ROW * p.k;
const tabTurn = (p: Values): number => p.turnGap || TAB_TURN * p.k;

const TAB_PROPS = ["x", "y", "k", "pitch", "rowGap", "turnGap", "cols", "turn", "lit", "litRow"] as const;
const TAB_DEFAULTS = defaultsOf(TAB_PROPS, { cols: TAB_COLS });

/** where a cell of the table of the steady car stands: its pose values (a property left out takes its default), the row (0 time, 1 way) and the column (-1 the head, then 0 to 2) */
export const tabCell = (pose: Partial<Values>, row: number, col: number): Point => {
  const p = given(TAB_DEFAULTS, pose);
  const j = col + 1;
  const flat: Point = [(j - (TAB_COLS + 1) / 2 + 0.5) * tabPitch(p), row === 0 ? tabRow(p) / 2 : -tabRow(p) / 2];
  const turned: Point = [(row - 0.5) * tabTurn(p), ((TAB_COLS + 1) / 2 - 0.5 - j) * tabRow(p)];
  return [p.x + lerp(flat[0], turned[0], p.turn), p.y + lerp(flat[1], turned[1], p.turn)];
};

/** the outline of the box that holds the cells from `a` to `b`, with `w` and `h` of room beyond them on each side */
const boxAround = (a: Point, b: Point, w: number, h: number): Point[] => {
  const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const [hw, hh] = [Math.abs(a[0] - b[0]) / 2 + w, Math.abs(a[1] - b[1]) / 2 + h];
  return [[mx - hw, my - hh], [mx + hw, my - hh], [mx + hw, my + hh], [mx - hw, my + hh], [mx - hw, my - hh]];
};

/**
 * the table of the steady car: the row `t` over the row `s`, the columns 1 and 20, 2 and 40, 3 and 60. `cols` is how many
 * columns are shown (0 to 3, 3 by default), `pitch` the distance between columns (0 for 14 times `k`), `rowGap` the distance between the two
 * rows (0 for 8 times `k`), `turn` 0 to 1 turns the rows into columns, `turnGap` the distance between the two columns of the turned
 * table (0 for 14 times `k`), `lit` frames the column of the moment 1, 2 or 3 (0 none), `litRow` frames the whole row, the head and
 * every column shown: 1 the row `t`, 2 the row `s` (0 none)
 */
export const tab = itemOf(TAB_PROPS, (_, p) => {
  const shapes: Shape[] = [];
  const at = (row: number, col: number) => tabCell(p, row, col);
  shapes.push({ kind: "text", s: "t", at: at(0, -1), tone: TIME });
  shapes.push({ kind: "text", s: "s", at: at(1, -1), tone: PATH });
  const padW = lerp(tabPitch(p) / 2, tabTurn(p) / 2, p.turn) * FRAME_SHARE;
  const padH = (tabRow(p) / 2) * FRAME_SHARE;
  for (let c = 0; c < TAB_COLS; c += 1) {
    const a = arrived(p.cols, c);
    shapes.push({ kind: "text", s: shown(c + 1), at: at(0, c), tone: TIME, a });
    shapes.push({ kind: "text", s: shown(STEADY_RATE * (c + 1)), at: at(1, c), tone: PATH, a });
    shapes.push({ kind: "line", pts: boxAround(at(0, c), at(1, c), padW, padH), tone: PLAIN, a: Math.round(p.lit) === c + 1 ? a : 0 });
  }
  const last = Math.min(TAB_COLS - 1, Math.max(0, Math.ceil(p.cols) - 1));
  for (let r = 0; r < 2; r += 1) {
    shapes.push({ kind: "line", pts: boxAround(at(r, -1), at(r, last), padW, padH), tone: PLAIN, a: Math.round(p.litRow) === r + 1 ? 1 : 0 });
  }
  return shapes;
}, { cols: TAB_COLS });

// a table of gaps: a row of heads and three rows of numbers, three columns
export const GAP_SIZE: Size = { w: 72, h: 32 };
const GAP_PITCH = 24;
const GAP_ROW = 8;
const GAP_ROWS = 3;
const GAP_SLIM = 0.5;

type Rows = (early: number) => string[][];

/** the rows of a table of gaps after a moment (`early` 0 for the moment 2, 1 for the moment 1) or before it: the gap, the change, the change over the gap */
export const timeRows =
  (after: boolean): Rows =>
  (early) => {
    const m = early >= 1 ? 1 : BRAKE_STOP / 2;
    return GAPS_SECONDS.map((g) => {
      const change = after ? added(brakeWay, m, g) : brakeWay(m) - brakeWay(m - g);
      const rate = after ? meanAfter(brakeWay, m, g) : meanBefore(brakeWay, m, g);
      return [shown(g), shown(change), shown(rate)];
    });
  };

const HILL_AT = 100;

/** the rows of the two tables of the hill at the mark 100 metres: the gap, the change of height, the change over the gap */
export const hillRows =
  (after: boolean): Rows =>
  () =>
    GAPS_METRES.map((g) => [shown(g), shown(after ? hillHeight(HILL_AT + g) - hillHeight(HILL_AT) : hillHeight(HILL_AT) - hillHeight(HILL_AT - g)), shown(after ? hillForward(HILL_AT, g) : hillBack(HILL_AT, g))]);

const GAP_PROPS = ["x", "y", "k", "pitch", "rowGap", "rows", "early", "lit", "litHead", "colLit", "slim", "nameHeads", "nameSide"] as const;

/** the ids of the page's words a table of gaps can write over itself: one head label for each column, and the side label for the whole table, which may depend on `early` */
export type TableNames = { heads: string[]; side: (early: number) => string };

// the gap in pixels between the head labels and the table, and between the head labels and the side label
const HEAD_GAP_PX = 4;
const HEAD_GAP_LEAST = 0.6;
const HEAD_SEEN = 0.01;
const GAP_DEFAULTS = defaultsOf(GAP_PROPS, { rows: GAP_ROWS });

const gapPitch = (p: Values): number => p.pitch || GAP_PITCH * p.k;
const gapRow = (p: Values): number => p.rowGap || GAP_ROW * p.k;

/**
 * a table of gaps made from its rows, its three heads and the tones of its three columns (one tone for the column that holds the
 * result, with the gap in the colour of time and the change in the colour of the way, or a list of three). posed by `rows` (how many
 * of its three rows are shown, 0 to 3, 3 by default), `early` (which moment, see `timeRows`), `lit` (frames the whole row 1, 2 or 3 of numbers, `litHead`
 * the row of the heads), `colLit` (frames the whole column 1, 2 or 3, its head included; 0 none), `slim`, which at 1 leaves out
 * the middle column and brings the other two together, `pitch` (the distance between two columns in stage units, 0 for 24 times
 * `k`; with `slim` at 1 the two columns that are left stand `pitch` apart) and `rowGap` (the distance between two rows, 0 for 8 times `k`).
 * `nameHeads` and `nameSide` (0 by default, hidden) show, when the table is made with `names`, a head label over each column, centred on it and
 * wrapped to the distance between columns, and one side label centred over the whole table
 */
export const gapTable = (rowsOf: Rows, heads: string[], rate: Tone | Tone[], names?: TableNames) => {
  const cell = (pose: Partial<Values>, row: number, col: number): Point => {
    const p = given(GAP_DEFAULTS, pose);
    const slim = clamp01(p.slim);
    const column = col === 0 ? lerp(-1, -GAP_SLIM, slim) : col === 2 ? lerp(1, GAP_SLIM, slim) : 0;
    return [p.x + column * gapPitch(p), p.y + ((GAP_ROWS + 1) / 2 - 0.5 - row) * gapRow(p)];
  };
  const tones: Tone[] = Array.isArray(rate) ? rate : [TIME, PATH, rate];
  const item = itemOf(GAP_PROPS, (ctx, p) => {
    const { st } = ctx;
    const shapes: Shape[] = [];
    const rows = rowsOf(p.early);
    const [w, h] = [(gapPitch(p) / 2) * FRAME_SHARE, (gapRow(p) / 2) * FRAME_SHARE];
    for (let c = 0; c < tones.length; c += 1) {
      const keep = c === 1 ? 1 - clamp01(p.slim) : 1;
      shapes.push({ kind: "text", s: heads[c], at: cell(p, 0, c), tone: tones[c], a: keep });
      rows.forEach((r, i) => shapes.push({ kind: "text", s: r[c], at: cell(p, i + 1, c), tone: tones[c], a: arrived(p.rows, i) * keep }));
      const [top, low] = [cell(p, 0, c), cell(p, GAP_ROWS, c)];
      shapes.push({ kind: "line", pts: [[top[0] - w, top[1] + h], [top[0] + w, top[1] + h], [low[0] + w, low[1] - h], [low[0] - w, low[1] - h], [top[0] - w, top[1] + h]], tone: PLAIN, a: Math.round(p.colLit) === c + 1 ? keep : 0 });
    }
    const band = (row: number, a: number) => {
      const [left, right] = [cell(p, row, 0), cell(p, row, 2)];
      shapes.push({ kind: "line", pts: [[left[0] - w, left[1] - h], [right[0] + w, right[1] - h], [right[0] + w, right[1] + h], [left[0] - w, left[1] + h], [left[0] - w, left[1] - h]], tone: PLAIN, a });
    };
    for (let i = 0; i < GAP_ROWS; i += 1) band(i + 1, Math.round(p.lit) === i + 1 ? arrived(p.rows, i) : 0);
    band(0, p.litHead);
    if (names && Math.max(p.nameHeads, p.nameSide) >= HEAD_SEEN) {
      // the head labels stand over their columns, centred on them and wrapped to the distance between columns, their lowest lines level; the side label stands over them, centred on the table
      const high = pixelsOf(st, "label") / st.unit;
      const gap = fit(st, HEAD_GAP_LEAST, HEAD_GAP_PX);
      const top = cell(p, 0, 0)[1] + gapRow(p) / 2 + gap;
      let tall = 0;
      names.heads.forEach((id, c) => {
        const lines = wrapText(ctx, word(id), "label", gapPitch(p) - gap);
        tall = Math.max(tall, lines.length);
        const keep = c === 1 ? 1 - clamp01(p.slim) : 1;
        lines.forEach((line, i) => shapes.push({ kind: "text", s: line, at: [cell(p, 0, c)[0], top + high * (lines.length - i - 0.5)], tone: tones[c], role: "label", a: p.nameHeads * keep }));
      });
      const side = word(names.side(p.early));
      const half = widthOf(ctx, side, "label") / 2;
      const middle = Math.max(st.x0 + half, Math.min(st.x0 + st.w - half, (cell(p, 0, 0)[0] + cell(p, 0, 2)[0]) / 2));
      shapes.push({ kind: "text", s: side, at: [middle, top + high * tall + gap + high / 2], tone: PLAIN, role: "label", a: p.nameSide });
    }
    return shapes;
  }, { rows: GAP_ROWS });
  return { item, cell, size: GAP_SIZE };
};

/** the table of gaps after the moment 2 (or 1): the gap in seconds, the change of way in metres, their quotient in the colour of the row after */
export const TAB_AFTER = gapTable(timeRows(true), ["Δt", "Δs", "Δs ÷ Δt"], AFTER, { heads: ["col.gap", "col.change", "col.rate"], side: (early) => (early >= 1 ? "side.after1" : "side.after") });
/** the table of gaps before the moment 2 (or 1), its quotient in the colour of the row before */
export const TAB_BEFORE = gapTable(timeRows(false), ["Δt", "Δs", "Δs ÷ Δt"], BEFORE, { heads: ["col.gap", "col.change", "col.rate"], side: (early) => (early >= 1 ? "side.before1" : "side.before") });

// the number line: an axis 80 units long with a number at each tick and a point for each value of the two rows
export const LINE_SIZE: Size = { w: 84, h: 18 };
const LINE_LONG = 80;
const LINE_HALF = 5;
const LINE_FADE = 0.04;
const BAND_SHARE = 0.15;
const DIM_SHARE = 0.6;
const POINT_PX = 4;
const RING_PX = 8;
const LABEL_PAD_PX = 6;
const LABEL_SEEN = 0.01;
const RING_LEAST = 1.2;
const NUM_PX = 22;
const NUM_LEAST = 3;
const TAG_PX = 18;
const TAG_LEAST = 2;
const TICK_PX = 6;
const TICK_LEAST = 0.8;
const LINE_MOST = 40;
const NEAR_AT = 1;

type Row = { values: number[]; tone: Tone };
type Source = { centre: number; half: number; rows: () => { after: Row; before: Row } };

const rowsAround =
  (moment: number, gaps: readonly number[]) =>
  (): { after: Row; before: Row } => ({
    after: { values: gaps.map((g) => meanAfter(brakeWay, moment, g)), tone: AFTER },
    before: { values: gaps.map((g) => meanBefore(brakeWay, moment, g)), tone: BEFORE },
  });

// the sums of the last step: the sum over the speed of each piece of time (its start) and the one under it (its end)
const SUMS_HALF = 10;
const sumRows = (): { after: Row; before: Row } => ({ after: { values: PIECES.map(sumEnd), tone: AFTER }, before: { values: PIECES.map(sumStart), tone: BEFORE } });

// what `early` picks: 0 the rows of the moment 2 (the number 10), 1 those of the moment 1 (15), 2 the sums of the pieces of time (40)
const SOURCES: Source[] = [
  { centre: brakeSpeed(BRAKE_STOP / 2), half: LINE_HALF, rows: rowsAround(BRAKE_STOP / 2, GAPS_SECONDS) },
  { centre: brakeSpeed(NEAR_AT), half: LINE_HALF, rows: rowsAround(NEAR_AT, GAPS_SECONDS.slice(0, 2)) },
  { centre: brakeWay(BRAKE_STOP), half: SUMS_HALF, rows: sumRows },
];

const sourceOf = (p: Values): Source => SOURCES[Math.max(0, Math.min(SOURCES.length - 1, Math.round(p.early)))];
const centreOf = (p: Values): number => p.centre || sourceOf(p).centre;
const rangeOf = (p: Values): [number, number] => (p.hi > p.lo ? [p.lo, p.hi] : [centreOf(p) - sourceOf(p).half, centreOf(p) + sourceOf(p).half]);
const lineLong = (p: Values): number => p.w || LINE_LONG * p.k;

const LINE_PROPS = ["x", "y", "k", "w", "lo", "hi", "centre", "tick", "early", "after", "before", "dim", "level", "hole", "band", "every", "noCentre", "noTags"] as const;
const LINE_DEFAULTS = defaultsOf(LINE_PROPS);

/** where a number stands on the number line of a pose (a property left out takes its default): for a tie or a label */
export const lineCell = (pose: Partial<Values>, v: number): Point => {
  const p = given(LINE_DEFAULTS, pose);
  const [lo, hi] = rangeOf(p);
  return [p.x + ((v - lo) / (hi - lo) - 0.5) * lineLong(p), p.y];
};

/**
 * the number line around the number the two rows come to: `early` picks the rows, 0 those of the moment 2 around 10, 1 those of the
 * moment 1 around 15, 2 the sums of the pieces of time around 40 (the sum under the speed is the row after, the one over it the row
 * before); `centre` puts the ring and the band on another number (0 for the rows' own); `lo` and `hi` are the numbers at the ends
 * (0 and 0 for 5 each side of the number, 10 for the sums), `w` the length in stage units (0, the default, for 80 times `k`), `tick` the step of the
 * numbers under it (0 for numbers at the ends and at the centre), `noCentre` 1 leaves out the number at the centre, which an item of its
 * own writes, `after` and `before` how many points of each row are shown (0 to 3), `dim` 1 shows only the pair `level` (0 to 2) at full
 * opacity and the others at 0.6, `hole` an empty ring on the number the rows come to, `band` the distance from it that a shaded
 * strip along the line covers on each side (0 none), `every` labels every point and not only the farthest on each side within the band,
 * `noTags` 1 labels none. a point beyond the ends fades
 */
export const numLine = itemOf(LINE_PROPS, (ctx, p) => {
  const { st } = ctx;
  const centre = centreOf(p);
  const [lo, hi] = rangeOf(p);
  const at = (v: number): Point => lineCell(p, v);
  const num = fit(st, NUM_LEAST, NUM_PX);
  const tag = fit(st, TAG_LEAST, TAG_PX);
  const tick = fit(st, TICK_LEAST, TICK_PX);
  const shapes: Shape[] = [{ kind: "line", pts: [at(lo), at(hi)], tone: QUIET }];
  const marks = p.tick > 0 ? Array.from({ length: LINE_MOST }, (_, i) => Math.ceil(lo / p.tick - 1e-6) + i).map((i) => Number((i * p.tick).toFixed(6))).filter((v) => v <= hi + 1e-6) : [lo, centre, hi];
  for (const v of marks) {
    const [x, y] = at(v);
    shapes.push({ kind: "line", pts: [[x, y], [x, y - tick]], tone: QUIET });
    shapes.push({ kind: "text", s: shown(v), at: [x, y - num], tone: PLAIN, a: p.noCentre >= 1 && Math.abs(v - centre) < 1e-6 ? 0 : 1 });
  }
  // the band is a strip as thin as a tick on each side of the line, so the numbers under the line and the labels over it stay clear of it
  const [bx0, bx1] = [at(centre - p.band)[0], at(centre + p.band)[0]];
  shapes.push({ kind: "fill", from: [bx0, at(centre)[1] - tick], to: [bx1, at(centre)[1] + tick], tone: PLAIN, a: p.band > 0 ? BAND_SHARE : 0 });
  const rows = sourceOf(p).rows();
  const within = (v: number) => (p.band > 0 ? Math.abs(v - centre) <= p.band : v >= lo && v <= hi);
  // every point is drawn, the ones at the ends of the line too; a point fades only when it lies beyond an end. the value labels stand over the line, and
  // a label that would meet one on its left is lifted by one text height, so neighbours never overlap
  const labels: { v: number; tone: Tone; a: number }[] = [];
  for (const [row, count] of [[rows.after, p.after], [rows.before, p.before]] as [Row, number][]) {
    const far = row.values.filter(within).reduce((m, v) => (Math.abs(v - centre) > Math.abs(m - centre) ? v : m), centre);
    row.values.forEach((v, i) => {
      const edge = clamp01(1 + Math.min(v - lo, hi - v) / ((hi - lo) * LINE_FADE));
      const bright = p.dim >= 1 && Math.round(p.level) !== i ? DIM_SHARE : 1;
      const a = arrived(count, i) * edge * bright;
      shapes.push({ kind: "dot", at: at(v), r: POINT_PX, tone: row.tone, a });
      labels.push({ v, tone: row.tone, a: p.noTags >= 1 ? 0 : v === far || p.every >= 1 ? a : 0 });
    });
  }
  const high = pixelsOf(st, "number") / st.unit;
  const pad = fit(st, 0, LABEL_PAD_PX);
  const ends: number[][] = [];
  for (const label of labels.filter((l) => l.a >= LABEL_SEEN).sort((l, m) => l.v - m.v)) {
    const wide = widthOf(ctx, shown(label.v), "number");
    const left = at(label.v)[0] - wide / 2;
    let level = 0;
    while ((ends[level] ?? []).some((end) => left < end + pad)) level += 1;
    ends[level] = [...(ends[level] ?? []), left + wide];
    shapes.push({ kind: "text", s: shown(label.v), at: [at(label.v)[0], at(label.v)[1] + tag + level * high], tone: label.tone, a: label.a });
  }
  shapes.push({ kind: "ring", at: at(centre), r: fit(st, RING_LEAST, RING_PX), tone: PLAIN, a: p.hole });
  return shapes;
});

// the three graphs of a car in one small item: way, speed, acceleration, one over the other
export const TRIO_SIZE: Size = { w: 26, h: 38 };
const TRIO_W = 24;
const TRIO_H = 10;
const TRIO_GAP = 3;
const TRIO_SAMPLES = 16;
const TRIO_WEIGHT = 2;
const TRIO_LEVEL = 0.2;
const WAY_MOST = 40;
const SPEED_MOST = 20;

/** the three small graphs of the braking car, without numbers: the way bending, the speed falling in a straight line, the acceleration level */
export const trio = itemOf(["x", "y", "k"], (_, p) => {
  const shapes: Shape[] = [];
  const rows: { tone: Tone; of: (u: number) => number }[] = [
    { tone: PATH, of: (u) => brakeWay(u * BRAKE_STOP) / WAY_MOST },
    { tone: SPEED, of: (u) => brakeSpeed(u * BRAKE_STOP) / SPEED_MOST },
    { tone: PLAIN, of: () => TRIO_LEVEL },
  ];
  rows.forEach((row, i) => {
    const mid = (1 - i) * (TRIO_H + TRIO_GAP);
    const at = (u: number, v: number): Point => spot({ x: p.x, y: p.y, k: p.k }, (u - 0.5) * TRIO_W, mid + (v - 0.5) * TRIO_H);
    shapes.push({ kind: "line", pts: [at(0, 1), at(0, 0), at(1, 0)], tone: QUIET });
    shapes.push({ kind: "line", pts: Array.from({ length: TRIO_SAMPLES + 1 }, (_, n): Point => at(n / TRIO_SAMPLES, row.of(n / TRIO_SAMPLES))), tone: row.tone, weight: TRIO_WEIGHT });
  });
  return shapes;
});
