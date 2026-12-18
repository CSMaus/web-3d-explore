import { createFileRoute } from "@tanstack/react-router";
import { Button, Label } from "@kit/index";
import { Choices } from "@/components/Choices";
import { DimensionExperiment } from "@/components/fractals/DimensionExperiment";
import { Slider } from "@/components/Slider";
import { StoryOf } from "@/components/StoryOf";
import type { At } from "@/components/StoryOf";
import { pageText } from "@/explain/texts";
import { ACT_RANGE } from "@/scenes/fractals/dimensionActs";
import { scaleMarksAt } from "@/scenes/fractals/dimensionB";
import { FIGURE_MARKS } from "@/scenes/fractals/dimensionBParts";
import { word } from "@/scenes/fractals/dimensionText";
import { scene } from "@/scenes/fractals/dimension";
import { connect } from "@/scenes/stage/connect";
import { decimalOf } from "@/scenes/stage/plain";
import { ZOOMS } from "@/systems/dimension";
import { STEPS as STORY } from "@/storylines/fractals/dimension";
import type { Act, Fade, Top } from "@/storylines/fractals/dimension";

export const Route = createFileRoute("/topics/fractals/play/dimension")({
  component: DimensionPage,
});

const PAGE = "fractals/dimension";
const adapter = connect(scene);

type Values = Record<string, number>;

// the digits of the marks of the axis on a button that picks a figure, and of the slider of the power
const MARK_DIGITS = 2;
/** a number as the page writes it: the decimal sign of the language, the digits it needs up to this many */
const written = (v: number, digits: number): string => String(Number(v.toFixed(digits))).replace(".", decimalOf());
const power = (v: number): string => v.toFixed(2).replace(".", decimalOf());

/** the control of the action of a step: a switch, a slider, a pick of a figure, or the button that halves the cells */
function storyAct(act: Act, values: Values, change: (next: Values) => void) {
  switch (act) {
    case "check":
      return (
        <div className="space-y-2 pr-4">
          <Label>{word("zoom.choice")}</Label>
          <Choices options={ZOOMS.map((z) => ({ id: String(z), label: String(z) }))} value={String(values.check)} onPick={(id) => change({ ...values, check: Number(id) })} />
        </div>
      );
    case "try":
      return (
        <div className="pr-4">
          <Slider label={word("d.slider")} min={ACT_RANGE.try.min} max={ACT_RANGE.try.max} step={ACT_RANGE.try.step} value={values.try} format={power} onChange={(v) => change({ ...values, try: v })} />
        </div>
      );
    case "scale":
      // a tap on the picture picks the figure; the buttons are the same pick for a reader with no pointer, each named by its number
      return (
        <div className="pr-4">
          <Choices
            options={FIGURE_MARKS.map((m, i) => ({ id: String(i), label: written(m.value, MARK_DIGITS) }))}
            value={String(Math.round(values.scale))}
            onPick={(id) => change({ ...values, scale: Number(id) })}
          />
        </div>
      );
    case "finer":
    case "test":
      return (
        <Button onClick={() => change({ ...values, [act]: values[act] + 1 })} disabled={values[act] >= ACT_RANGE[act].max}>
          {word("finer.button")}
        </Button>
      );
  }
}

type Where = At<Fade, Record<string, number | string>, Top, Act, Values>;

/** on the step with the axis, a press or a drag on the picture picks the figure whose mark is the nearest to the pointer, along the axis */
const storyPointer = {
  onDrag: (sx: number, sy: number, at: Where) => {
    if (at.step.act !== "scale") return;
    const place = adapter.pointOf(sx, sy);
    const along = place.narrow ? place.y : place.x;
    const marks = scaleMarksAt(place.narrow);
    const nearest = marks.reduce((best, m, i) => (Math.abs(m - along) < Math.abs(marks[best] - along) ? i : best), 0);
    if (nearest !== Math.round(at.values.scale)) at.change({ ...at.values, scale: nearest });
  },
  onRelease: () => {},
};

/** the page of chapter 2: the story over the experiment */
function DimensionPage() {
  const head = { title: pageText(PAGE, "title"), where: pageText(PAGE, "where"), job: pageText(PAGE, "question"), lead: pageText(PAGE, "leads") };
  return <DimensionExperiment head={head} story={<StoryOf steps={STORY} scene={adapter} act={storyAct} pointer={storyPointer} />} />;
}
