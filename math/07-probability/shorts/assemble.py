import argparse
import os
import re
import sys
from pathlib import Path

import beats
import captions
import chunks
import external
import settings
import timeline
import voice

ROOT = settings.ROOT
OUT = settings.BUILD.relative_to(ROOT)
MEDIA = settings.MEDIA.relative_to(ROOT)


def scene_name(video: str) -> str:
    source = (ROOT / video / "scene.py").read_text(encoding="utf-8")
    named = re.search(r'^SCENE\s*=\s*"(\w+)"', source, re.MULTILINE)
    if not named:
        raise ValueError(f"{video}/scene.py: no SCENE line")
    return named.group(1)


def has_filter(name: str) -> bool:
    listed = external.run([settings.FFMPEG, "-hide_banner", "-filters"], text=True)
    return re.search(rf"^\s*\S+\s+{name}\s", listed.stdout, re.MULTILINE) is not None


def pitch_filter(pitch: float, rubber: bool) -> str:
    if rubber:
        return f"rubberband=pitch={pitch}"
    rate = settings.AUDIO_RATE
    return f"asetrate={round(rate * pitch)},aresample={rate},atempo={1 / pitch:.6f}"


def ffmpeg_command(video, track, ass, out, total: float, pitch: float, rubber: bool = False) -> list[str]:
    cmd = [settings.FFMPEG, "-nostdin", "-y", "-v", "error", "-i", str(video), "-i", str(track), "-vf", f"ass={ass}"]
    if pitch != 1.0:
        cmd += ["-af", pitch_filter(pitch, rubber)]
    cmd += [
        "-map", "0:v:0", "-map", "1:a:0",
        "-c:v", "libx264", "-crf", str(settings.VIDEO_CRF), "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", settings.SOUND_RATE, "-ac", str(settings.SOUND_CHANNELS),
        "-t", f"{total:.3f}", str(out),
    ]
    return cmd


def mux(cmd: list[str]) -> None:
    external.run(cmd, settings.MUX_LIMIT, cwd=ROOT)


def render(video: str, lang: str, quality: str) -> Path:
    name = f"{video}_{lang}"
    env = os.environ | {settings.LANG_ENV: lang, settings.QUALITY_ENV: quality}
    external.run([
        sys.executable, "-m", "manim", "render", f"{video}/scene.py", scene_name(video),
        "-o", name, "--media_dir", str(MEDIA), "--disable_caching",
    ], settings.RENDER_LIMIT, stdout=None, cwd=ROOT, env=env)
    made = sorted((ROOT / MEDIA / "videos").glob(f"*/*/{name}.mp4"), key=lambda p: p.stat().st_mtime)
    if not made:
        raise FileNotFoundError(f"{name}.mp4 under {MEDIA}")
    return made[-1].relative_to(ROOT)


def describe(video: str, lang: str) -> str:
    title, steps = beats.load(video)
    rows = [title[lang], chunks.sentences(steps[0].say(lang))[0]]
    if voice.provider().name != "silent":
        rows.append(settings.VOICE_NOTE[lang])
    return "\n".join(rows) + "\n"


def assemble(video: str, lang: str, quality: str, pitch: float) -> Path:
    made = timeline.build(video, lang)
    timeline.save(made)
    folder = OUT / video / lang
    track = folder / "track.wav"
    timeline.track(made, ROOT / track)
    picture = render(video, lang, quality)
    ass = folder / "captions.ass"
    captions.write(made, ROOT / ass)
    out = OUT / f"{video}_{lang}.mp4"
    rubber = pitch != 1.0 and has_filter("rubberband")
    mux(ffmpeg_command(picture, track, ass, out, made.total, pitch, rubber))
    (ROOT / out).with_suffix(".txt").write_text(describe(video, lang), encoding="utf-8")
    return ROOT / out


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--v", required=True)
    parser.add_argument("--l", default=beats.LANGS[0], choices=beats.LANGS)
    parser.add_argument("--q", default=settings.quality(), choices=sorted(settings.QUALITIES))
    parser.add_argument("--p", type=float, default=1.0)
    args = parser.parse_args()
    print(assemble(args.v, args.l, args.q, args.p))


if __name__ == "__main__":
    main()
