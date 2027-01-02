"""What the phones send to the house: replies, voice, quick buttons; videos."""

from __future__ import annotations

import asyncio
import shutil
import subprocess
from unittest.mock import patch

import pytest

from custom_components.appel_maison.const import DOMAIN, EVENT_REPLY
from homeassistant.core import HomeAssistant, ServiceCall

from .test_messages import _command, _send
from .test_push import DEVICE, _message, _subscribe, phone  # noqa: F401

WAV = b"RIFF\x00\x00\x00\x00WAVEfmt " + b"0" * 2000


@pytest.fixture
def house(hass: HomeAssistant, phone) -> dict[str, list[ServiceCall]]:  # noqa: F811
    """A speaker, a voice and a script for the screens."""
    calls: dict[str, list[ServiceCall]] = {"speak": [], "play": [], "script": []}
    hass.services.async_register("tts", "speak", calls["speak"].append)
    hass.services.async_register("media_player", "play_media", calls["play"].append)
    hass.services.async_register("script", "turn_on", calls["script"].append)
    hass.states.async_set("media_player.salon", "idle")
    phone.data.store.settings["house"] = {
        "speakers": ["media_player.salon", "media_player.absent"],
        "tts": "tts.cloud",
        "script": "script.annonce",
        "replies": [],
    }
    phone.data.devices.async_update(DEVICE, "Téléphone", None, "Papa")
    return calls


async def test_reply(hass: HomeAssistant, phone, house) -> None:  # noqa: F811
    """A reply is spoken, shown, fired, and kept under the message."""
    events = []
    hass.bus.async_listen(EVENT_REPLY, events.append)
    await _subscribe(phone)
    await _send(hass, reply=True, tag="appel_enfant", category="Enfants")
    _, payload = await _message(phone)
    assert (payload["reply"], payload["category"]) == (True, "Enfants")

    await phone.send_json_auto_id(
        {
            "type": f"{DOMAIN}/message_reply",
            "device_id": DEVICE,
            "message_id": payload["id"],
            "text": " J'arrive ",
        }
    )
    _, update = await _message(phone)
    assert update["update"] is True
    answer = (await phone.receive_json())["result"]
    assert answer["replies"] == update["replies"]
    assert (answer["replies"][0]["text"], answer["replies"][0]["by"]) == (
        "J'arrive",
        "Papa",
    )
    speak = house["speak"][0].data
    assert speak["message"] == "Papa dit : J'arrive"
    assert speak["media_player_entity_id"] == ["media_player.salon"]
    shown = house["script"][0].data["variables"]
    assert (shown["titre"], shown["texte"], shown["parler"]) == (
        "💬 Message de Papa",
        "J'arrive",
        "",
    )
    assert (events[0].data["tag"], events[0].data["text"], events[0].data["name"]) == (
        "appel_enfant",
        "J'arrive",
        "Papa",
    )

    await _send(hass, message="sans réponse")
    _, other = await _message(phone)
    refused = await _command(phone, "message_reply", message_id=other["id"], text="a")
    assert refused["error"]["code"] == "call_error"


async def test_say_without_speaker(hass: HomeAssistant, phone, house) -> None:  # noqa: F811
    """The script speaks when the speakers cannot; nothing at all: an error."""
    hass.states.async_set("media_player.salon", "unavailable")
    assert (await _command(phone, "say", text="Bonjour"))["success"]
    assert house["script"][0].data["variables"]["parler"] == "Papa dit : Bonjour"
    assert not house["speak"]
    phone.data.store.settings["house"]["script"] = ""
    assert not (await _command(phone, "say", text="Bonjour"))["success"]


async def test_failing_speaker(hass: HomeAssistant, phone, house) -> None:  # noqa: F811
    """A failure is told to the phone."""

    async def fail(call: ServiceCall) -> None:
        raise ValueError("panne")

    hass.services.async_register("tts", "speak", fail)
    phone.data.store.settings["house"]["script"] = ""
    answer = await _command(phone, "say", text="Bonjour")
    assert "panne" in answer["error"]["message"]


async def test_voice(
    hass: HomeAssistant,
    phone,  # noqa: F811
    house,
    hass_client,
    hass_client_no_auth,
    hass_admin_user,
) -> None:
    """Only a paired phone can speak; the speaker fetches the recording."""
    await hass.config.async_update(internal_url="http://192.168.1.10:8123")
    code, _ = phone.data.pairing.async_create(hass_admin_user.id)
    token = await phone.data.pairing.async_exchange(code, "P")
    client = await hass_client(token)
    url = f"/api/{DOMAIN}/voice"
    assert (await client.post(url, data=WAV)).status == 404
    phone.data.devices.devices[
        DEVICE
    ].refresh_token_id = hass.auth.async_validate_access_token(token).id
    assert (await client.post(url, data=b"x" * 5000)).status == 400
    assert (await client.post(url, data=WAV)).status == 200
    played = house["play"][0].data
    assert played["announce"] is True
    prefix = "http://192.168.1.10:8123"
    assert played["media_content_id"].startswith(prefix)
    path = played["media_content_id"].removeprefix(prefix)
    speaker = await hass_client_no_auth()
    response = await speaker.get(path)
    assert response.status == 200
    assert await response.read() == WAV
    assert (await speaker.get(f"/api/{DOMAIN}/audio/autre.wav")).status == 404
    assert (await speaker.post(url, data=WAV)).status == 401

    answer = await _send(hass, reply=True)
    response = await client.post(f"{url}?message_id={answer['message_id']}", data=WAV)
    assert (await response.json())["replies"][0]["voice"] is True


async def test_shortcut(hass: HomeAssistant, phone, hass_admin_user) -> None:  # noqa: F811
    """A quick button runs as the user of the phone, with the code typed."""
    calls: list[ServiceCall] = []
    hass.services.async_register("alarm_control_panel", "alarm_arm_away", calls.append)
    phone.data.store.settings["shortcuts"] = [
        {
            "id": "a",
            "label": "Armer",
            "icon": "",
            "require_confirm": False,
            "require_biometric": False,
            "requires_code": True,
            "perform": {
                "perform_action": "alarm_control_panel.alarm_arm_away",
                "target": {"entity_id": "alarm_control_panel.maison"},
            },
        }
    ]
    assert (await _command(phone, "run_shortcut", shortcut_id="a", code="12"))[
        "success"
    ]
    assert calls[0].data["code"] == "12"
    assert calls[0].context.user_id == hass_admin_user.id
    assert not (await _command(phone, "run_shortcut", shortcut_id="b"))["success"]


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="needs ffmpeg")
async def test_video(
    hass: HomeAssistant,
    phone,  # noqa: F811
    hass_client,
    hass_admin_user,
    tmp_path,
) -> None:
    """The message leaves at once, its video follows; a broken camera is not fatal."""
    source = tmp_path / "camera.mp4"
    subprocess.run(  # noqa: ASYNC221
        ["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=d=6:r=10"]
        + ["-c:v", "libx264", "-g", "10", "-pix_fmt", "yuv420p", str(source)],
        check=True,
    )
    messages = phone.data.messages
    messages._videos = tmp_path / "videos"  # noqa: SLF001
    await _subscribe(phone)
    with patch(
        "homeassistant.components.camera.async_get_stream_source",
        side_effect=[str(source), "/nulle/part.mp4"],
    ):
        answer = await _send(hass, video="camera.entree", video_seconds=2)
        _, first = await _message(phone)
        assert first["video"] == "recording"
        _, second = await asyncio.wait_for(_message(phone), 20)
        assert (second["video"], second["update"]) == ("ready", True)
        await _send(hass, video="camera.entree")
        await _message(phone)
        _, broken = await asyncio.wait_for(_message(phone), 20)
        assert broken["video"] is None

    file = messages.video(answer["message_id"], phone.data.devices.devices[DEVICE])
    probe = subprocess.run(  # noqa: ASYNC221
        ["ffmpeg", "-i", str(file)], capture_output=True, text=True, check=False
    ).stderr
    assert "Duration: 00:00:02" in probe

    url = f"/api/{DOMAIN}/message_video/{answer['message_id']}"
    code, _ = phone.data.pairing.async_create(hass_admin_user.id)
    token = await phone.data.pairing.async_exchange(code, "P")
    client = await hass_client(token)
    assert (await client.get(url)).status == 404
    phone.data.devices.devices[
        DEVICE
    ].refresh_token_id = hass.auth.async_validate_access_token(token).id
    response = await client.get(url)
    assert response.status == 200
    assert response.content_type == "video/mp4"
    assert len(await response.read()) == file.stat().st_size

    for _ in range(21):
        messages.messages.append(messages.messages[0] | {"id": "x", "video": "ready"})
    await messages._async_prune()  # noqa: SLF001
    assert messages.messages[0]["video"] is None
    assert not file.exists()
