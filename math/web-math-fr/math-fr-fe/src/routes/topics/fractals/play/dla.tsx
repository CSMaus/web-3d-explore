import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@kit/index";
import { Choices } from "@/components/Choices";
import { DlaExperiment } from "@/components/fractals/DlaExperiment";
import { Slider } from "@/components/Slider";
import { StoryOf } from "@/components/StoryOf";
import type { At } from "@/components/StoryOf";
import { pageText, pageTitle } from "@/explain/texts";
import { api } from "@/lib/api";
import { TOPIC } from "@/lib/systems";
import { scene } from "@/scenes/fractals/dla";
import { ACT_RANGE } from "@/scenes/fractals/dlaActs";
import { ACT_RANGE_B, ZOOM_FRAMES } from "@/scenes/fractals/dlaBActs";
import { zoomAt } from "@/scenes/fractals/dlaBKit";
import { word } from "@/scenes/fractals/dlaText";
import { connect } from "@/scenes/stage/connect";
import { STEPS as STORY } from "@/storylines/fractals/dla";
import type { Act, Fade, Top } from "@/storylines/fractals/dla";

export const Route = createFileRoute("/topics/fractals/play/dla")({
  loader: () => api.system(TOPIC, "dla"),
  component: DlaPage,
});

const PAGE = "fractals/dla";
const adapter = connect(scene);

type Values = Record<string, number>;
type Change = (next: Values) => void;

// the branches of the choice are named by their numbers, in the order the frame goes round the cluster
const BRANCHES = Array.from({ length: ZOOM_FRAMES }, (_, i) => ({ id: String(i), label: String(i + 1) }));

/** a button that puts an act at its end: the act then reads the end once and the button has nothing more to do */
function ToEnd({ act, id, end, values, change }: { act: Act; id: string; end: number; values: Values; change: Change }) {
  return (
    <Button onClick={() => change({ ...values, [act]: end })} disabled={values[act] >= end}>
      {word(id)}
    </Button>
  );
}

/** a button that adds `by` to an act and stops at its end */
function Add({ act, id, by, end, values, change }: { act: Act; id: string; by: number; end: number; values: Values; change: Change }) {
  return (
    <Button onClick={() => change({ ...values, [act]: Math.min(end, values[act] + by) })} disabled={values[act] >= end}>
      {word(id)}
    </Button>
  );
}

/** the control of the action of a step: a button, a slider, or a choice */
function storyAct(act: Act, values: Values, change: Change) {
  switch (act) {
    case "walk":
      return <ToEnd act="walk" id="release.button" end={ACT_RANGE.walk.max} values={values} change={change} />;
    case "more":
      return (
        <div className="flex flex-wrap gap-2 pr-4">
          <Add act="more" id="one.more" by={ACT_RANGE.more.buttons[0]} end={ACT_RANGE.more.max} values={values} change={change} />
          <Add act="more" id="ten.more" by={ACT_RANGE.more.buttons[1]} end={ACT_RANGE.more.max} values={values} change={change} />
        </div>
      );
    case "hundred":
      return <ToEnd act="hundred" id="to.hundred" end={ACT_RANGE.hundred.max} values={values} change={change} />;
    case "screen":
      return <ToEnd act="screen" id="probe.button" end={ACT_RANGE.screen.max} values={values} change={change} />;
    case "thousand":
      return <ToEnd act="thousand" id="to.thousand" end={ACT_RANGE_B.thousand.max} values={values} change={change} />;
    case "mass":
      return (
        <div className="pr-4">
          <Slider label={word("radius.slider")} min={ACT_RANGE_B.mass.min} max={ACT_RANGE_B.mass.max} step={ACT_RANGE_B.mass.step} value={values.mass} format={(v) => String(Math.round(v))} onChange={(v) => change({ ...values, mass: v })} />
        </div>
      );
    case "reseed":
      return <ToEnd act="reseed" id="reseed.button" end={ACT_RANGE_B.reseed.max} values={values} change={change} />;
    case "zoom":
      return (
        <div className="pr-4">
          <Choices options={BRANCHES} value={String(Math.round(values.zoom))} onPick={(id) => change({ ...values, zoom: Number(id) })} />
        </div>
      );
    case "straight":
      return <ToEnd act="straight" id="both.button" end={ACT_RANGE_B.straight.max} values={values} change={change} />;
  }
}

type Where = At<Fade, Record<string, number | string>, Top, Act, Values>;

/** on the step of the enlargement, a press or a drag on the picture puts the frame on the branch the pointer is nearest to */
const storyPointer = {
  onDrag: (sx: number, sy: number, at: Where) => {
    if (at.step.act !== "zoom") return;
    const place = adapter.pointOf(sx, sy);
    const picked = zoomAt(place.x, place.y, place.narrow);
    if (picked !== Math.round(at.values.zoom)) at.change({ ...at.values, zoom: picked });
  },
  onRelease: () => {},
};

function DlaPage() {
  const system = Route.useLoaderData();
  const head = { title: pageTitle(PAGE, system?.name ?? pageText(PAGE, "title")), where: pageText(PAGE, "where"), job: pageText(PAGE, "question"), lead: pageText(PAGE, "leads") };
  return <DlaExperiment system={system} head={head} story={<StoryOf steps={STORY} scene={adapter} act={storyAct} pointer={storyPointer} />} />;
}
