import { createFileRoute } from "@tanstack/react-router";
import { Button, Text } from "@kit/index";
import { Choices } from "@/components/Choices";
import { OrbitExperiment } from "@/components/fractals/OrbitExperiment";
import { StoryOf } from "@/components/StoryOf";
import { pageText } from "@/explain/texts";
import { scene } from "@/scenes/fractals/orbit";
import { ACT_RANGE_B } from "@/scenes/fractals/orbitBActs";
import { pointerOf } from "@/scenes/fractals/orbitPointer";
import { word } from "@/scenes/fractals/orbitText";
import { connect } from "@/scenes/stage/connect";
import { plainTo } from "@/scenes/stage/plain";
import { STEPS as STORY } from "@/storylines/fractals/orbit";
import type { Act } from "@/storylines/fractals/orbit";

export const Route = createFileRoute("/topics/fractals/play/orbit")({
  component: OrbitPage,
});

const PAGE = "fractals/orbit";
const adapter = connect(scene);

type Values = Record<string, number>;

/** the number c of the second choice of the step `paint`, as the page writes numbers: -0,5 + 0,5i in Russian, -0.5 + 0.5i in English */
const secondC = (): string => `${plainTo(-0.5, 1)} + ${plainTo(0.5, 1)}i`;

// the controls of the two steps that have one: the button of the doubling of the angles and the switch of the number c; a dragged point has no control, the drag is taken
// from the picture by `pointer` below
function storyAct(act: Act, values: Values, change: (next: Values) => void) {
  if (act === "apart") {
    return (
      <Button onClick={() => change({ ...values, apart: values.apart + 1 })} disabled={values.apart >= ACT_RANGE_B.apart.max}>
        {word("step.button")}
      </Button>
    );
  }
  return (
    <div className="space-y-2 pr-4">
      <Text kind="note" as="p">
        {word("c.choice")}
      </Text>
      <Choices
        options={[
          { id: "0", label: "0" },
          { id: "1", label: secondC() },
        ]}
        value={String(values.paint)}
        onPick={(id) => change({ ...values, paint: Number(id) })}
      />
    </div>
  );
}

/** a press near a point of the picture takes it, and a move sets its two acts; the pointer of the canvas keeps the page from scrolling under a finger */
const pointer = pointerOf(scene, adapter);

/** the page of chapter 7: the story over the experiment */
function OrbitPage() {
  const head = { title: pageText(PAGE, "title"), where: pageText(PAGE, "where"), job: pageText(PAGE, "question"), lead: pageText(PAGE, "leads") };
  return <OrbitExperiment head={head} story={<StoryOf steps={STORY} scene={adapter} act={storyAct} pointer={pointer} />} />;
}
