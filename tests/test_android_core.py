"""The network code of the Android app against a real Home Assistant."""

from __future__ import annotations

import asyncio
from pathlib import Path
import shutil
import subprocess
from urllib.parse import urlencode

import pytest

from custom_components.appel_maison.const import EVENT_ACTION_EXECUTED, PAIR_LINK
from homeassistant.core import HomeAssistant

from .test_push import phone  # noqa: F401

ANDROID = Path(__file__).parent.parent / "android"
SOURCES = ANDROID / "app/src/main/java/ch/appelmaison/app"
JSON_JAR = Path("/usr/share/java/json-latest.jar")

pytestmark = pytest.mark.skipif(
    not (shutil.which("javac") and JSON_JAR.exists()), reason="needs javac and org.json"
)


async def test_phone_core(
    hass: HomeAssistant,
    phone,  # noqa: F811
    hass_client,
    hass_admin_user,
    tmp_path,
    socket_enabled,
) -> None:
    """Pair, register, receive a call, answer it, press a button, reconnect."""
    files = [
        SOURCES / f"{n}.java" for n in ("B64", "Crypto", "HaSession", "Pairing")
    ] + [ANDROID / "tests/CoreTest.java"]
    subprocess.run(  # noqa: ASYNC221
        ["javac", "-encoding", "UTF-8", "-cp", JSON_JAR, "-d", tmp_path, *files],
        check=True,
    )
    server = (await hass_client()).server
    code, _ = phone.data.pairing.async_create(hass_admin_user.id)
    link = f"{PAIR_LINK}?{urlencode({'url': f'http://127.0.0.1:{server.port}', 'code': code})}"
    definition = phone.data.store.definitions[phone.definition]
    action = next(a for a in definition["actions"] if a["kind"] == "perform")
    executed = []
    hass.bus.async_listen(EVENT_ACTION_EXECUTED, executed.append)

    process = await asyncio.create_subprocess_exec(
        "java",
        "-cp",
        f"{JSON_JAR}:{tmp_path}",
        "ch.appelmaison.app.CoreTest",
        link,
        action["id"],
        stdout=subprocess.PIPE,
    )

    async def line() -> str:
        return (await asyncio.wait_for(process.stdout.readline(), 30)).decode().strip()

    assert await line() == "READY"
    await phone.data.calls.async_start(phone.definition)
    assert await line() == "get_call ringing"
    assert await line() == "answer answered"
    assert await line() == "ACTION"
    assert len(executed) == 1
    entry = hass.config_entries.async_entries("appel_maison")[0]
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert await line() == "CLOSED"
    assert await asyncio.wait_for(process.wait(), 30) == 0
