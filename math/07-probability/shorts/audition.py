import argparse
import os
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Sequence

import beats
import settings
import voice
import voice_realtime

NO_KEY = f"no {settings.KEY_ENV}: nothing to audition"
NO_KEY_CODE = 2


@dataclass(frozen=True)
class Take:
    voice: str
    lang: str
    text: str
    folder: str = settings.AUDITION_FOLDER

    @property
    def path(self) -> Path:
        return settings.OUT / self.folder / f"{self.voice}-{self.lang}.wav"


def plan(
    video: str = settings.AUDITION_VIDEO,
    beat: str = settings.AUDITION_BEAT,
    voices: Sequence[str] = settings.AUDITION_VOICES,
    folder: str = settings.AUDITION_FOLDER,
) -> list[Take]:
    _, steps = beats.load(video)
    line = {step.id: step for step in steps}[beat]
    return [Take(name, lang, line.say(lang), folder) for name in voices for lang in beats.LANGS]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--v", default=settings.AUDITION_VIDEO)
    parser.add_argument("--b", default=settings.AUDITION_BEAT)
    parser.add_argument("--s", nargs="+", default=list(settings.AUDITION_VOICES))
    parser.add_argument("--o", default=settings.AUDITION_FOLDER)
    args = parser.parse_args(argv)
    if not os.getenv(settings.KEY_ENV):
        print(NO_KEY)
        return NO_KEY_CODE
    takes = plan(args.v, args.b, args.s, args.o)
    (settings.OUT / args.o).mkdir(parents=True, exist_ok=True)
    for name in args.s:
        lines = [(f"{args.b}-{t.lang}", t.text, t.lang, t.path) for t in takes if t.voice == name]
        voice_realtime.RealtimeProvider(voice=name).synth_mixed(lines)
    for take in takes:
        print(f"{take.path.name}  {voice.seconds(take.path):6.2f}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
