import { createFileRoute } from "@tanstack/react-router";
import { Button, Text } from "@kit/index";
import { Choices } from "@/components/Choices";
import { SimilarExperiment } from "@/components/fractals/SimilarExperiment";
import { StoryOf } from "@/components/StoryOf";
import type { At } from "@/components/StoryOf";
import { pageText } from "@/explain/texts";
import { ACT_RANGE } from "@/scenes/fractals/similarActs";
import { thirdAt } from "@/scenes/fractals/similarB";
import { scene } from "@/scenes/fractals/similar";
import { word } from "@/scenes/fractals/similarText";
import { connect } from "@/scenes/stage/connect";
import { STEPS as STORY } from "@/storylines/fractals/similar";
import type { Act, Fade, Top } from "@/storylines/fractals/similar";
import { RULERS_KM } from "@/systems/similar";

export const Route = createFileRoute("/topics/fractals/play/similar")({
  component: SimilarPage,
});

const PAGE = "fractals/similar";
const adapter = connect(scene);

type Values = Record<string, number>;

// the buttons that press an act up by one, with the label of each; the act stops at the end of its range
const BUTTONS: Record<Exclude<Act, "ruler" | "part">, string> = {
  circle: "sides.button",
  smooth: "zoom.button",
  rough: "zoom.button",
  again: "rule.button",
  grow: "rule.button",
  snow: "rule.button",
  sieve: "cut.button",
  dust: "drop.button",
};

// the copies of the Koch curve that the frame of step `part` stands on: the first and the fourth, named by their numbers
const THIRDS = [
  { id: "0", label: "1" },
  { id: "1", label: "4" },
];

/** the unit of the lengths of the rulers, which the label of the choice gives after its last comma */
const unit = (): string => (word("ruler.choice").split(",").pop() ?? "").trim();

function storyAct(act: Act, values: Values, change: (next: Values) => void) {
  if (act === "ruler") {
    return (
      <div className="space-y-2 pr-4">
        <Text kind="note" as="p">
          {word("ruler.choice")}
        </Text>
        <Choices options={RULERS_KM.map((km, k) => ({ id: String(k), label: `${km} ${unit()}` }))} value={String(values.ruler)} onPick={(id) => change({ ...values, ruler: Number(id) })} />
      </div>
    );
  }
  if (act === "part") {
    return (
      <div className="space-y-3 pr-4">
        <Button onClick={() => change({ ...values, part: values.part + 1 })} disabled={values.part >= ACT_RANGE.part.max}>
          {word("triple.button")}
        </Button>
        <Choices options={THIRDS} value={String(values.partAt)} onPick={(id) => change({ ...values, partAt: Number(id) })} />
      </div>
    );
  }
  if (act === "again") {
    // the step comes in with the rule applied once; the button takes the curve back to the first step and applies the rule to it again
    const next = values.again >= ACT_RANGE.again.max ? ACT_RANGE.again.min : values.again + 1;
    return <Button onClick={() => change({ ...values, again: next })}>{word(BUTTONS.again)}</Button>;
  }
  return (
    <Button onClick={() => change({ ...values, [act]: values[act] + 1 })} disabled={values[act] >= ACT_RANGE[act].max}>
      {word(BUTTONS[act])}
    </Button>
  );
}

type Where = At<Fade, Record<string, number | string>, Top, Act, Values>;

/** on the step of the third of the curve, a press or a drag on the picture puts the frame on the third the pointer is on */
const storyPointer = {
  onDrag: (sx: number, sy: number, at: Where) => {
    if (at.step.act !== "part") return;
    const place = adapter.pointOf(sx, sy);
    at.change({ ...at.values, partAt: thirdAt(place.x, place.narrow) });
  },
  onRelease: () => {},
};

/** the page of chapter 1: the story over the experiment */
function SimilarPage() {
  const head = { title: pageText(PAGE, "title"), where: pageText(PAGE, "where"), job: pageText(PAGE, "question"), lead: pageText(PAGE, "leads") };
  return <SimilarExperiment head={head} story={<StoryOf steps={STORY} scene={adapter} act={storyAct} pointer={storyPointer} />} />;
}
