import type { Pen } from "@/components/Plot";
import type { Stage } from "@/scenes/kit";
import type { Point } from "@/scenes/stage/geometry";
import type { Mark, Side } from "@/scenes/stage/place";

/** what a kind draws with: the pen, and the stage the pen's canvas is fitted to */
export type Ctx = { pen: Pen; st: Stage };

export type DotItem = { kind: "dot"; colour: string };
export type SegmentItem = { kind: "segment"; colour: string; weight: number };
/** a broken line or curve through points worked out once, when the scene is made */
export type PathItem = { kind: "path"; pts: Point[]; colour: string; weight: number };
export type BarItem = { kind: "bar"; colour: string };
export type FrameItem = { kind: "frame"; colour: string; weight: number };
/** text; with `of` it stands beside the named item, where the shared placer finds clear room, else at its own x and y */
export type LabelItem = { kind: "label"; colour: string; align: CanvasTextAlign; of?: string; sides?: Side[]; first?: boolean };
export type NumberItem = { kind: "number"; colour: string; align: CanvasTextAlign; format: (value: number) => string };
/** a line with this many divisions, drawn from its first end by its share */
export type ScaleItem = { kind: "scale"; colour: string; divisions: number };
/** members shown at the group's own opacity times theirs; they show only while the group is named too */
export type GroupItem = { kind: "group"; members: readonly string[] };
export type CustomItem<P extends string = string> = {
  kind: "custom";
  props: readonly P[];
  draw: (ctx: Ctx, p: Record<P, number>) => void;
  marks?: (ctx: Ctx, p: Record<P, number>) => Mark[];
};
/** a picture under the canvas, such as a solid in three dimensions: nothing is drawn here, its held values are read with `layerValues` */
export type LayerItem<P extends string = string> = { kind: "layer"; props: readonly P[] };

export type Item = DotItem | SegmentItem | PathItem | BarItem | FrameItem | LabelItem | NumberItem | ScaleItem | GroupItem | CustomItem | LayerItem;
export type Items = Record<string, Item>;
export type Kind = Item["kind"];

/** the properties each kind of item has, besides alpha, which every item has */
type OwnProps = {
  dot: "x" | "y" | "size";
  segment: "x0" | "y0" | "x1" | "y1" | "draw";
  path: "x" | "y" | "draw";
  bar: "x" | "base" | "height" | "width";
  frame: "x0" | "y0" | "x1" | "y1";
  label: "x" | "y";
  number: "x" | "y" | "value";
  scale: "x0" | "y0" | "x1" | "y1" | "draw";
  group: never;
};

export type PropNames<I extends Item> = I extends { props: readonly (infer P)[] } ? P & string : I extends { kind: infer K extends keyof OwnProps } ? OwnProps[K] : never;
type Named<I extends Item> = PropNames<I> | "alpha";

/** the values of one item in a pose; a label may also carry its text */
export type PoseOf<I extends Item> = { [P in Named<I>]?: number } & (I extends LabelItem ? { text?: string } : unknown);
/** the items shown on a step and the values they have there; an item not named is not shown */
export type Pose<Is extends Items> = { [K in keyof Is]?: PoseOf<Is[K]> };

/** at this many seconds from the entry of the step, the property of the item moves to a value over some seconds */
export type Cue<Is extends Items> = {
  [K in keyof Is & string]: { at: number; item: K; prop: Named<Is[K]>; to: number; over?: number };
}[keyof Is & string];

/** what a button or slider changes: its starting value, and the values it puts in the pose */
export type Act<Is extends Items> = { start: number; pose: (value: number) => Pose<Is> };

export type Step<Is extends Items> = { id: string; pose: Pose<Is>; cues?: Cue<Is>[]; acts?: string[] };

/** the reading of the drawn picture a link takes its number from */
export type Read<Is extends Items> = {
  /** the opacity an item is drawn with, groups included */
  alpha: (item: keyof Is & string) => number;
  value: <K extends keyof Is & string>(item: K, prop: Named<Is[K]>) => number;
};

/** a property whose value is worked out from the drawn picture on every frame, so it can never disagree with it */
export type Link<Is extends Items> = {
  [K in keyof Is & string]: { item: K; prop: Exclude<Named<Is[K]>, "alpha">; of: (read: Read<Is>) => number };
}[keyof Is & string];

export type Scene<Is extends Items> = {
  items: Is;
  steps: Step<Is>[];
  acts: Record<string, Act<Is>>;
  links: Link<Is>[];
};

export type Props = Record<string, number>;

/** how one kind of item is drawn: its values before a pose names them, its drawing, what a label keeps clear of, and where a label beside it points to */
export type Drawer<D extends Item> = {
  start: (def: D) => Props;
  draw: (ctx: Ctx, def: D, p: Props) => void;
  marks: (ctx: Ctx, def: D, p: Props) => Mark[];
  anchor: (def: D, p: Props) => Point;
};

/** where a held value stands, where it is going, and how fast it may go */
export type Cell = { v: number; to: number; rate: number };

export type State = {
  /** the clock time of the last frame */
  t: number;
  step: number;
  /** seconds since the step came on show; infinite for a settled picture */
  age: number;
  cells: Record<string, Cell>;
  texts: Record<string, string>;
};

export type Input = { step: number; values: Record<string, number>; t: number; playing: boolean };
