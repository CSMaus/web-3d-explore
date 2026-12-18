import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Button, Text } from "@kit/index";
import { Choices } from "@/components/Choices";
import { JuliaExperiment } from "@/components/fractals/JuliaExperiment";
import { Slider } from "@/components/Slider";
import { StoryOf } from "@/components/StoryOf";
import { pageText, pageTitle } from "@/explain/texts";
import { api } from "@/lib/api";
import { TOPIC } from "@/lib/systems";
import { scene } from "@/scenes/fractals/julia";
import { ACT_RANGE } from "@/scenes/fractals/juliaActs";
import { ACT_RANGE_B, TRY_CHOICES, laidAt } from "@/scenes/fractals/juliaBActs";
import { MOVING } from "@/scenes/fractals/juliaKit";
import { pointerOf } from "@/scenes/fractals/juliaPointer";
import { word } from "@/scenes/fractals/juliaSheet";
import { connect } from "@/scenes/stage/connect";
import { plainTo } from "@/scenes/stage/plain";
import { STEPS as STORY } from "@/storylines/fractals/julia";
import type { Act } from "@/storylines/fractals/julia";
import type { C } from "@/systems/escape";

export const Route = createFileRoute("/topics/fractals/play/julia")({
  loader: () => api.system(TOPIC, "julia"),
  component: JuliaPage,
});

const PAGE = "fractals/julia";
const adapter = connect(scene);

type Values = Record<string, number>;

/** a number as the page writes it: the decimal sign of the language, two digits after it at most, so never more than three figures */
const shown = (v: number): string => plainTo(v, 2);
const degrees = (v: number): string => `${Math.round(v)}°`;

/** the number c as a button names it: -1, 0,3, -0,123 + 0,745i */
function nameOf(c: C): string {
  const [re, im] = c;
  if (im === 0) return plainTo(re, 3);
  return `${plainTo(re, 3)} ${im < 0 ? "−" : "+"} ${plainTo(Math.abs(im), 3)}i`;
}

type Axis = { act: string; label: string; min: number; max: number; step: number };

/** the two sliders of a point that is dragged: its number across and its number up, for the reader who has no pointer; `lay` is what a change of the point sets */
function PointSliders({ across, up, values, change, lay }: { across: Axis; up: Axis; values: Values; change: (next: Values) => void; lay?: (next: Values) => Values }) {
  const set = (axis: Axis, v: number) => {
    const next = { ...values, [axis.act]: v };
    change(lay ? lay(next) : next);
  };
  return (
    <div className="space-y-2 pr-4">
      {[across, up].map((axis) => (
        <Slider key={axis.act} label={axis.label} min={axis.min} max={axis.max} step={axis.step} value={values[axis.act]} format={shown} onChange={(v) => set(axis, v)} />
      ))}
    </div>
  );
}

const axisOf = (range: { min: number; max: number; step: number }, act: string, label: string): Axis => ({ act, label, min: range.min, max: range.max, step: range.step });

/** a button that adds one to an act that counts, and stops at its most */
function CountButton({ act, label, values, change, most }: { act: string; label: string; values: Values; change: (next: Values) => void; most: number }) {
  return (
    <Button onClick={() => change({ ...values, [act]: values[act] + 1 })} disabled={values[act] >= most}>
      {label}
    </Button>
  );
}

/** the control of the action of a step: a slider, a button, or a choice; the dragged points are also taken from the picture, by `pointer` below */
function storyAct(act: Act, values: Values, change: (next: Values) => void) {
  type Range = { min: number; max: number; step: number };
  const dragged = (across: [string, Range], up: [string, Range], lay?: (next: Values) => Values) => (
    <PointSliders across={axisOf(across[1], across[0], word("axis.right"))} up={axisOf(up[1], up[0], word("axis.up"))} values={values} change={change} lay={lay} />
  );
  switch (act) {
    case "small":
      return (
        <div className="pr-4">
          <Slider label={word("shift.slider")} min={ACT_RANGE.shift.min} max={ACT_RANGE.shift.max} step={ACT_RANGE.shift.step} value={values.shift} format={shown} onChange={(v) => change({ ...values, shift: v })} />
        </div>
      );
    case "zoom":
      return <CountButton act="zoom" label={word("zoom.button")} values={values} change={change} most={ACT_RANGE.zoom.max} />;
    case "dust":
      return <CountButton act="dust" label={word("zoom.button")} values={values} change={change} most={ACT_RANGE_B.dust.max} />;
    case "mirror":
      return dragged(["mirrorRe", ACT_RANGE.mirrorRe], ["mirrorIm", ACT_RANGE.mirrorIm]);
    case "inside":
      return dragged(["insideRe", ACT_RANGE.insideRe], ["insideIm", ACT_RANGE.insideIm]);
    case "two":
      return dragged(["twoRe", ACT_RANGE.twoRe], ["twoIm", ACT_RANGE.twoIm]);
    case "edge":
      return (
        <div className="pr-4">
          <Slider label={word("edge.at")} min={ACT_RANGE.edgeAt.min} max={ACT_RANGE.edgeAt.max} step={ACT_RANGE.edgeAt.step} value={values.edgeAt} format={degrees} onChange={(v) => change({ ...values, edgeAt: v })} />
        </div>
      );
    case "try":
      return (
        <div className="space-y-2 pr-4">
          <Text kind="note" as="p">
            {word("c.choice")}
          </Text>
          <Choices options={TRY_CHOICES.map((c, k) => ({ id: String(k), label: nameOf(c) }))} value={String(Math.round(values.try))} onPick={(id) => change({ ...values, try: Number(id) })} />
        </div>
      );
    case "walk":
      return (
        <div className="pr-4">
          <Slider label={word("c.slider")} min={ACT_RANGE_B.walk.min} max={ACT_RANGE_B.walk.max} step={ACT_RANGE_B.walk.step} value={values.walk} format={shown} onChange={(v) => change({ ...values, walk: v })} />
        </div>
      );
    case "mark":
      // the sliders lay the marks as the drag does: a mark where the point has moved far enough from the last one
      return dragged(["markRe", ACT_RANGE_B.markRe], ["markIm", ACT_RANGE_B.markIm], (next) => laidAt(next, [next.markRe, next.markIm]));
    case "map":
      return <CountButton act="more" label={word("more.button")} values={values} change={change} most={ACT_RANGE_B.more.max} />;
  }
}

/** a press near a point of the picture takes it, and a move sets its two acts; the pointer of the canvas keeps the page from scrolling under a finger */
const pointer = pointerOf(scene, adapter);

/** the page of chapter 8: the story over the experiment */
function JuliaPage() {
  const system = Route.useLoaderData();
  const head = { title: pageTitle(PAGE, system?.name ?? pageText(PAGE, "title")), where: pageText(PAGE, "where"), job: pageText(PAGE, "question"), lead: pageText(PAGE, "leads") };
  // a figure that was drawn coarse while its c moved is worked out sharp once it has stopped: the plots are told to draw again, whether or not the clock is running
  useEffect(() => MOVING.onSharp(() => window.dispatchEvent(new Event("retone"))), []);
  return <JuliaExperiment system={system} head={head} story={<StoryOf steps={STORY} scene={adapter} act={storyAct} pointer={pointer} />} />;
}
