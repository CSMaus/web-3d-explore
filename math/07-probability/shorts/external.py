import os
import signal
import subprocess
from pathlib import Path

import settings

NOSTDIN = "-nostdin"
FFMPEG_NAME = "ffmpeg"


class ToolError(RuntimeError):
    pass


def prepared(cmd) -> list[str]:
    cmd = [str(part) for part in cmd]
    if Path(cmd[0]).name == FFMPEG_NAME and NOSTDIN not in cmd:
        cmd.insert(1, NOSTDIN)
    return cmd


def tail(err) -> str:
    if isinstance(err, bytes):
        err = err.decode(errors="replace")
    return (err or "")[-settings.TOOL_TAIL:]


def stop(group: int) -> None:
    try:
        os.killpg(group, signal.SIGKILL)
    except (ProcessLookupError, PermissionError):
        pass


def run(cmd, limit: float = settings.TOOL_LIMIT, stdout=subprocess.PIPE, text: bool = False, **kw) -> subprocess.CompletedProcess:
    cmd = prepared(cmd)
    child = subprocess.Popen(cmd, stdin=subprocess.DEVNULL, stdout=stdout, stderr=subprocess.PIPE, text=text, start_new_session=True, **kw)
    try:
        out, err = child.communicate(timeout=limit)
    except subprocess.TimeoutExpired:
        stop(child.pid)
        _, err = child.communicate()
        raise ToolError(f"{cmd[0]} ran over {limit} s and was stopped\n{tail(err)}") from None
    finally:
        stop(child.pid)
        if child.poll() is None:
            child.communicate()
    if child.returncode != 0:
        raise ToolError(f"{cmd[0]} ended with code {child.returncode}\n{tail(err)}")
    return subprocess.CompletedProcess(cmd, child.returncode, out, err)
