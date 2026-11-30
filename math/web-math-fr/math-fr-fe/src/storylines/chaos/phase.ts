import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the phase page of the chaos topic.
 * fade: parts of the picture, 0 to 1, eased by the page: the swing, the plane of states, the plane
 * split in two, and the two planes folded back into one. set: values that switch at once: the
 * number of the step, so the scene can time the order of a step from its entry; the friction of
 * the swing; the count of starts placed on the plane. top: which line stands above the picture.
 * act: the one thing the reader can do on this step.
 */
export type Fade = {
  swing: number;
  plane: number;
  split: number;
  fold: number;
};
export type Set = { step: number; friction: number; placed: number };
export type Top = "friction" | "click";
export type Act = "friction" | "click";

const FRICTION = 0.3;
const at = (step: number): Set => ({ step, friction: FRICTION, placed: 0 });
const PLANE: Fade = { swing: 1, plane: 1, split: 0, fold: 0 };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "two",
    say: L("To know what a swing does next, its position is not enough. At the lowest place it may be at rest or flying through. Two numbers are needed: where it is and how fast it moves. Together they are called the state."),
    fade: { ...PLANE, plane: 0 },
    set: at(0),
    top: null,
    act: null,
  },
  {
    id: "point",
    say: L("Put the position along the bottom and the speed up the side. Now the whole state is one point."),
    fade: PLANE,
    set: at(1),
    top: null,
    act: null,
  },
  {
    id: "loop",
    say: L("Without friction the swing repeats for ever, and the point goes round a closed loop. One trip round is one full swing."),
    fade: PLANE,
    set: at(2),
    top: null,
    act: null,
  },
  {
    id: "friction",
    say: L("Add friction. Each swing is smaller than the last, and the point spirals inward to the centre: the swing at rest."),
    fade: PLANE,
    set: at(3),
    top: "friction",
    act: "friction",
  },
  {
    id: "strokes",
    say: L("Every place in the plane has its own direction: the rule says where a state there goes next. Short strokes show it. Time has no axis in this picture."),
    fade: PLANE,
    set: at(4),
    top: null,
    act: null,
  },
  {
    id: "click",
    say: L("Click anywhere to place a start and watch where it goes. With friction every start ends at the same point."),
    fade: PLANE,
    set: at(5),
    top: "click",
    act: "click",
  },
  {
    id: "driven",
    say: L("A self-driven swing is different: small swings grow and large ones shrink. Every start, from inside or from outside, winds onto one loop. A clock and a heartbeat work this way."),
    fade: PLANE,
    set: at(6),
    top: null,
    act: null,
  },
  {
    id: "fates",
    say: L("These are the fates a state can have in a plane: rest at a point, or circle a loop. A place that pulls nearby states in is called an attractor."),
    fade: { ...PLANE, swing: 0, split: 1 },
    set: at(7),
    top: null,
    act: null,
  },
  {
    id: "next",
    say: L("In a plane two paths can never cross, so nothing wilder can happen. With three quantities there is room for it. The next page shows what."),
    fade: { ...PLANE, swing: 0, split: 1, fold: 1 },
    set: at(8),
    top: null,
    act: null,
  },
];
