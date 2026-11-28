import subprocess
import sys

import pytest

import external
import settings

PARENT = (
    "import signal, subprocess, sys\n"
    "kid = subprocess.Popen([sys.executable, '-c', 'import signal; signal.pause()'])\n"
    "open(sys.argv[1], 'w').write(str(kid.pid))\n"
    "signal.pause()\n"
)


def gone(pid: int) -> bool:
    seen = subprocess.run(["ps", "-o", "stat=", "-p", str(pid)], check=False, capture_output=True, text=True, stdin=subprocess.DEVNULL)
    return seen.stdout.strip() in ("", "Z")


def test_limit_kills_group(tmp_path):
    note = tmp_path / "kid.txt"
    with pytest.raises(external.ToolError, match="ran over"):
        external.run([sys.executable, "-c", PARENT, str(note)], limit=3)
    assert gone(int(note.read_text()))


def test_stdin_closed():
    done = external.run([sys.executable, "-c", "import sys; print(len(sys.stdin.read()))"], limit=10, text=True)
    assert done.stdout.strip() == "0"


def test_error_tail():
    with pytest.raises(external.ToolError, match="code 3\nboom"):
        external.run([sys.executable, "-c", "import sys; sys.stderr.write('boom'); sys.exit(3)"], limit=10)


def test_ffmpeg_nostdin():
    assert external.prepared(["/opt/x/ffmpeg", "-i", "a"]) == ["/opt/x/ffmpeg", "-nostdin", "-i", "a"]
    assert external.prepared(["ffmpeg", "-nostdin", "-y"]) == ["ffmpeg", "-nostdin", "-y"]
    assert external.prepared([settings.FFPROBE, "-v"]) == [settings.FFPROBE, "-v"]


def test_ffmpeg_runs():
    done = external.run([settings.FFMPEG, "-hide_banner", "-version"], text=True)
    assert done.args[1] == "-nostdin" and "ffmpeg" in done.stdout
