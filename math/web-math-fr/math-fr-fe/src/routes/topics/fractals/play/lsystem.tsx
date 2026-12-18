import { createFileRoute } from "@tanstack/react-router";
import { Button, Text } from "@kit/index";
import { Choices } from "@/components/Choices";
import { LsystemExperiment } from "@/components/fractals/LsystemExperiment";
import { Slider } from "@/components/Slider";
import { StoryOf } from "@/components/StoryOf";
import type { At } from "@/components/StoryOf";
import { pageText, pageTitle } from "@/explain/texts";
import { api } from "@/lib/api";
import { L } from "@/lib/lang";
import { TOPIC } from "@/lib/systems";
import { scene } from "@/scenes/fractals/lsystem";
import { ACT_RANGE } from "@/scenes/fractals/lsystemActs";
import { branchAt } from "@/scenes/fractals/lsystemB";
import { ACT_RANGE_B } from "@/scenes/fractals/lsystemBActs";
import { word } from "@/scenes/fractals/lsystemText";
import { connect } from "@/scenes/stage/connect";
import { decimalOf } from "@/scenes/stage/plain";
import { STEPS as STORY } from "@/storylines/fractals/lsystem";
import type { Act, Fade, Top } from "@/storylines/fractals/lsystem";

export const Route = createFileRoute("/topics/fractals/play/lsystem")({
  loader: () => api.system(TOPIC, "lsystem"),
  component: LsystemPage,
});

const PAGE = "fractals/lsystem";
const adapter = connect(scene);

type Values = Record<string, number>;

/** the buttons that press an act up by one, with the label of each; the act stops at the end of its range */
const BUTTONS: Record<Exclude<Act, "angle" | "self" | "chance" | "curves">, string> = {
  grow: "grow.button",
  read: "letter.button",
  pass: "rewrite.button",
  snow: "rewrite.button",
  stack: "letter.button",
  bush: "rewrite.button",
};

/** the last value of an act, from the table of the first or of the second half of the chapter */
const lastOf = (act: keyof typeof ACT_RANGE | keyof typeof ACT_RANGE_B): number => (act in ACT_RANGE ? ACT_RANGE[act as keyof typeof ACT_RANGE].max : ACT_RANGE_B[act as keyof typeof ACT_RANGE_B].max);

// the names of the three curves of the choice are the names of the chips of the experiment under the story, in the language of the page
const CURVE_NAMES = ["Dragon curve", "Sierpinski arrowhead", "Gosper flowsnake"];
// the branches of the choice are named by their numbers, in the order the pen draws them
const BRANCHES = Array.from({ length: ACT_RANGE_B.self.max + 1 }, (_, i) => ({ id: String(i), label: String(i + 1) }));

/** a number as the page writes it: the decimal sign of the language, two digits */
const written = (v: number): string => v.toFixed(2).replace(".", decimalOf());

/** the control of the action of a step: a button, a slider, or a choice */
function storyAct(act: Act, values: Values, change: (next: Values) => void) {
  switch (act) {
    case "angle":
      return (
        <div className="pr-4">
          <Slider label={word("angle.slider")} min={ACT_RANGE.angle.min} max={ACT_RANGE.angle.max} step={ACT_RANGE.angle.step} value={values.angle} format={(v) => `${Math.round(v)}°`} onChange={(v) => change({ ...values, angle: v })} />
        </div>
      );
    case "self":
      return (
        <div className="space-y-2 pr-4">
          <Text kind="note" as="p">
            {word("self.pick")}
          </Text>
          <Choices options={BRANCHES} value={String(Math.round(values.self))} onPick={(id) => change({ ...values, self: Number(id) })} />
        </div>
      );
    case "chance":
      return (
        <div className="space-y-3 pr-4">
          <Slider label={word("jitter.slider")} min={ACT_RANGE_B.jitter.min} max={ACT_RANGE_B.jitter.max} step={ACT_RANGE_B.jitter.step} value={values.jitter} format={written} onChange={(v) => change({ ...values, jitter: v })} />
          <Button onClick={() => change({ ...values, chance: values.chance + 1 })} disabled={values.chance >= ACT_RANGE_B.chance.max}>
            {word("reseed.button")}
          </Button>
        </div>
      );
    case "curves":
      return (
        <div className="pr-4">
          <Choices options={CURVE_NAMES.map((name, i) => ({ id: String(i), label: L(name) }))} value={String(Math.round(values.curves))} onPick={(id) => change({ ...values, curves: Number(id) })} />
        </div>
      );
    default:
      return (
        <Button onClick={() => change({ ...values, [act]: values[act] + 1 })} disabled={values[act] >= lastOf(act)}>
          {word(BUTTONS[act])}
        </Button>
      );
  }
}

type Where = At<Fade, Record<string, number | string>, Top, Act, Values>;

/** on the step of the branch, a press or a drag on the picture puts the frame on the branch the pointer is nearest to */
const storyPointer = {
  onDrag: (sx: number, sy: number, at: Where) => {
    if (at.step.act !== "self") return;
    const place = adapter.pointOf(sx, sy);
    const picked = branchAt(place.x, place.y, place.narrow);
    if (picked !== Math.round(at.values.self)) at.change({ ...at.values, self: picked });
  },
  onRelease: () => {},
};

function LsystemPage() {
  const system = Route.useLoaderData();
  const head = { title: pageTitle(PAGE, system?.name ?? pageText(PAGE, "title")), where: pageText(PAGE, "where"), job: pageText(PAGE, "question"), lead: pageText(PAGE, "leads") };
  return <LsystemExperiment system={system} head={head} story={<StoryOf steps={STORY} scene={adapter} act={storyAct} pointer={storyPointer} />} />;
}
