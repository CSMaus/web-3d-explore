import json
import sys

import numpy as np
import pytest
from manim import Square

import captions
import external
import raster
import settings
import short
import timeline

BROKEN = (
    "import sys\n"
    "from manim import Circle, Create, config\n"
    "import short\n"
    "config.media_dir = sys.argv[1]\n"
    "def broken(thing, dt):\n"
    "    if dt > 0:\n"
    "        raise RuntimeError('inside')\n"
    "class Probe(short.Short):\n"
    "    def setup(self):\n"
    "        pass\n"
    "    def construct(self):\n"
    "        self.play(Create(Circle().add_updater(broken)), run_time=1)\n"
    "Probe().render()\n"
)


def test_pick_top():
    assert short.pick_top("{n} бросков | {n} throws", "en", n="5 000") == "5 000 throws"
    assert short.pick_top("{n} бросков | {n} throws", "ru", n="5 000") == "5 000 бросков"
    assert short.pick_top("", "ru") is None
    assert short.pick_top("-", "en") == ""
    with pytest.raises(ValueError):
        short.pick_top("бросков", "ru")


def test_share():
    assert short.BeatTime(seconds=3.0, speech=2.2).share(0.5) == 1.5


def test_numbers():
    assert short.num(5000, "ru") == "5 000"
    assert short.num(100000, "en") == "100,000"
    assert short.num(-580, "ru") == "−580"
    assert short.dec(0.135, 3, "ru") == "0,135"
    assert short.dec(-1 / 3, 3, "en") == "−0.333"
    assert short.dec(-0.0001, 3, "en") == "0.000"


def test_paint():
    palette = [settings.BACKGROUND, settings.ACCENT_MATH, settings.ACCENT_CONTRAST, settings.ACCENT_STABLE]
    colours = raster.paint([0, 1, 2, 3, 0, 1], palette, 3)
    assert colours.shape == (2, 3, 3)
    assert colours.dtype == np.uint8
    want = [[palette[0], palette[1], palette[2]], [palette[3], palette[0], palette[1]]]
    for row in range(2):
        for col in range(3):
            assert tuple(colours[row, col]) == raster.rgb(want[row][col])
    assert raster.rgb("#FFC857") == (255, 200, 87)


def test_paint_tail():
    colours = raster.paint([1, 1, 1, 1], [settings.INK, settings.ACCENT_MATH], 3)
    assert colours.shape == (2, 3, 3)
    assert tuple(colours[1, 2]) == raster.rgb(settings.BACKGROUND)


def test_field():
    image = raster.field(raster.paint([0, 1, 1, 0], [settings.INK, settings.MUTED], 2), 4.0)
    assert image.width == pytest.approx(4.0)
    assert image.height == pytest.approx(4.0)


class Clocked(short.Short):
    video = "probe"

    def __init__(self):
        super().__init__()
        self.clock = 0.0
        slot = timeline.Slot("b01", "Раз.", 0.4, 0.65, 1.4)
        self.timeline = timeline.Timeline("probe", "ru", (slot,), 2.2)

    def now(self):
        return self.clock

    def wait(self, duration=1.0, **rest):
        self.clock += duration


def test_overrun():
    scene = Clocked()
    with pytest.raises(short.BeatOverrun) as failure, scene.beat("b01"):
        scene.clock += 3.0
    assert str(failure.value) == "b01: animations took 3.00 s, the beat has 1.00 s"


@pytest.fixture(autouse=True)
def build(tmp_path, monkeypatch):
    monkeypatch.setattr(timeline, "OUT", tmp_path / "out")
    return tmp_path / "out"


def test_said_word():
    text = "Два кубика бросили пять тысяч раз. Семёрка выпала чаще всех."
    b = short.BeatTime(5.0, 4.2, 0.4, ((0.4, 2.4), (2.9, 4.6)), text, "ru")
    assert (b.said(0), b.said(1)) == (0.4, 2.9)
    placed = captions.placed("Семёрка выпала чаще всех.", "ru", 2.9, 4.6)
    assert [b.word(1, n) for n in range(4)] == [e.start for e in placed]
    assert b.word(0, 0) == 0.4
    assert 0.4 < b.word(0, 3) < b.word(0, 4) < 2.4
    assert (b.share(0.5), b.at(0.5)) == (2.5, 2.9)


def test_beat_parts():
    scene = Clocked()
    with scene.beat("b01") as b:
        assert (b.parts, b.text, b.lang) == ((), "Раз.", "ru")


def test_still(build):
    scene = Clocked()
    scene.hold(0.3)
    scene.current = "b05"
    scene.hold(0.3 + settings.STILL_MAX + 0.5)
    assert scene.still == [("b05", 0.3, settings.STILL_MAX + 0.5)]
    scene.timeline = timeline.Timeline("probe", "ru", scene.timeline.slots, scene.clock + 1.0)
    scene.finish()
    assert json.loads((build / "probe" / "ru" / "still.json").read_text(encoding="utf-8")) == [["b05", 0.3, settings.STILL_MAX + 0.5]]


def test_still_none(build):
    scene = Clocked()
    scene.finish()
    assert json.loads((build / "probe" / "ru" / "still.json").read_text(encoding="utf-8")) == []


def test_pulse():
    scene = Clocked()
    asked = []
    scene.play = lambda *moves, **rest: asked.append((moves, rest))
    scene.pulse(Square(), 2.0)
    [(_, rest)] = asked
    assert rest == {"run_time": 2.0}
    scene.pulse(Square(), 0.0)
    assert len(asked) == 1


def test_beat_waits():
    scene = Clocked()
    with scene.beat("b01") as b:
        assert scene.clock == pytest.approx(0.4)
        assert (b.seconds, b.speech) == (1.0, 0.65)
        scene.clock += 0.6
    assert scene.clock == pytest.approx(1.4)
    scene.finish()
    assert scene.clock == pytest.approx(2.2)


def test_error_ends(tmp_path):
    with pytest.raises(external.ToolError, match="code 1") as failure:
        external.run([sys.executable, "-c", BROKEN, str(tmp_path)], limit=60, cwd=settings.ROOT)
    assert "inside" in str(failure.value)
