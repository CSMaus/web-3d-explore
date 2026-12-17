import { HEATS, MEDIUM, PAPER_FROM, PAPER_SPAN, STRONG, WEAK, startDigits, weatherPartedAt } from "@/systems/lorenzStory";

/** what the reader can choose: the digits measured, and the heating by its place in the list of heatings */
export const DIGITS_RANGE = { min: startDigits(), max: startDigits() + 3, step: 1 };
export const HEAT_START = HEATS.indexOf(MEDIUM);
/** how many units of time the run of both starts covers when the reader sets it going, and its pace in units of time a second */
export const RUN_SPAN = 24;
export const RUN_PACE = 2.5;
export const YEAR_BUTTERFLY = 1972;
export const YEAR_COFFEE = 1961;

// the story's time in units of the system's time: where each step stops the first start, and the seconds each move takes
export const MODEL_END = 10;
export const WINGS_END = 32;
export const MODEL_OVER = MODEL_END / RUN_PACE;
export const WINGS_OVER = 4;
export const REWIND_OVER = 4;
export const TAPE_OVER = 4;
export const TAPE_GAP = 0.5;
export const BEGIN = 0.5;
// the older trace of a path is faint and only the last stretch of each path is strong
export const OLDER = 0.25;
export const TRAIL = 1.4;
// the strip of weather: the seconds the second run takes to be typed in, and the share of them at which the two weathers part
export const TYPE_OVER = 3;
export const PARTED_SHARE = (weatherPartedAt() - PAPER_FROM) / (PAPER_SPAN - PAPER_FROM);
// the clock of the pots that need no start: on to the end of the path
export const CLOCK_END = 32;
export const CLOCK_OVER = 13;
// the flame of each heating the reader can choose
export const FIRE = [0.3, 0.6, 1];
// the heatings by their place in the list the reader chooses from
export { HEATS, MEDIUM, STRONG, WEAK };
