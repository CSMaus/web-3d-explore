import { createFileRoute } from "@tanstack/react-router";
import { LichtenbergExperiment } from "@/components/fractals/LichtenbergExperiment";
import { StoryOf } from "@/components/StoryOf";
import { pageText, pageTitle } from "@/explain/texts";
import { api } from "@/lib/api";
import { TOPIC } from "@/lib/systems";
import { scene } from "@/scenes/fractals/lichtenberg";
import { connect } from "@/scenes/stage/connect";
import { STEPS as STORY } from "@/storylines/fractals/lichtenberg";

export const Route = createFileRoute("/topics/fractals/play/lichtenberg")({
  loader: () => api.system(TOPIC, "lichtenberg"),
  component: LichtenbergPage,
});

const PAGE = "fractals/lichtenberg";
const adapter = connect(scene);

function LichtenbergPage() {
  const system = Route.useLoaderData();
  const head = { title: pageTitle(PAGE, system?.name ?? pageText(PAGE, "title")), where: pageText(PAGE, "where"), job: pageText(PAGE, "question"), lead: pageText(PAGE, "leads") };
  return <LichtenbergExperiment system={system} head={head} story={<StoryOf steps={STORY} scene={adapter} act={() => null} />} />;
}
