import { CHAOS_R, FOUR_R, NUMBERED, START, TWO_R, YEARS_RUN, cycleOf } from "@/scenes/chaos/logisticData";
import { levelsItem, ruleItem, runItem, stairsItem } from "@/scenes/chaos/logisticItems";
import { MAP, RUN_YEARS, frameOf, gapOf, spread, textHeight } from "@/scenes/chaos/logisticKit";
import { mapIn, propsOf } from "@/scenes/stage/parts";
import { ENTER_AFTER } from "@/scenes/stage/sheet";
import type { Plan, Sheet } from "@/scenes/stage/sheet";

/**
 * steps 7 to 9 of the page on the logistic map (two, four, chaos): the rule run from the start of the page at a setting the reader chooses with a slider. the
 * run in years stands with the levels it settles on and their numbers, and the staircase on the map of the rule runs beside it. the three steps are one
 * picture at three starting settings, each with its own slider
 */

// the run and the staircase start a little after the step has settled in, and take this many seconds
const BEGIN = ENTER_AFTER + 0.2;
const RUN_OVER = 5;
// a number at a level stands this many stage units farther than its own height from the next one at the least: the plates of two texts keep a gap
const APART = 2.5;

// the run takes the whole field on a phone, which has no room for the map beside it: the map stands on a wide stage only
const SERIES_FRAME = { wide: [44, 91, 8, 92], narrow: [4, 78, 2, 98] } as const;
const MAP_FRAME = { wide: [3, 39, 8, 92], narrow: [4, 70, 52, 99] } as const;

function runStep(start: number, act: string) {
  return (s: Sheet): string[] => {
    const run = frameOf(s, SERIES_FRAME.wide, SERIES_FRAME.narrow, true);
    const map = frameOf(s, MAP_FRAME.wide, MAP_FRAME.narrow, true);
    const axes = s.graph(run, RUN_YEARS, { vertical: "axis.share", time: "axis.year" });
    s.graph(map, MAP, { vertical: "axis.following", time: "axis.this", hide: true });
    const [a, b] = [mapIn(map, MAP, 0, 0), mapIn(map, MAP, 1, 1)];
    s.seg(a[0], a[1], b[0], b[1], { tone: "muted", hide: true });
    const rule = s.own("rule", ruleItem, { r: start, ...propsOf(map) }, { hide: true });
    const stairs = s.own("stairs", stairsItem, { r: start, count: 0, ...propsOf(map) }, { hide: true });
    const levels = s.own("levels", levelsItem, { r: start, ...propsOf(run) });
    const series = s.own("series", runItem(START, "one", false), { r: start, count: 0, ...propsOf(run) });
    s.cue(stairs, "count", YEARS_RUN, BEGIN, RUN_OVER);
    s.cue(series, "count", YEARS_RUN, BEGIN, RUN_OVER);
    // the numbers of the levels stand right of the graph, from the lowest, each at the height of its level where they do not meet
    const slots = Array.from({ length: NUMBERED }, () => s.num(run.x1 + gapOf(s), run.y0, 0, { tone: "ink", align: "left", digits: 3, off: true }));
    const [num, apart] = [textHeight(s, "number"), APART + textHeight(s, "number")];
    s.act(act, (value) => {
      const cycle = cycleOf(value);
      const heights = spread(cycle.map((v) => mapIn(run, RUN_YEARS, 0, v)[1]), apart, run.y0 + num / 2, run.y1 - num / 2);
      const pose: Record<string, object> = { [rule]: { r: value }, [stairs]: { r: value }, [series]: { r: value }, [levels]: { r: value } };
      slots.forEach((name, k) => {
        pose[name] = k < cycle.length && cycle.length <= NUMBERED ? { y: heights[k], value: cycle[k], alpha: 1 } : { alpha: 0 };
      });
      return pose;
    });
    return [series, axes, levels];
  };
}

export const RUNS: Plan[] = [
  { id: "two", layout: "pair", acts: ["rTwo"], build: runStep(TWO_R, "rTwo") },
  { id: "four", layout: "pair", acts: ["rFour"], build: runStep(FOUR_R, "rFour") },
  { id: "chaos", layout: "pair", acts: ["rChaos"], build: runStep(CHAOS_R, "rChaos") },
];
