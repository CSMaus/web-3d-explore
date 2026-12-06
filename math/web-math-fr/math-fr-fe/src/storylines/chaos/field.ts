import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the field page of the chaos topic.
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * top: the line above the picture. act: the one thing the reader can do on this step.
 */
export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = "quarter" | "finer" | "start";

const NO_FADE: Fade = {};
const at = (step: number): Set => ({ step });

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "dose",
    say: L("There are 10 units of a medicine in the blood. The body removes it faster when there is more of it: the speed is 0.8 of the amount present, per hour. Right now that is 8 units an hour."),
    fade: NO_FADE,
    set: at(0),
    top: null,
    act: null,
  },
  {
    id: "naive",
    say: L("A first forecast: 8 units an hour, so after an hour 2 units are left. On the graph this is a straight line from 10 down to 2."),
    fade: NO_FADE,
    set: at(1),
    top: null,
    act: null,
  },
  {
    id: "wrong",
    say: L("The forecast is wrong. After a quarter of an hour 8 units are left, and the speed has dropped to 6.4 units an hour. Less medicine, slower removal. The speed cannot be taken once for the whole hour."),
    fade: NO_FADE,
    set: at(2),
    top: null,
    act: null,
  },
  {
    id: "quarters",
    say: L("Take the speed afresh every quarter of an hour: 10, then 8, 6.4, 5.12, and 4.10 after the hour. Not 2."),
    fade: NO_FADE,
    set: at(3),
    top: null,
    act: "quarter",
  },
  {
    id: "finer",
    say: L("Take it afresh every 5 minutes and the hour ends at 4.37. Still shorter pieces give values closer and closer to 4.49. That is the true answer."),
    fade: NO_FADE,
    set: at(4),
    top: null,
    act: "finer",
  },
  {
    id: "term",
    say: L("A rule that gives the speed of a quantity through the quantity itself is called a differential equation. Its answer is not a number. It is the whole curve of how the quantity changes."),
    fade: NO_FADE,
    set: at(5),
    top: null,
    act: null,
  },
  {
    id: "piece",
    say: L("The straight line of the first forecast is right only at its very start. Keep that short starting piece: it shows where the amount is heading at this moment. At 10 units the piece points steeply down. At 5 units it is half as steep."),
    fade: NO_FADE,
    set: at(6),
    top: null,
    act: null,
  },
  {
    id: "field",
    say: L("Draw such a piece for every amount and every moment. Together they form the direction field: the rule, drawn. The curve of the true answer runs along the pieces everywhere."),
    fade: NO_FADE,
    set: at(7),
    top: null,
    act: null,
  },
  {
    id: "starts",
    say: L("Start from another amount and the curve is different, but it follows the same field. Curves never cross: the start fixes the whole future."),
    fade: NO_FADE,
    set: at(8),
    top: null,
    act: "start",
  },
  {
    id: "half",
    say: L("One more thing shows on the curve. Every 52 minutes the amount halves, whatever it was: 10 becomes 5, 5 becomes 2.5. This is why a medicine is taken on a schedule."),
    fade: NO_FADE,
    set: at(9),
    top: null,
    act: null,
  },
  {
    id: "next",
    say: L("Here the speed depended on one quantity. A swing needs two at once: where it is and how fast it moves. That is the next page."),
    fade: NO_FADE,
    set: at(10),
    top: null,
    act: null,
  },
];
