import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Caption } from "@/components/Caption";
import { Choices } from "@/components/Choices";
import { Plot } from "@/components/Plot";
import type { Pen } from "@/components/Plot";
import { Readout } from "@/components/Readout";
import { Slider } from "@/components/Slider";
import { PageTop, PlayColumns } from "@/components/TaskPage";
import { toned } from "@/lib/panes";
import { useLook } from "@/lib/store";
import { word } from "@/scenes/fractals/similarText";
import { ROLE_TONES } from "@/scenes/stage/roles";
import { plainTo } from "@/scenes/stage/plain";
import { EXPERIMENT_FIGURES, EXPERIMENT_MOST, figureAt, figureRows } from "@/systems/similar";
import type { ExperimentFigure, Point } from "@/systems/similar";

/**
 * the experiment under the story of the self-similarity page: a figure of four (the Koch curve, the Koch snowflake, the Sierpinski triangle, the Cantor dust) built
 * to a step of 0 to 6, a frame of magnification that the reader puts anywhere on it, what the frame holds shown beside it, and the numbers of the figure at that step.
 * every text is a label of the approved file of the page; the head and the story of the page are given to it
 */
type Head = { title: string; where: string; job: string; lead: string };

// the label of each figure, the width of the frame in the width of the figure, and the shape of the canvases (width over height)
const NAME: Record<ExperimentFigure, string> = { koch: "koch.name", snow: "snow.name", sieve: "sieve.name", dust: "dust.name" };
const FRAME_WIDTH = 0.3;
const SHAPE = 3 / 4;
// the weights of the lines: a figure, the rows of the dust, the frame
const LINE = 1.5;
const THICK = 3;
const FRAME_LINE = 2;
// the share of the fill of a filled triangle that is solid
const FILL_ALPHA = 0.55;
// a readout of a number shows at most this many digits that count
const DIGITS = 3;

/** the number of a readout, with the decimal sign of the page's language: counts whole, the others to three digits that count */
const shown = (value: number, digits: number): string => (digits === 0 ? String(value) : plainTo(Number(value.toPrecision(DIGITS)), digits));

/** the corners of a frame of this centre, as a closed line */
const outline = ([cx, cy]: Point, w: number): Point[] => [[cx - w / 2, cy - (w * SHAPE) / 2], [cx + w / 2, cy - (w * SHAPE) / 2], [cx + w / 2, cy + (w * SHAPE) / 2], [cx - w / 2, cy + (w * SHAPE) / 2], [cx - w / 2, cy - (w * SHAPE) / 2]];

export function SimilarExperiment({ head, story }: { head: Head; story: ReactNode }) {
  const palette = useLook((s) => s.palette);
  const [figure, setFigure] = useState<ExperimentFigure>("koch");
  const [step, setStep] = useState(EXPERIMENT_MOST);
  // each figure keeps the place its frame was put at
  const [placed, setPlaced] = useState<Partial<Record<ExperimentFigure, Point>>>({});

  const shape = useMemo(() => figureAt(figure, step), [figure, step]);
  const centre = placed[figure] ?? shape.frame;
  const rows = useMemo(() => figureRows(figure, step), [figure, step]);

  const drawShape = (pen: Pen) => {
    const colour = ROLE_TONES.one();
    if (shape.fills.length) {
      const { ctx } = pen;
      ctx.beginPath();
      for (const triangle of shape.fills) {
        triangle.forEach(([x, y], k) => (k === 0 ? ctx.moveTo(pen.px(x), pen.py(y)) : ctx.lineTo(pen.px(x), pen.py(y))));
        ctx.closePath();
      }
      const before = ctx.globalAlpha;
      ctx.globalAlpha = FILL_ALPHA;
      ctx.fillStyle = toned(colour);
      ctx.fill();
      ctx.globalAlpha = before;
    }
    for (const line of shape.lines) pen.line(line, colour, figure === "dust" ? THICK : LINE);
  };

  const figurePlot = {
    box: shape.bounds,
    deps: [shape, centre, palette],
    draw: (pen: Pen) => {
      drawShape(pen);
      pen.line(outline(centre, FRAME_WIDTH), ROLE_TONES.two(), FRAME_LINE);
    },
  };
  const zoomPlot = {
    box: { x0: centre[0] - FRAME_WIDTH / 2, x1: centre[0] + FRAME_WIDTH / 2, y0: centre[1] - (FRAME_WIDTH * SHAPE) / 2, y1: centre[1] + (FRAME_WIDTH * SHAPE) / 2 },
    deps: [shape, centre, palette],
    draw: drawShape,
  };

  const put = (x: number, y: number) => {
    const { bounds } = shape;
    setPlaced({ ...placed, [figure]: [Math.max(bounds.x0, Math.min(bounds.x1, x)), Math.max(bounds.y0, Math.min(bounds.y1, y))] });
  };

  return (
    <div>
      <PageTop title={head.title} where={head.where} job={head.job} lead={head.lead} story={story} />
      <PlayColumns
        input={
          <section data-slot="panel" className="space-y-3">
            <Choices options={EXPERIMENT_FIGURES.map((id) => ({ id, label: word(NAME[id]) }))} value={figure} onPick={setFigure} />
            <Slider label={word("panel.step")} min={0} max={EXPERIMENT_MOST} step={1} value={step} format={(v) => String(Math.round(v))} onChange={(v) => setStep(Math.round(v))} />
          </section>
        }
        output={
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <div data-slot="plot" className="aspect-[4/3] w-full overflow-hidden">
                  <Plot className="h-full w-full" equal box={figurePlot.box} deps={figurePlot.deps} draw={figurePlot.draw} onDrag={put} />
                </div>
                <Caption>{word(NAME[figure])}</Caption>
              </div>
              <div>
                <div data-slot="plot" className="aspect-[4/3] w-full overflow-hidden">
                  <Plot className="h-full w-full" equal box={zoomPlot.box} deps={zoomPlot.deps} draw={zoomPlot.draw} />
                </div>
              </div>
            </div>
            <Readout rows={rows.map((row): [string, string] => [word(row.head), shown(row.value, row.digits)])} />
          </>
        }
      />
    </div>
  );
}
