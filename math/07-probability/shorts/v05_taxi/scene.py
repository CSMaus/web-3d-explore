import math

import numpy as np
from manim import (
    DOWN,
    Create,
    FadeIn,
    FadeOut,
    GrowFromEdge,
    LaggedStart,
    VGroup,
    linear,
    there_and_back,
)

import chunks
import layout
import mathx
import parts
import raster
import settings
from short import Short, dec, num
from v05_taxi import data
from v05_taxi import places as P

SCENE = "Taxi"
U = settings.STAGE_UNIT
SAME = {"ru": "столько же, сколько в самом начале", "en": "the same as at the very start"}
LEFT = {"ru": "ждать осталось не больше десяти", "en": "at most ten are left"}


def heard(b, phrase: str) -> float:
    want = [chunks.bare(w) for w in phrase.split()]
    for i, sentence in enumerate(chunks.sentences(b.text)):
        words = [chunks.bare(w) for w in sentence.split()]
        for n in range(len(words) - len(want) + 1):
            if words[n:n + len(want)] == want:
                return b.word(i, n)
    raise ValueError(f"{phrase!r} is not in {b.text!r}")


def at(minutes: float) -> float:
    return P.X0 + (P.X1 - P.X0) * minutes / data.SPAN


def up(density: float) -> float:
    return P.BASE + (P.TOP - P.BASE) * density / P.MOST


def drift(minutes: float):
    return layout.S(at(minutes), 0) - layout.S(at(0), 0)


def scale(y: float, lang: str) -> VGroup:
    marks = range(0, data.SPAN + 1, P.TICK_EVERY)
    ticks = VGroup(*[parts.line((at(t), y), (at(t), y - P.TICK_DROP), settings.MUTED, P.TICK_STROKE) for t in marks])
    names = VGroup(*[parts.text(num(t, lang), P.LABEL_SIZE, settings.MUTED, (at(t), y - P.LABEL_DROP)) for t in marks])
    return VGroup(parts.line((at(0), y), (at(data.SPAN), y), settings.MUTED, P.AXIS_STROKE), ticks, names)


def gone() -> VGroup:
    x, y = at(data.WAITED), P.AXIS_Y + P.NOW_GAP
    return VGroup(
        parts.line((at(0), P.AXIS_Y), (x, P.AXIS_Y), settings.MUTED, P.GONE_STROKE),
        parts.area([(x - P.NOW_HALF, y + P.NOW_TALL), (x + P.NOW_HALF, y + P.NOW_TALL), (x, y)], settings.INK, 1),
        parts.dot((at(0), P.AXIS_Y + P.PERSON_UP), P.PERSON, settings.INK),
    )


def span(start: float, y: float, colour: str, dashed: bool = False):
    return parts.line((at(start), y), (at(start + data.WAITED), y), colour, P.SPAN_STROKE, dashed)


def strokes():
    step = data.SPAN / P.MARK_COLS
    waits = np.asarray(data.WAITS)
    inside = waits[waits < data.SPAN]
    counts = np.bincount((inside / step).astype(int), minlength=P.MARK_COLS)[:P.MARK_COLS]
    seen = 1 - (1 - P.MARK_SEEN) ** counts
    back, ink = np.array(raster.rgb(settings.BACKGROUND)), np.array(raster.rgb(settings.INK))
    row = (back + (ink - back) * seen[:, None]).round().astype(np.uint8)
    rows = round(P.MARK_TALL * P.MARK_COLS / (P.X1 - P.X0))
    image = raster.field(np.tile(row[None], (rows, 1, 1)), (P.X1 - P.X0) * U)
    return image.move_to(layout.S((P.X0 + P.X1) / 2, P.AXIS_Y + P.MARK_GAP + P.MARK_TALL / 2))


def columns(bins: int, fill: float = 1.0) -> VGroup:
    return parts.bars(data.bars(data.WAITS, bins), P.X0, P.X1, P.BASE, P.TOP, settings.ACCENT_STRUCTURE, most=P.MOST, fill=fill)


def bin_width(bins: int, lang: str) -> str:
    w = data.SPAN / bins
    return num(round(w), lang) if w == round(w) else dec(w, data.W_PLACES, lang)


def bin_top(bins: int) -> str:
    if data.SPAN / bins == 1:
        return "корзина {w} минута | bins of {w} minute"
    return "корзина {w} минуты | bins of {w} minutes"


def trace(start: float, end: float) -> list:
    grid = [start + (end - start) * i / (P.CURVE_POINTS - 1) for i in range(P.CURVE_POINTS)]
    return [(at(t), up(mathx.density("exponential", t))) for t in grid]


def curve(start: float, end: float):
    return parts.path(trace(start, end), settings.ACCENT_STABLE, P.CURVE_STROKE)


def tail():
    edge = [(at(data.SPAN), P.BASE), (at(data.LONG), P.BASE)]
    return parts.area(trace(data.LONG, data.SPAN) + edge, settings.ACCENT_STABLE, P.SHADE)


def cut(minutes: float, top: float):
    return parts.line((at(minutes), P.BASE), (at(minutes), top), settings.INK, P.CUT_STROKE)


def level() -> float:
    return up(mathx.density("uniform", 0))


def half(start: float, colour: str):
    return parts.box(at(start), P.BASE, at(start + data.WAITED), level(), colour, P.BUS_FILL, P.BUS_STROKE)


def small(colour: str, width: float):
    grid = [P.TAXI_SPAN * i / (P.CURVE_POINTS - 1) for i in range(P.CURVE_POINTS)]
    return parts.path([
        (
            P.TAXI_X0 + (P.TAXI_X1 - P.TAXI_X0) * t / P.TAXI_SPAN,
            P.TAXI_Y + P.TAXI_TALL * mathx.density("exponential", t) / P.MOST,
        )
        for t in grid
    ], colour, width)


def taxi() -> VGroup:
    return VGroup(
        parts.line((P.TAXI_X0, P.TAXI_Y), (P.TAXI_X1, P.TAXI_Y), settings.MUTED, P.AXIS_STROKE),
        small(settings.ACCENT_MATH, P.COPY_STROKE),
        small(settings.ACCENT_STABLE, P.CURVE_STROKE),
    )


class Taxi(Short):
    video = "v05_taxi"

    def rest(self, thing, until: float) -> None:
        if until - self.now() > settings.STILL_MAX:
            self.pulse(thing, until)
        else:
            self.hold(until)

    def span(self, want: float, until: float) -> float:
        return max(self.frame(), min(want, until - self.now()))

    def construct(self):
        v = data.values(self.lang)
        axis = scale(P.AXIS_Y, self.lang)
        past = gone()
        stretch, mark, person = past
        with self.beat("b01") as b:
            self.play(FadeIn(axis), FadeIn(person), FadeIn(mark), run_time=self.span(b.share(0.15), b.said(2)))
            self.rest(VGroup(person, mark), b.said(2))
            self.top("прошло 10 минут | 10 minutes gone")
            self.play(Create(stretch), run_time=self.span(b.share(0.25), b.at(1)))
            self.rest(past, b.at(1))
        ahead = span(data.WAITED, P.AHEAD_Y, settings.ACCENT_MATH)
        first = span(0, P.START_Y, settings.INK, dashed=True)
        with self.beat("b02") as b:
            same = heard(b, SAME[self.lang])
            self.rest(past, b.said(1))
            self.top("в среднем ещё {mean} минут | {mean} more minutes on average", **v)
            self.play(Create(ahead), run_time=self.span(b.share(0.25), same))
            self.rest(ahead, same)
            self.play(Create(first), run_time=self.span(b.share(0.25), b.at(1)))
            self.rest(VGroup(ahead, first), b.at(1))
        with self.beat("b03") as b:
            self.top("-")
            self.play(FadeOut(ahead), FadeOut(first), FadeOut(past), run_time=b.share(0.5))
            self.rest(axis, b.at(1))

        marks = strokes()
        with self.beat("b04") as b:
            self.top("{waits} ожиданий | {waits} waits", **v)
            self.play(FadeIn(marks, shift=DOWN * P.MARK_FALL * U), run_time=b.share(0.4))
            self.rest(marks, b.at(1))
        heap = columns(P.BINS[0])
        with self.beat("b05") as b:
            self.top("корзина 5 минут | bins of 5 minutes")
            self.play(axis.animate.shift(layout.S(0, P.BASE) - layout.S(0, P.AXIS_Y)), FadeOut(marks), run_time=b.share(0.3))
            self.play(LaggedStart(*[GrowFromEdge(bar, DOWN) for bar in heap], lag_ratio=0.2), run_time=b.share(0.4))
            self.rest(heap, b.at(1))
        with self.beat("b06") as b:
            for k, bins in enumerate(P.BINS[1:], 1):
                finer = columns(bins)
                self.rest(heap, b.at(k / len(P.BINS)))
                self.play(
                    FadeOut(heap), FadeIn(finer), *self.top_moves(bin_top(bins), w=bin_width(bins, self.lang)),
                    run_time=b.share(P.SWAP),
                )
                heap = finer
            self.rest(heap, b.at(1))

        left = curve(0, data.WAITED)
        right = curve(data.WAITED, data.SPAN)
        with self.beat("b07") as b:
            self.play(Create(left), heap.animate.set_fill(opacity=P.DIM_BARS), run_time=b.share(0.15), rate_func=linear)
            self.play(Create(right), run_time=b.share(0.5), rate_func=linear)
            self.rest(VGroup(left, right), b.at(1))
        shade = tail()
        with self.beat("b08") as b:
            self.play(FadeIn(shade), run_time=b.share(0.5))
            self.rest(shade, b.at(1))
        wall = cut(data.LONG, P.TOP)
        with self.beat("b09") as b:
            self.top("дольше 20 минут: {beyond20} | over 20 minutes: {beyond20}", **v)
            self.play(Create(wall), run_time=b.share(0.25))
            self.play(shade.animate.set_fill(opacity=P.BLINK), run_time=b.share(0.4), rate_func=there_and_back)
            self.rest(shade, b.at(1))
        with self.beat("b10") as b:
            self.top("-")
            self.play(
                wall.animate.shift(drift(data.WAITED) - drift(data.LONG)),
                FadeOut(shade), FadeOut(heap),
                left.animate.set_stroke(opacity=P.DIM_CURVE),
                run_time=self.span(b.share(0.6), b.said(1)),
            )
            self.rest(right, b.said(1))
            self.top("ещё ждут: {still} из {waits} | still waiting: {still} of {waits}", **v)
            self.rest(right, b.at(1))
        moved = right.copy().set_stroke(settings.ACCENT_MATH, P.COPY_STROKE)
        with self.beat("b11") as b:
            self.add(moved)
            self.bring_to_back(moved)
            self.play(moved.animate.shift(-drift(data.WAITED)), run_time=b.share(0.6))
            self.rest(moved, b.at(1))
        with self.beat("b12") as b:
            self.play(
                moved.animate.stretch(math.e, 1, about_point=layout.S(P.X0, P.BASE)),
                left.animate.set_stroke(opacity=1),
                run_time=b.share(0.6),
            )
            self.rest(VGroup(moved, left), b.at(1))
        before = span(0, P.START_Y, settings.INK)
        after = span(data.WAITED, P.AHEAD_Y, settings.ACCENT_MATH)
        with self.beat("b13") as b:
            self.top("в среднем ещё {mean} минут | {mean} more minutes on average", **v)
            self.play(Create(before), Create(after), run_time=b.share(0.5))
            self.rest(VGroup(before, after), b.at(1))

        halves = VGroup(half(0, settings.ACCENT_STRUCTURE), half(data.WAITED, settings.ACCENT_STRUCTURE))
        with self.beat("b14") as b:
            self.top("-")
            self.play(
                FadeOut(left), FadeOut(right), FadeOut(moved), FadeOut(before), FadeOut(after), FadeOut(wall),
                run_time=self.span(b.share(0.25), b.said(1)),
            )
            self.rest(axis, b.said(1))
            self.top("автобус каждые 20 минут | a bus every 20 minutes")
            self.play(FadeIn(halves), run_time=self.span(b.share(0.4), b.at(1)))
            self.rest(halves, b.at(1))
        gate = cut(data.WAITED, level() + P.CUT_OVER)
        short = half(data.WAITED, settings.ACCENT_MATH)
        with self.beat("b15") as b:
            slide = heard(b, LEFT[self.lang])
            self.play(Create(gate), run_time=self.span(b.share(0.2), slide))
            self.rest(VGroup(halves, gate), slide)
            self.top("осталось не больше 10 минут | at most 10 minutes left")
            self.add(short)
            self.play(
                halves[0].animate.set_fill(opacity=P.DIM_HALF).set_stroke(opacity=P.DIM_HALF),
                FadeOut(halves[1]),
                short.animate.shift(-drift(data.WAITED)),
                run_time=self.span(b.share(0.35), b.at(1)),
            )
            self.rest(short, b.at(1))
        floor = parts.line((at(0), P.BASE), (at(P.BUS_SPAN), P.BASE), settings.MUTED, P.AXIS_STROKE)
        bus = VGroup(floor, halves[0], short, gate)
        cab = taxi()
        with self.beat("b16") as b:
            self.top("-")
            self.play(FadeOut(axis), FadeIn(floor), run_time=self.span(b.share(0.15), b.said(1)))
            self.play(
                bus.animate.scale(P.BUS_SMALL).move_to(layout.S(*P.BUS_AT), aligned_edge=DOWN),
                run_time=self.span(b.share(0.3), b.said(1)),
            )
            self.rest(bus, b.said(1))
            self.play(FadeIn(cab), run_time=self.span(b.share(0.2), b.at(1)))
            self.rest(cab, b.at(1))
        base = VGroup(scale(P.AXIS_Y, self.lang), gone())
        pair = VGroup(span(data.WAITED, P.AHEAD_Y, settings.ACCENT_MATH), span(0, P.START_Y, settings.INK, dashed=True))
        with self.beat("b17") as b:
            self.play(FadeOut(bus), FadeOut(cab), run_time=self.span(b.share(0.2), b.said(1)))
            self.play(FadeIn(base), run_time=self.span(b.share(0.25), b.said(1)))
            self.rest(base, b.said(1))
            self.top("прошло 10 минут | 10 minutes gone")
            self.play(Create(pair), run_time=self.span(b.share(0.3), b.at(1)))
            self.rest(pair, b.at(1))
        self.finish()
