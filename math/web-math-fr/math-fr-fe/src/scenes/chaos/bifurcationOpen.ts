import { APPROACH, DIGITS, LEVEL, QUAD_RS, R_LO, R_THREE, SLIDERS, START, YEARS, colOf } from "@/scenes/chaos/bifurcationData";
import { RUN_DEF, boxProps, drive, geoOf, hold, marker, middle, overRow, rowOf, rx, ruleMap, splitMarks, up, yearChart } from "@/scenes/chaos/bifurcationParts";
import type { Box, Geo } from "@/scenes/chaos/bifurcationParts";
import { runOf } from "@/scenes/chaos/diagram";
import { titleSpots, unitsOf } from "@/scenes/stage/frames";
import { plainTo } from "@/scenes/stage/plain";
import { ENTER_AFTER } from "@/scenes/stage/sheet";
import type { Plan, Sheet } from "@/scenes/stage/sheet";

/**
 * steps 1 to 5 of the page on the bifurcations (map, column, sweep, split, again): the empty map with the four settings of the page before, one column of it worked out
 * from the run of the rule year by year, the map filled as the setting is turned, its first split, and the two after it
 */

// the timing of the step column, in seconds from its entry: the run is drawn, the level it settles on is marked, a dot flies from the chart to the map, and the column appears
const SERIES_AT = ENTER_AFTER;
const SERIES_OVER = 2;
const LEVEL_AT = 3;
const DOT_AT = 3.4;
const FLY_AT = 3.8;
const FLY_OVER = 0.9;
const FADE = 0.4;
const LANDED_AT = FLY_AT + 2 * FLY_OVER;
// the number of the column is written after the map has taken its box
const NUMBER_AT = LANDED_AT + 2 * FADE;
// the opacity of the shade over the years of the approach
const SHADE = 0.25;
// the gap between a number and the thing it stands beside, and the length of a tick on an axis, in pixels
const BESIDE_PX = 10;
const TICK_PX = 3;
// the shade stops this far short of the top of the chart, so the title of the vertical axis stands clear of it
const SHADE_GAP = 0.3;
// where the number of each of the four settings stands against its tick
const ALIGNS = ["center", "right", "right", "left"] as const;

const beside = (s: Sheet): number => unitsOf(s.narrow, BESIDE_PX);
const tick = (s: Sheet): number => unitsOf(s.narrow, TICK_PX);

/** the box of the small chart of the setting number k in the row of four */
const quadBox = (g: Geo, k: number): Box => ({ x0: g.quad.x0 + k * g.quad.pitch, y0: g.quad.y0, x1: g.quad.x0 + k * g.quad.pitch + g.quad.w, y1: g.quad.y1 });

// --- step 1, map ---

function mapStep(s: Sheet): string[] {
  const g = geoOf(s.narrow);
  const map = ruleMap(s, g.map, -1);
  hold(s, map, "reach", -1);
  const runs = QUAD_RS.map((r, k) => {
    const b = quadBox(g, k);
    const x = rx(g.map, r);
    s.frame(b.x0, b.y0, b.x1, b.y1, { tone: "muted" });
    const run = s.own("run", RUN_DEF, { ...boxProps(b), r, n: YEARS });
    s.num(middle(b.x0, b.x1), rowOf(s, b, 0), r, { tone: "ink" });
    // the setting stands on the axis of the map under a tick, with its number, and a line joins it to its chart
    // on a phone every second setting has its number in the second row, centred on its tick, so no two numbers stand close; the tick runs down to it
    const row = s.narrow && k % 2 === 1 ? 1 : 0;
    s.seg(x, g.map.y0, x, row ? overRow(s, g.map, row) : g.map.y0 - tick(s), { tone: "muted" });
    // two settings close together keep their numbers on the outer sides of their ticks
    if (k > 0) s.num(x, rowOf(s, g.map, row), r, { tone: "ink", align: ALIGNS[k] });
    return run;
  });
  return [map, ...runs];
}

// --- step 2, column ---

function columnStep(s: Sheet): string[] {
  const g = geoOf(s.narrow);
  const map = ruleMap(s, g.map, -1);
  s.cue(map, "reach", 0, LANDED_AT, FADE);
  const { run } = yearChart(s, g, R_LO, null, 0);
  // the run is drawn year by year, from the moment the step has come in
  s.cue(run, "n", YEARS, SERIES_AT, SERIES_OVER);
  const [years, approach] = [g.year.x1 - g.year.x0, ((g.year.x1 - g.year.x0) * APPROACH) / YEARS];
  const shade = s.bar(g.year.x0 + approach / 2, g.year.y0, g.year.y1 - g.year.y0 - SHADE_GAP, approach, { tone: "muted", off: true });
  s.cue(shade, "alpha", SHADE, ENTER_AFTER, FADE);
  s.label("approach.name", g.year.x0 + approach / 2, g.year.y0 - titleSpots(s.narrow).down, { align: "center" });
  // the level the run settles on is a line across the chart, with its number at its end
  const level = up(g.year, LEVEL);
  s.seg(g.year.x0, level, g.year.x0 + years, level, { tone: "muted", at: LEVEL_AT });
  s.num(g.year.x1 + beside(s), level, LEVEL, { tone: "ink", align: "left", digits: DIGITS, at: LEVEL_AT });
  // a dot leaves the end of that line, goes up to the height of the share on the map, then across to the column of the setting, where its number is written
  const target: [number, number] = [rx(g.map, R_LO), up(g.map, LEVEL)];
  const dot = s.dot(g.year.x1, level, { tone: "two", off: true });
  s.cue(dot, "alpha", 1, DOT_AT, FADE);
  s.cue(dot, "y", target[1], FLY_AT, FLY_OVER);
  s.cue(dot, "x", target[0], FLY_AT + FLY_OVER, FLY_OVER);
  const landed = s.num(target[0] + beside(s), target[1], LEVEL, { tone: "ink", align: "left", digits: DIGITS, off: true });
  s.cue(landed, "alpha", 1, NUMBER_AT, FADE);
  return [map, run, dot];
}

// --- steps 3 to 5, the map filled as the setting is turned ---

/** the record of the setting beside the chart of years, which follows the run drawn in it */
function recordOf(s: Sheet, g: Geo, run: string): string {
  return s.record((value) => `r=${plainTo(value, 2)}`, 0, (read) => read.value(run, "r"), g.record[0], g.record[1], { chars: 7 });
}

function sweepStep(s: Sheet): string[] {
  const g = geoOf(s.narrow);
  const start = SLIDERS.sweep.start;
  const map = ruleMap(s, g.map, colOf(start));
  drive(s, map, "reach", "sweep", colOf, start);
  // faint upright lines tell the columns apart while the map fills
  s.cue(map, "lines", 1, ENTER_AFTER, FADE);
  const { run } = yearChart(s, g, start, "sweep");
  recordOf(s, g, run);
  return [map, run];
}

/** the two levels the run of a setting ends on, lower first */
const levelsAt = (r: number): number[] => {
  const run = runOf(r, START, YEARS);
  return [run[YEARS - 1], run[YEARS]].sort((a, b) => a - b);
};

function splitStep(s: Sheet): string[] {
  const g = geoOf(s.narrow);
  const start = SLIDERS.split.start;
  const map = ruleMap(s, g.map, colOf(start));
  drive(s, map, "reach", "split", colOf, start);
  const { run } = yearChart(s, g, start, "split");
  recordOf(s, g, run);
  // the first split of the map is marked on its axis, and named just under its number
  const mark = marker(s, "mk_three", g.map, R_THREE);
  s.label("split.name", rx(g.map, R_THREE), rowOf(s, g.map, s.narrow ? 2 : 1), { align: "center", tone: "ink" });
  // the two levels of the run are the two dots of the column of the setting: each has a dot of the same colour on the chart of years, on the year the run stands at that level, so no line has to cross the numbers and the titles between them
  const pairs = [0, 1].map((k) => ({ k, dot: s.dot(g.map.x0, g.map.y0, { tone: "two", trail: 0 }), mate: s.dot(g.year.x1, g.year.y0, { tone: "two", trail: 0 }) }));
  s.act("split", (value) => {
    const levels = levelsAt(value);
    const run = runOf(value, START, YEARS);
    const at = rx(g.map, value);
    return Object.fromEntries(
      pairs.flatMap(({ k, dot, mate }) => {
        const year = Math.abs(run[YEARS] - levels[k]) <= Math.abs(run[YEARS - 1] - levels[k]) ? YEARS : YEARS - 1;
        return [[dot, { x: at, y: up(g.map, levels[k]) }], [mate, { x: g.year.x0 + (year / YEARS) * (g.year.x1 - g.year.x0), y: up(g.year, levels[k]) }]];
      }),
    );
  });
  return [map, run, mark.line];
}

function againStep(s: Sheet): string[] {
  const g = geoOf(s.narrow);
  const start = SLIDERS.again.start;
  const map = ruleMap(s, g.map, colOf(start));
  drive(s, map, "reach", "again", colOf, start);
  const { run } = yearChart(s, g, start, "again");
  recordOf(s, g, run);
  // the three places where the line splits are marked on the axis, each with its number as the text writes it
  splitMarks(s, g.map);
  return [map, run];
}

export const OPEN: Plan[] = [
  { id: "map", layout: "pair", build: mapStep },
  { id: "column", layout: "pair", build: columnStep },
  { id: "sweep", layout: "pair", acts: ["sweep"], build: sweepStep },
  { id: "split", layout: "pair", acts: ["split"], build: splitStep },
  { id: "again", layout: "pair", acts: ["again"], build: againStep },
];
