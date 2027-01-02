"""Settings of the installation, sent to the phones with their config."""

from __future__ import annotations

from custom_components.appel_maison.const import DOMAIN
from homeassistant.core import HomeAssistant

from .conftest import new_key
from .test_integration import DEVICE_A, _cmd, _register

SETTINGS = {
    "stream": {
        "hls_buffer_ms": 800,
        "hls_live_offset_ms": None,
        "webrtc_port": {"enabled": True, "host": "", "port": 41239},
    },
    "diagnostics": {"trace_latency": False},
    "history": {"enabled": True, "limit": "days", "max_calls": 200, "max_days": 7},
    "monitor": {"enabled": True, "hours": 6},
    "check": {
        "enabled": True,
        "every": 3,
        "unit": "days",
        "time": "09:30:00",
        "all": False,
        "device_ids": [DEVICE_A],
        "notify_success": True,
    },
    "house": {
        "speakers": ["media_player.salon"],
        "tts": "tts.cloud",
        "script": "",
        "replies": ["J'arrive"],
    },
    "shortcuts": [
        {
            "id": "garage",
            "label": "Garage",
            "icon": "mdi:garage",
            "require_confirm": True,
            "require_biometric": False,
            "requires_code": False,
            "perform": {
                "perform_action": "cover.toggle",
                "target": {"entity_id": "cover.garage"},
            },
        }
    ],
}
SENT_AS_IS = ("stream", "diagnostics", "history")


async def test_settings_saved_and_sent_to_phones(
    hass: HomeAssistant, setup_integration, hass_ws_client
) -> None:
    """Defaults, save, invalid values refused, config of the phone updated."""
    admin = await hass_ws_client(hass)
    defaults = (await _cmd(admin, type=f"{DOMAIN}/settings/get"))["result"]
    assert defaults["stream"]["webrtc_port"] == {
        "enabled": False,
        "host": "",
        "port": 18555,
    }
    assert defaults["stream"]["hls_buffer_ms"] is None

    await _register(admin, DEVICE_A, new_key())
    before = (await _cmd(admin, type=f"{DOMAIN}/get_config", device_id=DEVICE_A))[
        "result"
    ]
    assert before["settings"]["shortcuts"] == []
    assert before["settings"]["house"]["voice"] is False
    for key in SENT_AS_IS:
        assert before["settings"][key] == defaults[key]

    saved = await _cmd(admin, type=f"{DOMAIN}/settings/save", settings=SETTINGS)
    assert saved["result"] == SETTINGS
    after = (await _cmd(admin, type=f"{DOMAIN}/get_config", device_id=DEVICE_A))[
        "result"
    ]
    for key in SENT_AS_IS:
        assert after["settings"][key] == SETTINGS[key]
    assert after["settings"]["house"] == {
        "text": True,
        "voice": True,
        "replies": ["J'arrive"],
    }
    # The action of a button stays in Home Assistant.
    assert "perform" not in after["settings"]["shortcuts"][0]
    assert after["settings"]["shortcuts"][0]["label"] == "Garage"
    assert after["config_version"] > before["config_version"]

    bad = SETTINGS | {
        "stream": {
            **SETTINGS["stream"],
            "webrtc_port": {"enabled": True, "host": "", "port": 70000},
        }
    }
    assert not (await _cmd(admin, type=f"{DOMAIN}/settings/save", settings=bad))[
        "success"
    ]
    for check in ({"time": "25:00"}, {"every": 0}):
        bad = SETTINGS | {"check": SETTINGS["check"] | check}
        answer = await _cmd(admin, type=f"{DOMAIN}/settings/save", settings=bad)
        assert not answer["success"]
    assert (await _cmd(admin, type=f"{DOMAIN}/settings/get"))["result"] == SETTINGS
