import { L } from "@/lib/lang";
import type { StoryStep } from "@/lib/storyline";

/**
 * the story of the birthdays page of the probability topic.
 * fade: parts of the picture, 0 to 1, eased by the page; each step raises the part that moves on it,
 * and a part that later steps build on stays at 1. set: values that switch at once.
 * top: which line stands above the picture. act: the one thing the reader can do on this step.
 */
export type Fade = {
  room: number;
  star: number;
  web: number;
  enter: number;
  miss: number;
  half: number;
  rooms: number;
  curve: number;
  end: number;
};
export type Set = { people: number; room: number };
export type Top = "guess" | "given" | "pairs" | "miss" | "half" | "rooms" | "size";
export type Act = "room" | "people";

const NONE: Fade = { room: 0, star: 0, web: 0, enter: 0, miss: 0, half: 0, rooms: 0, curve: 0, end: 0 };
const SET: Set = { people: 23, room: 0 };

export const STEPS: StoryStep<Fade, Set, Top, Act>[] = [
  {
    id: "guess",
    say: L("A year has 365 days. A first guess says a shared birthday needs about 180 people, half of the days. The real answer is 23."),
    fade: NONE,
    set: SET,
    top: "guess",
    act: null,
  },
  {
    id: "given",
    say: L("The guess answers a different question: does anyone share a birthday with one given person? Each other person has 1 chance in 365, and 23 people are far too few for that."),
    fade: { ...NONE, room: 1, star: 1 },
    set: SET,
    top: "given",
    act: null,
  },
  {
    id: "any",
    say: L("But the question allows any two people to match. Every pair is a separate chance, and there are many more pairs than people."),
    fade: { ...NONE, room: 1, star: 1, web: 1 },
    set: SET,
    top: null,
    act: null,
  },
  {
    id: "pairs",
    say: L("Each new person forms a pair with everyone already in the room. For 23 people that makes 253 pairs."),
    fade: { ...NONE, room: 1, star: 1, web: 1, enter: 1 },
    set: SET,
    top: "pairs",
    act: null,
  },
  {
    id: "miss",
    say: L("It is easier to count the opposite: nobody matches. The second person must miss 1 taken day, the third must miss 2, the fourth 3, and all of this must hold at once."),
    fade: { ...NONE, room: 1, star: 1, web: 1, enter: 1, miss: 1 },
    set: SET,
    top: "miss",
    act: null,
  },
  {
    id: "half",
    say: L("Multiplied together for 23 people, these chances leave 49 in 100 for no match. So a match has 51 in 100."),
    fade: { ...NONE, room: 1, star: 1, web: 1, enter: 1, miss: 1, half: 1 },
    set: SET,
    top: "half",
    act: null,
  },
  {
    id: "room",
    say: L("Fill a room at random. In about half of the rooms two people land on the same day."),
    fade: { ...NONE, room: 1, star: 1, web: 1, enter: 1, miss: 1, half: 1, rooms: 1 },
    set: SET,
    top: "rooms",
    act: "room",
  },
  {
    id: "size",
    say: L("Change the number of people. At 50 a match has 97 chances in 100. At 70 it has 999 in 1000."),
    fade: { ...NONE, room: 1, star: 1, web: 1, enter: 1, miss: 1, half: 1, rooms: 1, curve: 1 },
    set: SET,
    top: "size",
    act: "people",
  },
  {
    id: "next",
    say: L("The surprise came from counting people where pairs had to be counted. The next page holds a similar trap: an accurate test whose positive result is usually wrong."),
    fade: { ...NONE, room: 1, star: 1, web: 1, enter: 1, miss: 1, half: 1, rooms: 1, curve: 1, end: 1 },
    set: SET,
    top: null,
    act: null,
  },
];
