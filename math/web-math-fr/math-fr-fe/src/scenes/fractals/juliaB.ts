import { ACT_RANGE_B, MARK_ACTS, MARK_SPEC, MARK_START, SECOND_START, SLOT_ACTS, STARTS_WIDE, TEST_SPEC, TRY_CHOICES, testedAfter } from "@/scenes/fractals/juliaBActs";
import { boxOf, dustRows, nameZone, planeBoxOf, testedItem, triedItem, zoneProps } from "@/scenes/fractals/juliaBKit";
import type { Where } from "@/scenes/fractals/juliaBKit";
import { C_AT, JULIA_SPEC, MOVING, PLANE_VIEW, VALUES_SPEC, figureLayer, layerBox, orbitItem, valuesLayer, viewOf } from "@/scenes/fractals/juliaKit";
import type { Plan, Sheet } from "@/scenes/fractals/juliaSheet";
import { TEX_I, circleOf, kitOn, moverOn, pointOn, readNumber, texNumber, unitOn } from "@/scenes/fractals/orbitKit";
import type { Kit } from "@/scenes/fractals/orbitKit";
import { fitFigure, heightOf, nameGap, widthOf } from "@/scenes/stage/measure";
import { propsOf } from "@/scenes/stage/parts";
import { LINE_STEP } from "@/scenes/stage/place";
import { lazyOf } from "@/scenes/stage/prepare";
import { ROLE_TONES } from "@/scenes/stage/roles";
import type { Box } from "@/scenes/stage/sheet";
import { boundaryDimension, boundaryPoints, isWhole, leavesAt } from "@/systems/juliaSets";
import type { C } from "@/systems/escape";

/**
 * steps 11 to 20 of the page on Julia sets (thin, dust, either, test, try, walk, mark, map, dim, next): the figure with no inside, the figure that has fallen to dust, the
 * two outcomes side by side, the test by the orbit of zero for one value of c, for four values, and as c is walked along the axis, the plane of the values of c with the
 * marks that the tested values leave, the whole plane tested, the dimension of the boundary of three figures, and the plane painted. the figure is a layer under the items,
 * as in the first half; the parts the half shares are in `juliaKit.ts` and `juliaBKit.ts`, the values the reader sets in `juliaBActs.ts`, and the plane, the point that is
 * dragged and the numbers that follow the picture are those of the chapter on iteration (`orbitKit.ts`)
 */

const copyOf = (c: readonly number[]): C => [c[0], c[1]];
const FIGURES = { circle: copyOf(C_AT.circle), crumpled: copyOf(C_AT.crumpled), rabbit: copyOf(C_AT.rabbit), branch: copyOf(C_AT.branch), dust: copyOf(C_AT.dust) };

// the plane of starts and the record beside it (under it on a phone), in percent of the field
const PLANE: Where = { wide: [3, 60, 4, 96], narrow: [4, 96, 1, 84] };
const NOTE: Where = { wide: [64, 98, 30, 70], narrow: [4, 96, 86, 99] };

/** the number c as a formula: the real part, the sign and the imaginary part with the i of the page, never more than three digits of a number */
function texC(c: C): string {
  const [re, im] = c;
  if (im === 0) return `c=${texNumber(re, 3)}`;
  if (re === 0) return im === 1 ? `c=${TEX_I}` : `c=${texNumber(im, 3)}${TEX_I}`;
  return `c=${texNumber(re, 3)}${im < 0 ? "-" : "+"}${texNumber(Math.abs(im), 3)}${TEX_I}`;
}

/** the width of a formula in characters as the builder counts it: what is written, the i as one letter */
const charsOf = (tex: string): number => tex.replace(/\\mathrm\{i\}/g, "i").length;

/** a record of the number c in a box, centred in it; it is a formula, so it never wraps into separate texts */
function recordOf(s: Sheet, c: C, box: Box, o: { off?: boolean; solo?: boolean } = {}): string {
  return s.formula(() => texC(c), (box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2, { chars: charsOf(texC(c)) }, o);
}

/** the plane of starts in a frame with the figure for c laid under it as a layer, a little in from the edge of the plane (see `LAYER_INSET`) */
function ground(s: Sheet, where: Where, c: C): Kit {
  const kit = kitOn(s, planeBoxOf(s, where), JULIA_SPEC);
  s.layer(layerBox(kit.plane.box), figureLayer(c, { view: PLANE_VIEW }));
  return kit;
}

// --- step 11, thin ---

function thin(s: Sheet): string[] {
  const kit = ground(s, PLANE, FIGURES.branch);
  recordOf(s, FIGURES.branch, boxOf(s, NOTE));
  return [kit.plane.axes];
}

// --- step 12, dust ---

// on a wide stage the plane stands at the right and the enlargement at the left, so the lines from the frame to it never run to the name of the horizontal axis at the
// right end of the plane
const DUST_PLANE: Where = { wide: [42, 98, 6, 94], narrow: [4, 96, 1, 57] };
const DUST_ZOOM: Where = { wide: [2, 38, 12, 64], narrow: [34, 98, 59, 99] };
const DUST_COUNT: Where = { wide: [2, 38, 3, 11], narrow: [2, 32, 60, 70] };
const DUST_ROWS_AT: Where = { wide: [6, 34, 68, 86], narrow: [4, 30, 74, 90] };
const DUST_NAME: Where = { wide: [2, 38, 88, 96], narrow: [2, 32, 91, 99] };
// the frame starts this wide, in numbers, on a point of the dust, and each enlargement halves it
const DUST_START = 0.5;
const DUST_LEVELS = 5;
// how far back the points of the boundary are taken to choose the one the frame stands on
const DUST_LOOKED = 6;

function dust(s: Sheet): string[] {
  const c = FIGURES.dust;
  const kit = ground(s, DUST_PLANE, c);
  const target = fitFigure(boxOf(s, DUST_ZOOM), 1);
  // the frame stands on a point of the dust, the lowest and leftmost of the first points of its boundary, so the lines from the frame to its enlargement, which stands at
  // the left of the plane or under it, keep clear of the horizontal axis and of its name at the right end; a point of the boundary has crumbs of the dust round it at every size
  const at = boundaryPoints(c, DUST_LOOKED).reduce((best, p) => (p[0] + p[1] < best[0] + best[1] ? p : best));
  const lens = s.lens(kit.plane, JULIA_SPEC, { x: at[0], y: at[1], w: DUST_START }, { to: target });
  const view = { cre: c[0], cim: c[1], vx: at[0], vy: at[1], vw: DUST_START };
  const enlarged = s.own("dust_view", MOVING.item, { ...propsOf(target), ...view });
  s.need(lazyOf(() => MOVING.warm({ ...propsOf(target), ...view })));
  const scale = (kit.plane.box.x1 - kit.plane.box.x0) / (JULIA_SPEC.xMax - JULIA_SPEC.xMin);
  // the frame and the window of the enlargement are set by the same act, each in its own unit, so the two can never disagree
  s.act("dust", (v) => ({ [lens.frame]: { hw: (DUST_START / 2 ** v / 2) * scale }, [enlarged]: { vw: DUST_START / 2 ** v } }));
  const count = boxOf(s, DUST_COUNT);
  s.record((v) => `\\times ${Math.round(v)}`, 1, (read) => DUST_START / lens.view(read).w, (count.x0 + count.x1) / 2, (count.y0 + count.y1) / 2, { chars: 5 });
  // the dust of the first chapter, small: the whole segment and the middle thirds thrown out, row under row
  const rows = boxOf(s, DUST_ROWS_AT);
  const gap = (rows.y1 - rows.y0) / (DUST_LEVELS - 1);
  s.own("dust_rows", dustRows(ROLE_TONES.sky), { x0: rows.x0, y0: rows.y1, x1: rows.x1, gap });
  const name = boxOf(s, DUST_NAME);
  s.label("dust.name", (name.x0 + name.x1) / 2, (name.y0 + name.y1) / 2, { align: "center" });
  return [kit.plane.axes, lens.frame];
}

// --- step 13, either ---

// four figures of one size: three that are one piece on the left and the dust on the right, with a line between the two
const EITHER_WHOLE: Where[] = [
  { wide: [3, 25, 10, 80], narrow: [3, 33, 12, 42] },
  { wide: [26, 48, 10, 80], narrow: [35, 65, 12, 42] },
  { wide: [49, 71, 10, 80], narrow: [67, 97, 12, 42] },
];
const EITHER_DUST: Where = { wide: [77, 99, 10, 80], narrow: [35, 65, 58, 88] };
// the room the line between the columns runs over: the width of the figures on a phone, their height on a wide stage
const EITHER_FIELD: Where = { wide: [3, 99, 10, 80], narrow: [3, 97, 12, 88] };
const EITHER_WHOLE_NAME: Where = { wide: [3, 71, 86, 94], narrow: [3, 97, 4, 11] };
const EITHER_DUST_NAME: Where = { wide: [77, 99, 86, 94], narrow: [3, 97, 91, 98] };

function either(s: Sheet): string[] {
  const figures: [Where, C][] = [
    [EITHER_WHOLE[0], FIGURES.circle],
    [EITHER_WHOLE[1], FIGURES.rabbit],
    [EITHER_WHOLE[2], FIGURES.branch],
    [EITHER_DUST, FIGURES.dust],
  ];
  const drawn = figures.map(([where, c]) => {
    const box = fitFigure(boxOf(s, where), 1);
    s.layer(box, figureLayer(c));
    return s.frame(box.x0, box.y0, box.x1, box.y1, { tone: "muted" });
  });
  // the line between the columns: upright on a wide stage, across on a phone
  const [last, alone, field] = [boxOf(s, EITHER_WHOLE[2]), boxOf(s, EITHER_DUST), boxOf(s, EITHER_FIELD)];
  const [top, bottom] = [boxOf(s, EITHER_WHOLE_NAME), boxOf(s, EITHER_DUST_NAME)];
  if (s.narrow) s.seg(field.x0, (last.y0 + alone.y1) / 2, field.x1, (last.y0 + alone.y1) / 2, { tone: "ink" });
  else s.seg((last.x1 + alone.x0) / 2, field.y0, (last.x1 + alone.x0) / 2, field.y1, { tone: "ink" });
  s.label("whole.name", (top.x0 + top.x1) / 2, (top.y0 + top.y1) / 2, { align: "center" });
  s.label("dust.name", (bottom.x0 + bottom.x1) / 2, (bottom.y0 + bottom.y1) / 2, { align: "center" });
  return drawn;
}

// --- steps 14 and 15, test and try ---

// the orbit of zero on a plane that holds the circle of radius 2, its outcome in words, the step it leaves at, and beside them the figure for the same c
const TEST_PLANE: Where = { wide: [3, 54, 4, 96], narrow: [2, 98, 1, 58] };
const TEST_ROWS: Where = { wide: [58, 98, 3, 35], narrow: [4, 60, 60, 86] };
const TEST_RECORD: Where = { wide: [58, 98, 37, 47], narrow: [4, 96, 87, 99] };
const TEST_SMALL: Where = { wide: [62, 94, 50, 98], narrow: [62, 98, 60, 86] };
const ORBIT_POINTS = 60;
const ESCAPE_RADIUS_NUMBER = 2;
const CIRCLE_WEIGHT = 1.5;
// the clear space between the rows of the record, in stage units: two plates and a gap, so the rows never touch
const ROW_GAP = 2.5;
// a name is measured a little wider than the table of widths of a glyph says, so what stands after it keeps clear
const NAME_WIDER = 1.2;

/** the outcome of the orbit of zero as the number the row of the outcome shows: 1 where it leaves, 0 where it stays */
const leaving = (c: C): number => (isWhole(c) ? 0 : 1);

type Rows = {
  /** the pose an act lays for a value of c: the outcome, and the step of leaving with its name */
  at: (c: C) => Record<string, object>;
};

/**
 * the rows of the record of the test, one under another in a box: the name of the orbit, its outcome in words, and where it leaves, the step with its name, which stands
 * only for a c at which zero leaves (`live`, a step with an action that changes c); the outcome is a number the format of which gives the word, so the word is always the
 * outcome of the orbit that is drawn
 */
function testRows(s: Sheet, box: Box, c0: C, live: boolean): Rows {
  const [lab, num, gap] = [heightOf(s, "label"), heightOf(s, "number"), ROW_GAP];
  const words = ["fate.stay", "fate.escape"].map((id) => {
    s.book.words.add(id);
    s.words.add(id);
    return s.book.word(id);
  });
  const top = box.y1 - gap;
  s.label("zero.orbit", box.x0, top - lab / 2, { align: "left" });
  const fate = readNumber(s, "fate", (v) => words[v > 0 ? 1 : 0], [box.x0, top - lab - gap - num / 2], leaving(c0), "ink", undefined, { align: "left", solo: true });
  const level = top - lab - gap - num - gap - num / 2;
  const options = live ? { off: true, solo: true } : {};
  const name = s.label("escape.step", box.x0, level, { align: "left", ...options });
  const steps = s.num(box.x0 + widthOf(s, s.book.word("escape.step"), "label") * NAME_WIDER + gap, level, Math.max(0, leavesAt(c0)), { whole: true, tone: "ink", align: "left", ...options });
  return {
    at: (c) => ({ [fate]: { value: leaving(c) }, ...(live ? { [name]: { alpha: leaving(c) }, [steps]: { alpha: leaving(c), value: Math.max(0, leavesAt(c)) } } : {}) }),
  };
}

type Zero = { kit: Kit; orbit: string; figure: string; rows: Rows };

/** the plane with the circle of radius 2, zero and its orbit for c, the rows of the record beside it, and the small figure for the same c */
function zeroTest(s: Sheet, c0: C, live: boolean): Zero {
  const kit = kitOn(s, planeBoxOf(s, TEST_PLANE), TEST_SPEC);
  const [centre, unit] = [kit.at(null, [0, 0]), unitOn(kit)];
  s.own("circle2_ink", circleOf(ROLE_TONES.ink, CIRCLE_WEIGHT), { cx: centre[0], cy: centre[1], r: ESCAPE_RADIUS_NUMBER * unit });
  const orbit = s.own("orbit_ink", orbitItem(TEST_SPEC, ORBIT_POINTS, "ink"), { ...propsOf(kit.plane.box), zx: 0, zy: 0, cre: c0[0], cim: c0[1] }, { solo: true });
  const zero = pointOn(s, kit, [0, 0], undefined, { tone: "two", size: 6 });
  s.tag(zero, "0", { tone: "ink" });
  const rows = testRows(s, boxOf(s, TEST_ROWS), c0, live);
  const small = fitFigure(boxOf(s, TEST_SMALL), 1);
  const view = { vx: 0, vy: 0, vw: JULIA_SPEC.xMax - JULIA_SPEC.xMin };
  const figure = s.own("moving", MOVING.item, { ...propsOf(small), cre: c0[0], cim: c0[1], ...view }, { solo: true });
  s.frame(small.x0, small.y0, small.x1, small.y1, { tone: "muted" });
  return { kit, orbit, figure, rows };
}

function test(s: Sheet): string[] {
  const c = FIGURES.dust;
  const { kit } = zeroTest(s, c, false);
  // the number c under the rows
  recordOf(s, c, boxOf(s, TEST_RECORD));
  s.need(lazyOf(() => MOVING.warm({ ...propsOf(fitFigure(boxOf(s, TEST_SMALL), 1)), cre: c[0], cim: c[1], vx: 0, vy: 0, vw: JULIA_SPEC.xMax - JULIA_SPEC.xMin })));
  return [kit.plane.axes];
}

function tryStep(s: Sheet): string[] {
  const start = TRY_CHOICES[ACT_RANGE_B.try.start];
  const { kit, orbit, figure, rows } = zeroTest(s, start, true);
  // a record of c for each of the four choices; the one of the choice stands
  const place = boxOf(s, TEST_RECORD);
  const records = TRY_CHOICES.map((c) => recordOf(s, c, place, { off: true, solo: true }));
  s.act("try", (v) => {
    const c = TRY_CHOICES[Math.round(v)];
    return {
      [orbit]: { cre: c[0], cim: c[1] },
      [figure]: { cre: c[0], cim: c[1] },
      ...rows.at(c),
      ...Object.fromEntries(records.map((name, k) => [name, { alpha: k === Math.round(v) ? 1 : 0 }])),
    };
  });
  const small = fitFigure(boxOf(s, TEST_SMALL), 1);
  s.need(
    lazyOf(() =>
      TRY_CHOICES.forEach((c) => MOVING.warm({ ...propsOf(small), cre: c[0], cim: c[1], vx: 0, vy: 0, vw: JULIA_SPEC.xMax - JULIA_SPEC.xMin })),
    ),
  );
  return [kit.plane.axes];
}

// --- step 16, walk ---

const WALK_FIGURE: Where = { wide: [2, 40, 4, 96], narrow: [2, 50, 1, 43] };
const WALK_ORBIT: Where = { wide: [41, 79, 4, 96], narrow: [50, 98, 1, 43] };
const WALK_ROWS: Where = { wide: [81, 99, 8, 70], narrow: [4, 60, 46, 76] };
const WALK_NOTE: Where = { wide: [81, 99, 74, 94], narrow: [62, 98, 50, 66] };

/** the figure for c on a plane of starts that stands in a box of its own: the item and the sharp picture of its start, worked out a step ahead */
function figureOn(s: Sheet, kit: Kit, c: C): string {
  const [inner, window] = [propsOf(layerBox(kit.plane.box)), viewOf(kit.spec)];
  const view = { vx: window.x, vy: window.y, vw: window.w };
  s.need(lazyOf(() => MOVING.warm({ ...inner, cre: c[0], cim: c[1], ...view })));
  return s.own("moving", MOVING.item, { ...inner, cre: c[0], cim: c[1], ...view }, { solo: true });
}

function walk(s: Sheet): string[] {
  const start: C = [ACT_RANGE_B.walk.start, 0];
  const left = kitOn(s, planeBoxOf(s, WALK_FIGURE), STARTS_WIDE);
  const figure = figureOn(s, left, start);
  // the point c moves along the horizontal axis of the plane of starts
  const mark = pointOn(s, left, start, undefined, { tone: "two", size: 5, solo: true });
  s.tag(mark, "c", { tone: "ink", sides: ["right below", "right above"] });
  const right = kitOn(s, planeBoxOf(s, WALK_ORBIT), TEST_SPEC);
  const [centre, unit] = [right.at(null, [0, 0]), unitOn(right)];
  // the circle of radius 2 stands on a wide stage; on a phone the two planes are small and the name of the horizontal axis would stand over it
  s.own("circle2_ink", circleOf(ROLE_TONES.ink, CIRCLE_WEIGHT), { cx: centre[0], cy: centre[1], r: ESCAPE_RADIUS_NUMBER * unit }, { hide: true });
  const orbit = s.own("orbit_ink", orbitItem(TEST_SPEC, ORBIT_POINTS, "ink"), { ...propsOf(right.plane.box), zx: 0, zy: 0, cre: start[0], cim: start[1] }, { solo: true });
  pointOn(s, right, [0, 0], undefined, { tone: "two", size: 6 });
  const rows = testRows(s, boxOf(s, WALK_ROWS), start, true);
  s.act("walk", (v) => ({
    [figure]: { cre: v },
    [mark]: { x: left.at(null, [v, 0])[0] },
    [orbit]: { cre: v },
    ...rows.at([v, 0]),
  }));
  // the number c as a record that follows the drawn point, so it can never disagree with the picture
  const note = boxOf(s, WALK_NOTE);
  s.record((v) => `c=${texNumber(v, 2)}`, start[0], (read) => left.numbersOf(read, mark)[0], (note.x0 + note.x1) / 2, (note.y0 + note.y1) / 2, { chars: 7 });
  return [left.plane.axes, right.plane.axes, mark];
}

// --- step 17, mark ---

// on a phone the two planes stand one under the other, each with its name under it
const MARK_STARTS: Where = { wide: [2, 48, 4, 84], narrow: [4, 96, 1, 40] };
const MARK_VALUES: Where = { wide: [52, 98, 4, 84], narrow: [4, 96, 52, 93.5] };
const MARK_STARTS_NAME: Where = { wide: [2, 48, 86, 94], narrow: [4, 96, 41, 46.5] };
const MARK_VALUES_NAME: Where = { wide: [52, 98, 86, 94], narrow: [4, 96, 94, 99.5] };

function mark(s: Sheet): string[] {
  const left = kitOn(s, planeBoxOf(s, MARK_STARTS), STARTS_WIDE);
  const figure = figureOn(s, left, MARK_START);
  const right = kitOn(s, planeBoxOf(s, MARK_VALUES), MARK_SPEC);
  // the marks left by the tested values, under the point that is dragged
  const tried = s.own("tried", triedItem(MARK_SPEC), { ...propsOf(right.plane.box), ...zoneProps(nameZone(s, right)), n: 0 }, { solo: true });
  const grab = moverOn(s, right, MARK_START, { x: "markRe", y: "markIm" }, undefined, { tone: "one" });
  // the figure follows the point c, and the marks are the values of the acts: the same values the page keeps, so a mark can never disagree with the point that laid it
  s.act("markRe", (v) => ({ [figure]: { cre: v } }));
  s.act("markIm", (v) => ({ [figure]: { cim: v } }));
  s.act("markN", (v) => ({ [tried]: { n: v } }));
  SLOT_ACTS.re.forEach((name, k) => s.act(name, (v) => ({ [tried]: { [`re${k}`]: v } })));
  SLOT_ACTS.im.forEach((name, k) => s.act(name, (v) => ({ [tried]: { [`im${k}`]: v } })));
  const [startsName, valuesName] = [boxOf(s, MARK_STARTS_NAME), boxOf(s, MARK_VALUES_NAME)];
  s.label("starts.plane", (startsName.x0 + startsName.x1) / 2, (startsName.y0 + startsName.y1) / 2, { align: "center" });
  s.label("values.plane", (valuesName.x0 + valuesName.x1) / 2, (valuesName.y0 + valuesName.y1) / 2, { align: "center" });
  return [right.plane.axes, grab.dot, left.plane.axes];
}

// --- step 18, map ---

const VALUES_BIG: Where = { wide: [8, 92, 4, 96], narrow: [4, 96, 1, 97] };

function map(s: Sheet): string[] {
  const kit = kitOn(s, planeBoxOf(s, VALUES_BIG), VALUES_SPEC);
  const tested = s.own("tested", testedItem(VALUES_SPEC), { ...propsOf(kit.plane.box), ...zoneProps(nameZone(s, kit)), count: testedAfter(ACT_RANGE_B.more.start) }, { solo: true });
  s.act("more", (v) => ({ [tested]: { count: testedAfter(v) } }));
  return [kit.plane.axes, tested];
}

// --- step 19, dim ---

// the three figures in a row on a wide stage and one under another on a phone, each with the name of the dimension and its number
const DIM_FIGURES: { c: C; figure: Where; note: Where }[] = [
  { c: FIGURES.circle, figure: { wide: [3, 33, 6, 70], narrow: [4, 36, 1, 33] }, note: { wide: [3, 33, 72, 96], narrow: [38, 98, 1, 33] } },
  { c: FIGURES.crumpled, figure: { wide: [35, 65, 6, 70], narrow: [4, 36, 34, 66] }, note: { wide: [35, 65, 72, 96], narrow: [38, 98, 34, 66] } },
  { c: FIGURES.branch, figure: { wide: [67, 97, 6, 70], narrow: [4, 36, 67, 99] }, note: { wide: [67, 97, 72, 96], narrow: [38, 98, 67, 99] } },
];

function dim(s: Sheet): string[] {
  const [lab, num, gap] = [heightOf(s, "label"), heightOf(s, "number"), nameGap(s)];
  s.need(lazyOf(() => DIM_FIGURES.map(({ c }) => boundaryDimension(c))));
  const heroes: string[] = [];
  DIM_FIGURES.forEach(({ c, figure, note }) => {
    const box = fitFigure(boxOf(s, figure), 1);
    s.layer(box, figureLayer(c));
    heroes.push(s.frame(box.x0, box.y0, box.x1, box.y1, { tone: "muted" }));
    const area = boxOf(s, note);
    // the name over its number, centred: beside the figure on a phone, where the name is set in two lines, and under it on a wide stage
    const x = (area.x0 + area.x1) / 2;
    const rows = s.narrow ? 2 : 1;
    const high = lab + (rows - 1) * lab * LINE_STEP;
    const top = s.narrow ? (area.y0 + area.y1) / 2 + (high + gap + num) / 2 : area.y1 - gap;
    s.caption("edge.dim", x, top - lab / 2, rows);
    const value = s.num(x, top - high - gap - num / 2, 1, { fixed: 2, tone: "ink", align: "center", solo: true });
    // the number is the count of the cells over the points of the boundary, read when the step is shown
    s.link(value, "value", () => boundaryDimension(c));
    heroes.push(value);
  });
  return heroes;
}

// --- step 20, next ---

function next(s: Sheet): string[] {
  const kit = kitOn(s, planeBoxOf(s, VALUES_BIG), VALUES_SPEC);
  const layer = s.layer(layerBox(kit.plane.box), valuesLayer(true));
  return [kit.plane.axes, layer];
}

export const SECOND: Plan[] = [
  { id: "thin", layout: "pair", build: thin },
  { id: "dust", layout: "pair", acts: ["dust"], build: dust },
  { id: "either", layout: "solo", build: either },
  { id: "test", layout: "pair", build: test },
  { id: "try", layout: "pair", acts: ["try"], build: tryStep },
  { id: "walk", layout: "pair", acts: ["walk"], build: walk },
  { id: "mark", layout: "pair", acts: MARK_ACTS, build: mark },
  { id: "map", layout: "solo", acts: ["more"], build: map },
  { id: "dim", layout: "solo", build: dim },
  { id: "next", layout: "solo", build: next },
];

export { SECOND_START };
