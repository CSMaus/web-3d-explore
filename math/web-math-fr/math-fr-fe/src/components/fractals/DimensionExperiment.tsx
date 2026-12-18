import { Choices } from "@/components/Choices";
import { Frame } from "@/components/Frame";
import { PageTop, PlayColumns } from "@/components/TaskPage";
import { PaletteBar } from "@/components/PaletteBar";
import { Readout } from "@/components/Readout";
import { SaveImage } from "@/components/SaveImage";
import { Slider } from "@/components/Slider";
import { useCallback, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useLook } from "@/lib/store";
import { word } from "@/scenes/fractals/dimensionText";
import { decimalOf } from "@/scenes/stage/plain";
import { MOST_CELLS } from "@/scenes/stage/cells";
import { FIGURE_DIMS } from "@/systems/dimension";
import { BOX_COAST_SEED, BOX_LAST, boxesDimensionOf, cellsHeld, figureOf, gridSize, occupiedOf } from "@/systems/dimensionBoxes";
import type { BoxFigure } from "@/systems/dimensionBoxes";

/**
 * the experiment under the story of the dimension page: one figure to pick (the Koch curve, the Sierpinski triangle, the Cantor dust, the model coast with a slider of its
 * roughness), a slider of the side of a cell, the grid laid over the figure with the cells that hold it filled, and the rows of numbers: the cells that hold the figure, the dimension
 * from the boxes (the count `boxDim` of the iterated maps page makes) and, for the first three figures, the exact dimension from the number of copies. every text is a label of the
 * approved file of the page
 */
type Head = { title: string; where: string; job: string; lead: string };

const FIGURES = ["koch", "sieve", "dust", "coast"] as const;
type Pick = (typeof FIGURES)[number];

// the roughness of the model coast: the dimension of its walk, from nearly a line to rough
const ROUGH = { min: 1, max: 1.6, step: 0.01, start: 1.25 };
// the side of a cell as a share of the longer side of the figure: from 1 / 128 (the finest grid) to a fourth; the slider grows to the right with the side
const SIDE = { min: 1 / BOX_LAST, max: 1 / 4, step: 0.005, start: 1 / 16 };
// the room kept round the figure, as a share of the canvas, and the weight of its line
const PAD = 0.06;
const LINE = 2;
// the opacity of the filled cells and of the lines of the grid
const FILL_ALPHA = 0.35;
const GRID_ALPHA = 0.25;
// a value of the exact dimension of each figure with its copies, by the figure
const EXACT: Partial<Record<Pick, number>> = { koch: FIGURE_DIMS.koch, sieve: FIGURE_DIMS.sieve, dust: FIGURE_DIMS.dust };
// the digits of a dimension in a readout, and of the side of a cell in the readout of the slider
const DIGITS = 2;
const SIDE_DIGITS = 2;

const local = (v: number, digits: number): string => v.toFixed(digits).replace(".", decimalOf());
/** a value with at most this many digits that count, with the decimal sign of the page's language */
const significant = (v: number, digits: number): string => String(Number(v.toPrecision(digits))).replace(".", decimalOf());

export function DimensionExperiment({ head, story }: { head: Head; story: ReactNode }) {
  const palette = useLook((s) => s.palette);
  const stage = useRef<HTMLElement | null>(null);
  const [pick, setPick] = useState<Pick>("koch");
  const [rough, setRough] = useState(ROUGH.start);
  const [side, setSide] = useState(SIDE.start);

  const figure = useMemo(() => figureOf(pick, rough, BOX_COAST_SEED), [pick, rough]);
  const held = cellsHeld(figure, side);
  const dimension = useMemo(() => boxesDimensionOf(figure), [figure]);
  const exact = EXACT[pick];

  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      ctx.fillStyle = palette.back;
      ctx.fillRect(0, 0, w, h);
      const span = Math.min((w * (1 - 2 * PAD)), h * (1 - 2 * PAD));
      const [x0, y0] = [(w - span * figure.width) / 2, (h + span * figure.height) / 2];
      const at = (x: number, y: number): [number, number] => [x0 + x * span, y0 - y * span];
      paintCells(ctx, figure, side, at, palette.roles[1] ?? palette.ink, palette.ink);
      paintFigure(ctx, figure, pick, at, palette.roles[0] ?? palette.ink, span);
    },
    [figure, side, pick, palette],
  );

  return (
    <div>
      <PageTop title={head.title} where={head.where} job={head.job} lead={head.lead} story={story} />
      <PlayColumns
        input={
          <>
            <section data-slot="panel">
              <Choices options={FIGURES.map((id) => ({ id, label: word(`fig.${id}`) }))} value={pick} onPick={(id) => setPick(id as Pick)} />
              {pick === "coast" ? (
                <div className="mt-4">
                  <Slider label={word("rough.slider")} min={ROUGH.min} max={ROUGH.max} step={ROUGH.step} value={rough} format={(v) => local(v, DIGITS)} onChange={setRough} />
                </div>
              ) : null}
              <div className="mt-4">
                <Slider label={word("boxes.side")} min={SIDE.min} max={SIDE.max} step={SIDE.step} value={side} format={(v) => significant(v, SIDE_DIGITS)} onChange={setSide} />
              </div>
              <div className="mt-4">
                <PaletteBar />
              </div>
            </section>
          </>
        }
        output={
          <>
            <section ref={stage} data-slot="plot" className="relative h-[min(620px,calc(100vh-12rem))] overflow-hidden" style={{ background: palette.back }}>
              <Frame draw={draw} className="block h-full w-full" />
            </section>
            <SaveImage stage={stage} name="dimension" />
            <Readout
              rows={[
                [word("boxes.count"), String(held)],
                [word("boxes.dim"), dimension === null ? "-" : local(dimension, DIGITS)],
                ...(exact === undefined ? [] : [[word("copies.dim"), local(exact, DIGITS)] as [string, string]]),
              ]}
            />
          </>
        }
      />
    </div>
  );
}

/** the cells that hold the figure, filled, and the lines of the grid over them; a grid finer than the finest the page counts is left out */
function paintCells(ctx: CanvasRenderingContext2D, figure: BoxFigure, side: number, at: (x: number, y: number) => [number, number], fill: string, line: string): void {
  const { cols, rows } = gridSize(figure, side);
  if (cols * rows > MOST_CELLS) return;
  ctx.save();
  ctx.globalAlpha = FILL_ALPHA;
  ctx.fillStyle = fill;
  for (const key of occupiedOf(figure, side)) {
    const [i, j] = [Math.floor(key / 65536), key % 65536];
    const [ax, ay] = at(i * side, j * side);
    const [bx, by] = at((i + 1) * side, (j + 1) * side);
    ctx.fillRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay));
  }
  ctx.globalAlpha = GRID_ALPHA;
  ctx.strokeStyle = line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= cols; i += 1) {
    const [x, top] = at(i * side, rows * side);
    const [, bottom] = at(i * side, 0);
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
  }
  for (let j = 0; j <= rows; j += 1) {
    const [left, y] = at(0, j * side);
    const [right] = at(cols * side, j * side);
    ctx.moveTo(left, y);
    ctx.lineTo(right, y);
  }
  ctx.stroke();
  ctx.restore();
}

/** the figure itself: a line through the points of the coast and the Koch curve, pieces of the dust, small squares for the Sierpinski triangle */
function paintFigure(ctx: CanvasRenderingContext2D, figure: BoxFigure, pick: Pick, at: (x: number, y: number) => [number, number], colour: string, span: number): void {
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineWidth = LINE;
  if (pick === "coast" || pick === "koch") {
    ctx.beginPath();
    figure.pts.forEach(([x, y], k) => {
      const [px, py] = at(x, y);
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  } else if (pick === "dust") {
    ctx.lineWidth = Math.max(LINE, span / BOX_LAST);
    ctx.beginPath();
    for (let k = 0; k + 1 < figure.pts.length; k += 2) {
      const [ax, ay] = at(figure.pts[k][0], figure.pts[k][1]);
      const [bx, by] = at(figure.pts[k + 1][0], figure.pts[k + 1][1]);
      ctx.moveTo(ax, ay);
      ctx.lineTo(Math.max(bx, ax + 1), by);
    }
    ctx.stroke();
  } else {
    for (const [x, y] of figure.pts) {
      const [px, py] = at(x, y);
      ctx.fillRect(px, py, 1, 1);
    }
  }
  ctx.restore();
}
