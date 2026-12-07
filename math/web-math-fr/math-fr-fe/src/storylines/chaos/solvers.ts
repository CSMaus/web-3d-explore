import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the solvers page of the chaos topic.
 * fade: none, the engine holds every part of the picture itself.
 * set: the number of the step in the scene.
 * top: the line above the picture. act: the one thing the reader can do on this step.
 */
export type Fade = Record<string, number>;
export type Set = { step: number };
export type Top = never;
export type Act = "piece" | "halve" | "aim";

const NO_FADE: Fade = {};
const at = (step: number): Set => ({ step });

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "why",
    say: L("Games, animated films and weather forecasts all work out motion in short pieces, as the earlier pages did by hand. Before trusting the method, test it where the answer is known."),
    fade: NO_FADE,
    set: at(0),
    top: null,
    act: null,
  },
  {
    id: "spring",
    say: L("A weight on a spring with no friction swings the same way for ever. On the phase plane its state goes round one closed loop and returns exactly to the start. So the right answer is known in advance."),
    fade: NO_FADE,
    set: at(1),
    top: null,
    act: null,
  },
  {
    id: "euler",
    say: L("The simplest method was described by Leonhard Euler in 1768. Take the direction where the state stands, walk a short straight piece, and take the direction again. It is what the earlier pages did by hand."),
    fade: NO_FADE,
    set: at(2),
    top: null,
    act: "piece",
  },
  {
    id: "outward",
    say: L("On a loop every straight piece ends slightly outside. With 16 pieces a turn the path does not close. It spirals outward."),
    fade: NO_FADE,
    set: at(3),
    top: null,
    act: null,
  },
  {
    id: "cause",
    say: L("The cause shows on one piece. While the weight moves, the pull of the spring keeps changing. The method uses the pull from the start of the piece for all of it."),
    fade: NO_FADE,
    set: at(4),
    top: null,
    act: null,
  },
  {
    id: "energy",
    say: L("On the spring itself this means each swing is wider than the last. The error of the method creates energy out of nothing."),
    fade: NO_FADE,
    set: at(5),
    top: null,
    act: null,
  },
  {
    id: "midpoint",
    say: L("The midpoint method first walks half a piece to look ahead, takes the direction there, and uses it for the whole piece. Its path stays much closer to the loop."),
    fade: NO_FADE,
    set: at(6),
    top: null,
    act: null,
  },
  {
    id: "four",
    say: L("Around 1900 Carl Runge and Wilhelm Kutta went further: take the direction at 4 places inside the piece and average them. Their method is still in everyday use. At this scale its path cannot be told from the loop."),
    fade: NO_FADE,
    set: at(7),
    top: null,
    act: null,
  },
  {
    id: "halve",
    say: L("Halve the piece and watch the three errors. Euler's error halves. The midpoint error falls 4 times. The Runge-Kutta error falls 16 times."),
    fade: NO_FADE,
    set: at(8),
    top: null,
    act: "halve",
  },
  {
    id: "order",
    say: L("The factors 2, 4 and 16 are 2 multiplied by itself 1, 2 and 4 times. That count is called the order of the method."),
    fade: NO_FADE,
    set: at(9),
    top: null,
    act: null,
  },
  {
    id: "cost",
    say: L("Runge-Kutta takes the direction 4 times a piece and Euler once. For a tight accuracy Euler still needs far more work in total."),
    fade: NO_FADE,
    set: at(10),
    top: null,
    act: "aim",
  },
  {
    id: "tiny",
    say: L("Why not make the pieces tiny? Every piece costs time, and a forecast must be ready before the weather arrives. A better method gets the same accuracy with far fewer pieces."),
    fade: NO_FADE,
    set: at(11),
    top: null,
    act: null,
  },
  {
    id: "next",
    say: L("A good method stays on the loop. With it three quantities can be followed at once, and with three something new becomes possible."),
    fade: NO_FADE,
    set: at(12),
    top: null,
    act: null,
  },
];
