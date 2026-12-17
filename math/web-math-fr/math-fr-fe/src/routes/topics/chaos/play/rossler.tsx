import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@kit/index";
import { Choices } from "@/components/Choices";
import { RosslerExperiment } from "@/components/RosslerExperiment";
import { Slider } from "@/components/Slider";
import { StoryOf } from "@/components/StoryOf";
import { api } from "@/lib/api";
import { TOPIC } from "@/lib/chaos";
import { KNOB, scene } from "@/scenes/chaos/rossler";
import { pageWord, settingText, word } from "@/scenes/chaos/rosslerText";
import { connect } from "@/scenes/stage/connect";
import { plain } from "@/scenes/stage/plain";
import { STEPS as STORY } from "@/storylines/chaos/rossler";
import type { Act } from "@/storylines/chaos/rossler";
import { CS, MOST_PULLS } from "@/systems/rosslerRun";

export const Route = createFileRoute("/topics/chaos/play/rossler")({
  loader: () => api.system(TOPIC, "rossler"),
  component: RosslerPage,
});

// the settings of c each step that chooses one offers: the one of the step one, the two of the step double, and the chaotic one
const [ONE_C, TWO_C, FOUR_C, CHAOS_C] = CS;
const OFFERED: Record<"cOne" | "cTwo" | "cChaos", number[]> = { cOne: [ONE_C], cTwo: [TWO_C, FOUR_C], cChaos: [CHAOS_C] };

const adapter = connect(scene);

type Values = Record<string, number>;

/** what the reader does on a step: pulls the band once more, turns the slider of c, or picks one of the settings of c the step offers */
function storyAct(act: Act, values: Values, change: (next: Values) => void) {
  if (act === "pull") {
    return (
      <Button onClick={() => change({ ...values, pull: Math.min(MOST_PULLS, (values.pull ?? 0) + 1) })} disabled={(values.pull ?? 0) >= MOST_PULLS}>
        {word("pull.button")}
      </Button>
    );
  }
  if (act === "knob") {
    return (
      <div className="max-w-2xl">
        <Slider label={word("knob.slider")} min={KNOB.min} max={KNOB.max} step={KNOB.step} value={values.knob ?? KNOB.start} format={(v) => plain(Number(v.toFixed(1)))} onChange={(v) => change({ ...values, knob: v })} />
      </div>
    );
  }
  const options = OFFERED[act].map((c) => ({ id: String(c), label: settingText(c) }));
  return <Choices options={options} value={String(values[act])} onPick={(id) => change({ ...values, [act]: Number(id) })} />;
}

function RosslerPage() {
  const system = Route.useLoaderData();
  const head = { title: pageWord("title"), where: pageWord("where"), job: pageWord("question"), lead: pageWord("leads") };
  return <RosslerExperiment system={system} head={head} story={<StoryOf steps={STORY} scene={adapter} act={storyAct} />} />;
}
