from itertools import pairwise

from manim import (
    DOWN,
    TAU,
    UP,
    Arrow,
    Create,
    FadeIn,
    FadeOut,
    GrowArrow,
    GrowFromEdge,
    MoveAlongPath,
    Sector,
    Transform,
    VGroup,
    linear,
    there_and_back,
)

import chunks
import layout
import mathx
import parts
import settings
from short import Short, num
from v06_ruin import data
from v06_ruin import places as P

SCENE = "Ruin"
LONGEST = max(len(game) - 1 for game in data.FAIR + data.UNFAIR)
WINS = {"ru": "сорока девяти", "en": "forty-nine"}
FORTY = {"ru": "сорока играх", "en": "forty games"}
FIFTY = {"ru": "пятьдесят на пятьдесят", "en": "fifty to fifty"}
NINE = {"ru": "сорок девять", "en": "forty-nine"}
TAGS = ({"ru": "одна ставка", "en": "one bet"}, {"ru": "по одной монете", "en": "one coin at a time"})


def heard(b, phrase: str) -> float:
    want = [chunks.bare(w) for w in phrase.split()]
    for i, sentence in enumerate(chunks.sentences(b.text)):
        words = [chunks.bare(w) for w in sentence.split()]
        for n in range(len(words) - len(want) + 1):
            if words[n:n + len(want)] == want:
                return b.word(i, n)
    raise ValueError(f"{phrase!r} is not in {b.text!r}")


def at(toss: float, span: int) -> float:
    return P.X0 + (P.X1 - P.X0) * toss / span


def up(coins: float) -> float:
    return P.LOW + P.COIN_TALL * coins


def reach() -> float:
    return mathx.reach_chance(data.START, data.GOAL, data.P)


def wall(y: float, colour: str):
    return parts.line((P.X0, y), (P.X1, y), colour, P.WALL_STROKE)


def names(lang: str) -> VGroup:
    return VGroup(
        parts.text(num(data.GOAL, lang), P.NAME_SIZE, settings.ACCENT_STABLE, (P.NAME_X, P.HIGH)),
        parts.text(num(0, lang), P.NAME_SIZE, settings.ACCENT_CONTRAST, (P.NAME_X, P.LOW)),
    )


def player():
    return parts.dot((P.X0, P.DOT_Y), P.DOT, settings.INK).set_z_index(P.FRONT)


def slice_of(start: float, share: float, colour: str) -> Sector:
    return Sector(
        radius=P.COIN * settings.STAGE_UNIT,
        start_angle=TAU * start,
        angle=TAU * share,
        color=colour,
        arc_center=layout.S(*P.COIN_AT),
    )


def coin_of(win: float) -> VGroup:
    return VGroup(
        slice_of(P.COIN_TURN, win, settings.ACCENT_STABLE),
        slice_of(P.COIN_TURN + win, 1 - win, settings.ACCENT_CONTRAST),
    )


def split(share: float) -> VGroup:
    cut = P.HIGH - (P.HIGH - P.LOW) * share
    return VGroup(
        parts.box(P.BAR_X0, cut, P.BAR_X1, P.HIGH, settings.ACCENT_STABLE),
        parts.box(P.BAR_X0, P.LOW, P.BAR_X1, cut, settings.ACCENT_CONTRAST),
    )


def trail(game, first: int, last: int, span: int, colour: str, width: float):
    return parts.path([(at(t, span), up(game[t])) for t in range(first, last + 1)], colour, width)


def tint(game) -> str:
    return settings.ACCENT_STABLE if game[-1] >= data.GOAL else settings.ACCENT_CONTRAST


def crowd(games) -> VGroup:
    return VGroup(*[
        trail(game, 0, len(game) - 1, LONGEST, tint(game), P.THIN).set_stroke(opacity=P.SEEN)
        for game in games
    ])


def arrow(start: float, end: float, width: float) -> Arrow:
    return Arrow(
        layout.S(P.X0, start),
        layout.S(P.X0, end),
        buff=0,
        stroke_width=width,
        color=settings.INK,
        tip_length=P.TIP * settings.STAGE_UNIT,
    )


def arrows(high: float, low: float) -> VGroup:
    return VGroup(arrow(P.DOT_Y + P.ARROW_GAP, P.HIGH, high), arrow(P.DOT_Y - P.ARROW_GAP, P.LOW, low))


def sides(lang: str) -> VGroup:
    words = num(data.GOAL - data.START, lang)
    return VGroup(
        parts.text(words, P.SIDE_SIZE, settings.INK, (P.SIDE_X, (P.DOT_Y + P.HIGH) / 2)),
        parts.text(words, P.SIDE_SIZE, settings.INK, (P.SIDE_X, (P.DOT_Y + P.LOW) / 2)),
    )


def stops() -> list[int]:
    bets = len(data.ONE_UNFAIR) - 1
    return [bets * k // P.COUNT_PARTS for k in range(P.COUNT_PARTS + 1)]


def counter(bets: int, lang: str):
    return parts.text(num(bets, lang), P.COUNT_SIZE, settings.INK, P.COUNT_AT)


def drift() -> float:
    return data.P - (1 - data.P)


def mean_line():
    return parts.line(
        (at(0, P.GAME_SPAN), up(data.START)),
        (at(P.MEAN_TOSSES, P.GAME_SPAN), up(data.START + drift() * P.MEAN_TOSSES)),
        settings.INK, P.MEAN_STROKE, dashed=True,
    )


def gap(lang: str) -> VGroup:
    x = at(P.MEAN_TOSSES, P.GAME_SPAN)
    end = data.START + drift() * P.MEAN_TOSSES
    return VGroup(
        parts.line((at(0, P.GAME_SPAN), up(data.START)), (x, up(data.START)), settings.MUTED, P.LEVEL_STROKE, dashed=True),
        parts.line((x, up(data.START)), (x, up(end)), settings.ACCENT_MATH, P.GAP_STROKE),
        parts.dot((x, up(end)), P.GAP_DOT, settings.ACCENT_MATH),
        parts.text(num(round(data.START - end), lang), P.GAP_SIZE, settings.ACCENT_MATH, (x + P.GAP_NAME_X, up((data.START + end) / 2))),
    )


def pair(lang: str) -> VGroup:
    v = data.values(lang)
    made = VGroup()
    looks = ((data.P, settings.ACCENT_MATH, v["pc"]), (reach(), settings.ACCENT_STRUCTURE, v["reach_pc"]))
    for (x0, x1), (share, colour, words) in zip(P.PAIR, looks):
        top = P.LOW + P.PAIR_TALL * share
        made.add(parts.box(x0, P.LOW, x1, top, colour))
        made.add(parts.text(words, P.PAIR_SIZE, colour, ((x0 + x1) / 2, top + P.PAIR_GAP)))
    return made


def tags(lang: str) -> VGroup:
    return VGroup(*[
        layout.fit_width(parts.text(tag[lang], P.TAG_SIZE, settings.MUTED, ((x0 + x1) / 2, P.TAG_Y)), P.TAG_W * settings.STAGE_UNIT)
        for (x0, x1), tag in zip(P.PAIR, TAGS)
    ])


class Ruin(Short):
    video = "v06_ruin"

    def rest(self, thing, until: float) -> None:
        if until - self.now() > settings.STILL_MAX:
            self.pulse(thing, until)
        else:
            self.hold(until)

    def span(self, want: float, until: float) -> float:
        return max(self.frame(), min(want, until - self.now()))

    def construct(self):
        v = data.values(self.lang)
        upper = wall(P.HIGH, settings.ACCENT_STABLE)
        lower = wall(P.LOW, settings.ACCENT_CONTRAST)
        marks = names(self.lang)
        dot = player()
        with self.beat("b01") as b:
            self.play(FadeIn(dot), run_time=self.span(b.share(0.2), b.said(1)))
            self.rest(dot, b.said(1))
            self.top("старт {start}, цель {goal} | start {start}, goal {goal}", **v)
            self.play(Create(upper), Create(lower), FadeIn(marks), run_time=self.span(b.share(0.35), b.at(1)))
            self.rest(VGroup(upper, lower, marks), b.at(1))
        coin = coin_of(data.P)
        with self.beat("b02") as b:
            win = heard(b, WINS[self.lang])
            self.rest(dot, b.said(1))
            self.play(FadeIn(coin), run_time=self.span(b.share(0.25), win))
            self.rest(coin, win)
            self.top("выигрыш в {pc} бросках из 100 | wins {pc} tosses of 100", **v)
            self.rest(coin, b.at(1))
        bar = split(reach())
        with self.beat("b03") as b:
            forty = heard(b, FORTY[self.lang])
            self.rest(coin, b.said(1))
            self.play(GrowFromEdge(bar[0], UP), GrowFromEdge(bar[1], DOWN), run_time=self.span(b.share(0.3), forty))
            self.rest(bar, forty)
            self.top("до цели: {reach_pc} игр из 100 | reaches the goal: {reach_pc} games of 100", **v)
            self.rest(bar, b.at(1))
        with self.beat("b04") as b:
            self.play(
                bar.animate.set_fill(opacity=P.DIM),
                coin.animate.set_fill(opacity=P.DIM),
                run_time=b.share(0.5),
            )
            self.rest(VGroup(bar, coin), b.at(1))

        last = len(data.ONE_UNFAIR) - 1
        first = trail(data.ONE_UNFAIR, 0, P.FIRST_STEPS, P.STEP_SPAN, settings.ACCENT_STRUCTURE, P.TRAIL_STROKE)
        tail = trail(data.ONE_UNFAIR, P.FIRST_STEPS, last, P.STEP_SPAN, settings.ACCENT_STRUCTURE, P.TRAIL_STROKE)
        with self.beat("b05") as b:
            self.top("-")
            self.play(Create(first), MoveAlongPath(dot, first), run_time=b.share(0.6), rate_func=linear)
            self.rest(first, b.at(1))
        with self.beat("b06") as b:
            self.play(Create(tail), MoveAlongPath(dot, tail), run_time=b.share(0.45), rate_func=linear)
            self.play(upper.animate.set_stroke(width=P.FLASH), run_time=b.share(0.2), rate_func=there_and_back)
            self.rest(VGroup(first, tail), b.at(1))
        both = arrows(P.ARROW_STROKE, P.ARROW_STROKE)
        far = sides(self.lang)
        with self.beat("b07") as b:
            fifty = heard(b, FIFTY[self.lang])
            self.play(
                FadeOut(first), FadeOut(tail),
                dot.animate.move_to(layout.S(P.X0, P.DOT_Y)),
                run_time=self.span(b.share(0.2), fifty),
            )
            self.rest(dot, fifty)
            self.top("монета 50 на 50 | a 50 to 50 coin")
            self.play(Transform(coin, coin_of(data.EVEN)), run_time=self.span(b.share(0.15), b.said(1)))
            self.rest(coin, b.said(1))
            self.play(GrowArrow(both[0]), GrowArrow(both[1]), FadeIn(far), run_time=self.span(b.share(0.3), b.at(1)))
            self.rest(VGroup(both, far), b.at(1))
        with self.beat("b08") as b:
            self.rest(VGroup(both, far), b.said(1))
            self.top("до цели: 1 из 2 | reaches the goal: 1 of 2")
            self.play(Transform(bar, split(data.EVEN)), run_time=self.span(b.share(0.25), b.at(1)))
            self.rest(bar, b.at(1))
        fair = crowd(data.FAIR)
        with self.beat("b09") as b:
            self.play(FadeOut(both), FadeOut(far), run_time=self.span(b.share(0.1), b.said(1)))
            self.play(Create(fair, lag_ratio=0), run_time=self.span(b.share(0.45), b.said(1)), rate_func=linear)
            self.rest(fair, b.said(1))
            self.top("до цели: {fair_wins} из 100 | reached the goal: {fair_wins} of 100", **v)
            self.rest(fair, b.at(1))

        with self.beat("b10") as b:
            nine = heard(b, NINE[self.lang])
            self.top("-")
            self.play(FadeOut(fair), FadeOut(bar), run_time=self.span(b.share(0.2), nine))
            self.rest(coin, nine)
            self.top("выигрыш в {pc} бросках из 100 | wins {pc} tosses of 100", **v)
            self.play(Transform(coin, coin_of(data.P)), run_time=self.span(b.share(0.2), b.at(1)))
            self.rest(coin, b.at(1))
        marks_at = stops()
        single = VGroup(*[
            trail(data.ONE_UNFAIR, a, z, P.GAME_SPAN, settings.ACCENT_STRUCTURE, P.TRAIL_STROKE)
            for a, z in pairwise(marks_at)
        ])
        tally = counter(marks_at[0], self.lang)
        with self.beat("b11") as b:
            self.add(tally)
            for k, (piece, stop) in enumerate(zip(single, marks_at[1:])):
                if k == 1:
                    self.rest(VGroup(single[0], tally), b.said(1))
                    self.top("в среднем {bets} бросков | {bets} tosses on average", **v)
                end = b.said(1) if k == 0 else b.at(1)
                room = (end - self.now()) / (1 if k == 0 else len(single) - k)
                self.play(Create(piece), run_time=self.span(min(b.share(P.PIECE), room), end), rate_func=linear)
                self.remove(tally)
                tally = counter(stop, self.lang)
                self.add(tally)
            self.rest(single, b.at(1))
        slope = mean_line()
        drop = gap(self.lang)
        with self.beat("b12") as b:
            self.play(Create(slope), run_time=self.span(b.share(0.4), b.said(1)))
            self.rest(slope, b.said(1))
            self.play(
                Create(drop[0]), Create(drop[1]), FadeIn(drop[2]), FadeIn(drop[3]),
                run_time=self.span(b.share(0.2), b.at(1)),
            )
            self.rest(VGroup(slope, drop), b.at(1))
        unfair = crowd(data.UNFAIR)
        with self.beat("b13") as b:
            self.top("-")
            self.play(FadeOut(single), FadeOut(tally), FadeOut(slope), FadeOut(drop), run_time=self.span(b.share(0.1), b.said(1)))
            self.play(Create(unfair, lag_ratio=0), run_time=self.span(b.share(0.45), b.said(1)), rate_func=linear)
            self.rest(unfair, b.said(1))
            self.top("до цели: {unfair_wins} из 100 | reached the goal: {unfair_wins} of 100", **v)
            self.rest(unfair, b.at(1))

        with self.beat("b14") as b:
            self.top("-")
            self.play(FadeOut(unfair), FadeOut(coin), run_time=self.span(b.share(0.3), b.said(1)))
            self.rest(dot, b.said(1))
            self.top("ставка 10 монет | a stake of 10 coins")
            self.rest(dot, b.at(1))
        bet = arrows(P.ARROW_WIDE * data.P, P.ARROW_WIDE * (1 - data.P))
        with self.beat("b15") as b:
            nine = heard(b, WINS[self.lang])
            self.play(GrowArrow(bet[0]), GrowArrow(bet[1]), run_time=self.span(b.share(0.4), nine))
            self.rest(bet, nine)
            self.top("до цели: {pc} из 100 | reaches the goal: {pc} of 100", **v)
            self.rest(bet, b.at(1))
        two = pair(self.lang)
        named = tags(self.lang)
        with self.beat("b16") as b:
            self.top("{pc} против {reach_pc} | {pc} against {reach_pc}", **v)
            self.play(FadeOut(bet), FadeOut(dot), FadeOut(upper), FadeOut(lower), FadeOut(marks), run_time=b.share(0.15))
            self.play(
                GrowFromEdge(two[0], DOWN), GrowFromEdge(two[2], DOWN), FadeIn(two[1]), FadeIn(two[3]), FadeIn(named),
                run_time=b.share(0.4),
            )
            self.rest(two, b.at(1))
        again = player()
        tilt = crowd(data.UNFAIR)
        with self.beat("b17") as b:
            self.top("старт {start}, цель {goal} | start {start}, goal {goal}", **v)
            self.play(FadeOut(two), FadeOut(named), run_time=b.share(0.12))
            self.play(FadeIn(upper), FadeIn(lower), FadeIn(marks), FadeIn(again), run_time=b.share(0.12))
            self.play(Create(tilt, lag_ratio=0), run_time=b.share(0.45), rate_func=linear)
            self.rest(tilt, b.at(1))
        self.finish()
