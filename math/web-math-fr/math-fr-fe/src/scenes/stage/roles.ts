import { INK, MUTED, ONE, SKY, TWO } from "@/lib/draw";

/**
 * the colours of the roles on every picture of the topic, set in this one place and read when a picture is drawn, so they follow the theme.
 * a quantity is drawn in `one`, its derivative or its speed in `two`, a second beginning or a comparison in `sky`, an exact answer and the axes
 * in `ink`, and whatever helps in `muted`
 */
export const ROLE_TONES = { ink: () => INK, muted: () => MUTED, one: () => ONE, two: () => TWO, sky: () => SKY };

/** the name of a role of colour */
export type Tone = keyof typeof ROLE_TONES;
