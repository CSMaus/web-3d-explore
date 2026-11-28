import argparse
import hashlib
import json
import os
import wave
from dataclasses import dataclass
from pathlib import Path

from openai import OpenAI

import beats
import chunks
import external
import settings
import voice_realtime

CACHE = settings.CACHE


@dataclass(frozen=True)
class Clip:
    path: Path
    seconds: float
    parts: tuple[tuple[float, float], ...] = ()


def write_wav(path, data: bytes, rate: int = settings.AUDIO_RATE) -> None:
    with wave.open(str(path), "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(settings.SAMPLE_BYTES)
        out.setframerate(rate)
        out.writeframes(data)


@dataclass(frozen=True)
class SilentProvider:
    name: str = "silent"
    model: str = ""

    def synth(self, text: str, lang: str, out_path) -> None:
        length = settings.SILENT_LEAD + len(text) / settings.SILENT_CHARS_PER_SECOND
        write_wav(out_path, bytes(round(length * settings.AUDIO_RATE) * settings.SAMPLE_BYTES))


@dataclass(frozen=True)
class SpeechProvider:
    name: str = "speech"
    model: str = settings.VOICE_MODEL
    voice: str = settings.SPEECH_VOICE
    style: dict | None = None

    def synth(self, text: str, lang: str, out_path) -> None:
        reply = OpenAI().audio.speech.create(
            model=self.model,
            voice=self.voice,
            input=text,
            instructions=(self.style or settings.VOICE_STYLE)[lang],
            response_format="wav",
        )
        Path(out_path).write_bytes(reply.read())


MAKERS = {
    "silent": SilentProvider,
    "speech": SpeechProvider,
    "realtime": voice_realtime.RealtimeProvider,
}
STYLES = {"realtime": settings.READ_STYLE}


def mode() -> str:
    asked = os.getenv(settings.VOICE_ENV, settings.VOICE_DEFAULT)
    if asked == settings.VOICE_DEFAULT:
        return "realtime" if os.getenv(settings.KEY_ENV) else "silent"
    if asked not in MAKERS:
        raise ValueError(f"{settings.VOICE_ENV}={asked}")
    return asked


def provider():
    return MAKERS[mode()]()


def fields(source, lang: str, text: str) -> dict:
    return {
        "provider": source.name,
        "model": source.model,
        "voice": getattr(source, "voice", "") or settings.VOICE,
        "instruction": STYLES.get(source.name, settings.VOICE_STYLE)[lang],
        "lang": lang,
        "text": text,
    }


def key(source, lang: str, text: str, *extra) -> str:
    packed = json.dumps(list(fields(source, lang, text).values()) + list(extra), ensure_ascii=False)
    return hashlib.sha256(packed.encode("utf-8")).hexdigest()[:settings.KEY_SIZE]


def seconds(path) -> float:
    with wave.open(str(path), "rb") as clip:
        return clip.getnframes() / clip.getframerate()


def tidy(raw, out, trim: bool) -> None:
    cmd = [settings.FFMPEG, "-y", "-v", "error", "-i", str(raw)]
    if trim:
        cut = f"silenceremove=start_periods=1:start_threshold={settings.TRIM_DB}dB"
        cmd += ["-af", f"{cut},areverse,{cut},areverse"]
    cmd += ["-ac", "1", "-ar", str(settings.AUDIO_RATE), "-c:a", "pcm_s16le", str(out)]
    external.run(cmd)


def said(text: str) -> list[str]:
    return chunks.sentences(text) or [text]


def part_path(source, lang: str, part: str) -> Path:
    return CACHE / f"{key(source, lang, part)}.wav"


def write_note(path, note: dict) -> None:
    path.with_suffix(".json").write_text(json.dumps(note, ensure_ascii=False, indent=2), encoding="utf-8")


def frames(path) -> bytes:
    with wave.open(str(path), "rb") as clip:
        return clip.readframes(clip.getnframes())


def joined(source, lang: str, text: str) -> Clip:
    paths = [part_path(source, lang, part) for part in said(text)]
    if len(paths) == 1:
        length = seconds(paths[0])
        return Clip(paths[0], length, ((0.0, length),))
    rate, size = settings.AUDIO_RATE, settings.SAMPLE_BYTES
    gap = bytes(round(settings.PART_PAUSE * rate) * size)
    data, parts = b"", []
    for path in paths:
        piece = frames(path)
        at = len(data) / size / rate
        parts.append((at, at + len(piece) / size / rate))
        data += piece + gap
    data = data[:len(data) - len(gap)]
    out = CACHE / f"{key(source, lang, text, settings.PART_PAUSE)}.wav"
    if not out.exists() or max(p.stat().st_mtime for p in paths) > out.stat().st_mtime:
        write_wav(out, data)
        write_note(out, fields(source, lang, text) | {"seconds": seconds(out), "parts": parts})
    return Clip(out, len(data) / size / rate, tuple(parts))


def speak_all(lines: list[tuple[str, str]], lang: str, provider=None) -> list[Clip]:
    source = provider or MAKERS[mode()]()
    missing = {}
    for beat, text in lines:
        for part in said(text):
            path = part_path(source, lang, part)
            if not path.exists():
                missing.setdefault(path, (beat, part, CACHE / "raw" / path.name))
    counts = []
    if missing:
        (CACHE / "raw").mkdir(parents=True, exist_ok=True)
        if hasattr(source, "synth_all"):
            counts = source.synth_all(list(missing.values()), lang)
        else:
            counts = [source.synth(part, lang, raw) for _, part, raw in missing.values()]
    counts = list(counts or []) + [0] * len(missing)
    for (path, (_, part, raw)), count in zip(missing.items(), counts):
        tidy(raw, path, source.name != "silent")
        write_note(path, fields(source, lang, part) | {"seconds": seconds(path), "retries": count or 0})
    return [joined(source, lang, text) for _, text in lines]


def retries(source, lang: str, text: str) -> int:
    total = 0
    for part in said(text):
        note = part_path(source, lang, part).with_suffix(".json")
        total += json.loads(note.read_text(encoding="utf-8")).get("retries", 0)
    return total


def speak(text: str, lang: str, provider=None) -> Clip:
    return speak_all([(settings.LONE_BEAT, text)], lang, provider)[0]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--v", required=True)
    parser.add_argument("--l", default=beats.LANGS[0], choices=beats.LANGS)
    args = parser.parse_args()
    _, steps = beats.load(args.v)
    lines = [(beat.id, beat.say(args.l)) for beat in steps]
    source = provider()
    total, failed = 0.0, 0
    for (beat, text), clip in zip(lines, speak_all(lines, args.l, source)):
        count = retries(source, args.l, text)
        total += clip.seconds
        failed += count
        print(f"{beat}  {clip.seconds:6.2f}  {count}  {text}")
    print(f"sum  {total:6.2f}  {failed}")


if __name__ == "__main__":
    main()
