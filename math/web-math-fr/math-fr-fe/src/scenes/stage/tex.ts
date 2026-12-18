/**
 * formulas with colours that follow the theme: a part of a formula in a colour is TeX whose colour is read when the text is made, so the pose
 * of a formula gets a `text` that is worked out each time the engine reads it
 */

/** a colour read when it is drawn */
export type Colour = () => string;

/** a part of a formula in a colour as TeX: the colour is read when the text is made */
export const inColour = (tone: Colour, tex: string): string => `\\textcolor{${tone()}}{${tex}}`;

/** a part of a formula: its tex and, if it has one, its colour */
export type Part = readonly [tex: string, tone?: Colour];

/** the tex of parts joined by `glue`; each coloured part is wrapped when this runs, so call it from the getter `liveTex` makes */
export const texOf = (parts: readonly Part[], glue = " "): string => parts.map(([tex, tone]) => (tone ? inColour(tone, tex) : tex)).join(glue);

type Pose = Record<string, number | string>;

/** the one way a formula's colours follow the theme: `pose` gets a `text` that is worked out each time the engine reads it. a spread of the result freezes the text; add values with `liveWith` */
export const liveTex = <T extends Pose>(pose: T, tex: () => string): T => Object.defineProperty({ ...pose }, "text", { get: tex, enumerable: true }) as T;

/**
 * objects laid one over the other, a later one over an earlier, with every getter kept as a getter: a spread reads the getter once and keeps its value,
 * so a pose laid over with a spread keeps the colours of the theme it was made in. every place that lays a pose over another uses this
 */
export const laid = (...layers: readonly (object | undefined)[]): Pose => {
  const out = {};
  for (const layer of layers) if (layer) Object.defineProperties(out, Object.getOwnPropertyDescriptors(layer));
  return out as Pose;
};

/** a live pose with more values, keeping its text getter */
export const liveWith = <T extends Pose>(pose: T, extra: Pose): T =>
  Object.defineProperty({ ...pose, ...extra }, "text", Object.getOwnPropertyDescriptor(pose, "text") as PropertyDescriptor) as T;
