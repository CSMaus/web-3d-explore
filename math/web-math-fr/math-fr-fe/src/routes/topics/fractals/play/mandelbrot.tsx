import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@kit/index";
import { Choices } from "@/components/Choices";
import { MandelbrotExperiment } from "@/components/fractals/MandelbrotExperiment";
import { Slider } from "@/components/Slider";
import { StoryOf } from "@/components/StoryOf";
import { pageText, pageTitle } from "@/explain/texts";
import { api } from "@/lib/api";
import { TOPIC } from "@/lib/systems";
import { MOVING } from "@/scenes/fractals/juliaKit";
import { scene } from "@/scenes/fractals/mandelbrot";
import { ACTION, ACT_RANGE } from "@/scenes/fractals/mandelbrotActs";
import { ACT_RANGE_B } from "@/scenes/fractals/mandelbrotBActs";
import { pointerOf } from "@/scenes/fractals/mandelbrotPointer";
import { word } from "@/scenes/fractals/mandelbrotText";
import { connect } from "@/scenes/stage/connect";
import { plainTo } from "@/scenes/stage/plain";
import { STEPS as STORY } from "@/storylines/fractals/mandelbrot";
import type { Act } from "@/storylines/fractals/mandelbrot";
import { BUDS } from "@/systems/mandelbrotStory";
import type { C } from "@/systems/complex";

export const Route = createFileRoute("/topics/fractals/play/mandelbrot")({
  loader: () => api.system(TOPIC, "mandelbrot"),
  component: MandelbrotPage,
});

const PAGE = "fractals/mandelbrot";
const adapter = connect(scene);

type Values = Record<string, number>;
type Range = { min: number; max: number; step: number };

/** a number as the page writes it: the decimal sign of the language, two digits after it at most, so never more than three figures */
const shown = (v: number): string => plainTo(v, 2);

type Axis = { act: string; label: string; range: Range };

/** the two sliders of a point that is dragged: its number across and its number up, for the reader who has no pointer; `lay` holds the pair to the part the point belongs to */
function PointSliders({ across, up, values, change, lay }: { across: Axis; up: Axis; values: Values; change: (next: Values) => void; lay?: (c: C) => C }) {
  const set = (axis: Axis, v: number) => {
    const next = { ...values, [axis.act]: v };
    if (!lay) return change(next);
    const held = lay([next[across.act], next[up.act]]);
    return change({ ...next, [across.act]: held[0], [up.act]: held[1] });
  };
  return (
    <div className="space-y-2 pr-4">
      {[across, up].map((axis) => (
        <Slider key={axis.act} label={axis.label} min={axis.range.min} max={axis.range.max} step={axis.range.step} value={values[axis.act]} format={shown} onChange={(v) => set(axis, v)} />
      ))}
    </div>
  );
}

/** a button that adds one to an act that counts, and stops at its most */
function CountButton({ act, label, values, change, most }: { act: string; label: string; values: Values; change: (next: Values) => void; most: number }) {
  return (
    <Button onClick={() => change({ ...values, [act]: values[act] + 1 })} disabled={values[act] >= most}>
      {label}
    </Button>
  );
}

/** the numbers the switch of step `spokes` offers: the buds of 3, 4 and 5, from the range of its act */
const SPOKES_CHOICES = Array.from({ length: ACT_RANGE.spokes.max - ACT_RANGE.spokes.min + 1 }, (_, k) => ACT_RANGE.spokes.min + k);

/** the name of a bud on its button: its number, and an arrow for the one over the axis and the one under it where the number stands twice */
const budName = (index: number): string => {
  const bud = BUDS[index];
  const twice = BUDS.filter((b) => b.period === bud.period).length > 1;
  return twice ? `${bud.period} ${bud.up ? "↑" : "↓"}` : String(bud.period);
};

/** the control of the action of a step: a button, sliders, or a choice; the dragged points and the press on a bud are also taken from the picture, by `pointer` below */
function storyAct(act: Act, values: Values, change: (next: Values) => void) {
  const dragged = (across: Axis, up: Axis, lay?: (c: C) => C) => <PointSliders across={across} up={up} values={values} change={change} lay={lay} />;
  switch (act) {
    case "scan":
      return (
        <Button onClick={() => change({ ...values, scan: 1 })} disabled={values.scan >= ACT_RANGE.scan.max}>
          {word("scan.button")}
        </Button>
      );
    case "heart":
      return dragged({ act: "heartRe", label: word("axis.right"), range: ACT_RANGE.heartRe }, { act: "heartIm", label: word("axis.up"), range: ACT_RANGE.heartIm }, ACTION.heart.hold);
    case "disc":
      return dragged({ act: "discRe", label: word("axis.right"), range: ACT_RANGE.discRe }, { act: "discIm", label: word("axis.up"), range: ACT_RANGE.discIm }, ACTION.disc.hold);
    case "buds":
      return (
        <div className="space-y-2 pr-4">
          <Choices options={BUDS.map((_, k) => ({ id: String(k), label: budName(k) }))} value={String(Math.round(values.bud))} onPick={(id) => change({ ...values, bud: Number(id) })} />
        </div>
      );
    case "spokes":
      return (
        <div className="space-y-2 pr-4">
          <Choices options={SPOKES_CHOICES.map((n) => ({ id: String(n), label: String(n) }))} value={String(Math.round(values.spokes))} onPick={(id) => change({ ...values, spokes: Number(id) })} />
        </div>
      );
    case "doubling":
      return (
        <div className="pr-4">
          <Slider label={word("axis.c")} min={ACT_RANGE_B.doubling.min} max={ACT_RANGE_B.doubling.max} step={ACT_RANGE_B.doubling.step} value={values.doubling} format={shown} onChange={(v) => change({ ...values, doubling: v })} />
        </div>
      );
    case "copy":
      return <CountButton act="copy" label={word("zoom.button")} values={values} change={change} most={ACT_RANGE_B.copy.max} />;
    case "deep":
      return <CountButton act="deep" label={word("zoom.button")} values={values} change={change} most={ACT_RANGE_B.deep.max} />;
    case "julia":
      return dragged({ act: "juliaRe", label: word("axis.right"), range: ACT_RANGE_B.juliaRe }, { act: "juliaIm", label: word("axis.up"), range: ACT_RANGE_B.juliaIm });
  }
}

/** a press near a point of the picture takes it, and a move sets its acts; a press on a bud chooses it; the pointer of the canvas keeps the page from scrolling under a finger */
const pointer = pointerOf(scene, adapter);

function MandelbrotPage() {
  const system = Route.useLoaderData();
  const head = { title: pageTitle(PAGE, system?.name ?? pageText(PAGE, "title")), where: pageText(PAGE, "where"), job: pageText(PAGE, "question"), lead: pageText(PAGE, "leads") };
  // a figure of Julia that was drawn coarse while its c moved is worked out sharp once it has stopped: the plots are told to draw again, whether or not the clock is running
  useEffect(() => MOVING.onSharp(() => window.dispatchEvent(new Event("retone"))), []);
  return <MandelbrotExperiment system={system} head={head} story={<StoryOf steps={STORY} scene={adapter} act={storyAct} pointer={pointer} />} />;
}
