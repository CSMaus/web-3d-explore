import type { Pen } from "@/components/Plot";
import { drawScene, narrowOn } from "@/scenes/stage/draw";
import { actValues, advance, readOf, settle, valuesOf } from "@/scenes/stage/engine";
import { prepareAhead } from "@/scenes/stage/prepare";
import type { Items, Props, Read, Scene, State } from "@/scenes/stage/types";

type Sets = Record<string, number | string>;
export type Values = Record<string, number>;
export type Data = { values: Values };

/** the lines above the picture, each worked out from the settled picture of its step */
export type Tops<Is extends Items, T extends string> = Record<T, (read: Read<Is>) => string>;

/**
 * a scene of the engine in the form StoryOf takes: the page gives its steps, in which `set.step` is the index of
 * the step in the scene, and the values of the acts reach the scene as the values of the page. the one state the
 * frames are drawn from is kept here, between frames; every rule of the picture is in `advance`. the data the
 * steps need are worked out here too: those of the first two steps when the first frame is drawn, and of the step
 * after the one on show each time a step is reached
 */
export function connect<Is extends Items, T extends string = never>(scene: Scene<Is>, tops?: Tops<Is, T>) {
  let state: State | null = null;
  const kept = new Map<string, number>();
  const prepared = new Set<number>();
  const defaults = actValues(scene);
  return {
    DEFAULTS: defaults,
    /** the size of the stage on a narrow canvas, when the scene has one: the page makes its canvas as tall as it is wide */
    narrow: scene.narrow ?? null,
    /** the size of the stage on a wide canvas, when the scene names one */
    wide: scene.wide ?? null,
    build: (values: Values): Data => ({ values }),
    draw(pen: Pen, data: Data, _fade: unknown, set: Sets, t: number, playing?: boolean): void {
      prepareAhead(scene.steps, Number(set.step), prepared);
      state = advance(scene, state, { step: Number(set.step), values: data.values, t, playing: playing !== false, narrow: narrowOn(scene, pen.width) });
      drawScene(pen, scene, state, kept);
    },
    topLine: (top: T, data: Data, set: Sets): string => (tops ? tops[top](readOf(scene, settle(scene, { step: Number(set.step), values: data.values, t: 0 }))) : ""),
    applyAct: (set: Sets): Sets => set,
    onStep: (): Values => defaults,
    /** the values an item of a layer is held at in the last frame, for the page's `layer` */
    layerValues: (item: string): Props => (state ? valuesOf(state, item) : {}),
  };
}
