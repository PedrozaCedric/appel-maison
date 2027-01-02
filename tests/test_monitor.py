"""Silent phones and silent test of the alarm."""

from __future__ import annotations

from datetime import datetime, timedelta
from unittest.mock import patch

import pytest

from custom_components.appel_maison import monitor as module
from custom_components.appel_maison.const import (
    DOMAIN,
    EVENT_CHECK,
    EVENT_PHONE_REACHABLE,
    EVENT_PHONE_UNREACHABLE,
)
from custom_components.appel_maison.monitor import next_check
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.util import dt as dt_util

from .test_push import DEVICE, _message, _subscribe, phone  # noqa: F401


@pytest.fixture(autouse=True)
def fast():
    """No minutes of waiting."""
    with (
        patch.object(module, "ANSWER_TIMEOUT", 0.3),
        patch.object(module, "RETRY_DELAY", 0),
    ):
        yield


@pytest.fixture
def recent(phone):  # noqa: F811
    """A phone with an app that knows the test."""
    device = phone.data.devices.devices[DEVICE]
    device.app_version = "1.6.0"
    return device


async def _answer(client, problems: list[str]) -> None:
    kind, payload = await _message(client)
    assert kind == "check"
    await client.send_json_auto_id(
        {
            "type": f"{DOMAIN}/report_check",
            "device_id": DEVICE,
            "check_id": payload["check_id"],
            "channel": payload["channel"],
            "problems": problems,
        }
    )


async def test_interval(hass: HomeAssistant) -> None:
    """Days keep the chosen time, hours count from the last test."""
    await hass.config.async_set_time_zone("Europe/Zurich")
    zone = dt_util.get_default_time_zone()
    days = {"every": 7, "unit": "days", "time": "10:00:00"}
    armed = datetime(2027, 3, 25, 9, 0, tzinfo=zone)
    assert next_check(days, None, armed) == datetime(2027, 3, 25, 10, 0, tzinfo=zone)
    late = armed + timedelta(hours=2)
    assert next_check(days, None, late) == datetime(2027, 3, 26, 10, 0, tzinfo=zone)
    # Across the change to summer time.
    last = datetime(2027, 3, 25, 10, 3, tzinfo=zone)
    assert next_check(days, last, armed) == datetime(2027, 4, 1, 10, 0, tzinfo=zone)
    hours = {"every": 6, "unit": "hours", "time": "10:00:00"}
    assert next_check(hours, last, armed) == last + timedelta(hours=6)


async def test_results(hass: HomeAssistant, phone, recent) -> None:  # noqa: F811
    """What a phone answers, or does not."""
    monitor = phone.data.monitor
    events = []
    hass.bus.async_listen(EVENT_CHECK, events.append)

    async def run() -> dict:
        task = hass.async_create_task(monitor.async_check(devices=[recent]))
        await _answer(phone, problems)
        assert (await phone.receive_json())["success"]
        return (await task)[DEVICE]

    assert (await monitor.async_check())[DEVICE]["status"] == "silent"
    await _subscribe(phone)
    problems: list[str] = []
    assert (await run())["status"] == "ok"
    problems = ["notifications"]
    result = await run()
    assert (result["status"], result["problems"]) == ("problem", ["notifications"])

    # The backup channel is there, but nothing comes back through it.
    sent: list[ServiceCall] = []
    hass.services.async_register("notify", "mobile_app_x", sent.append)
    phone.data.devices.async_update(DEVICE, "P", "notify.mobile_app_x")
    problems = []
    result = await run()
    assert (result["status"], result["problems"]) == ("problem", ["backup"])
    assert len(sent) == 1

    recent.app_version = "1.5.0"
    assert (await monitor.async_check())[DEVICE]["status"] == "outdated"
    assert not events


async def test_scheduled(hass: HomeAssistant, phone, recent) -> None:  # noqa: F811
    """Due: three attempts, then an alert; not again before the next interval."""
    monitor = phone.data.monitor
    events = []
    hass.bus.async_listen(EVENT_CHECK, events.append)
    now = dt_util.utcnow() + timedelta(days=2)
    phone.data.store.settings["monitor"]["enabled"] = False
    with patch.object(monitor, "_async_probe", wraps=monitor._async_probe) as probe:  # noqa: SLF001
        await monitor.async_work(now)
        assert probe.call_count == 3
        await monitor.async_work(now + timedelta(days=5))
        assert probe.call_count == 3
    assert events[0].data == {"success": False, "phones": {"Téléphone": "silent"}}
    message = phone.data.messages.messages[-1]
    assert "Téléphone : n'a pas répondu" in message["message"]
    assert message["category"] == "Technique"
    assert f"{DOMAIN}_check" in hass.data["persistent_notification"]

    phone.data.store.settings["check"] |= {"all": False, "device_ids": []}
    assert monitor.selected() == []
    phone.data.store.settings["check"]["device_ids"] = [DEVICE]
    assert monitor.selected() == [recent]


async def test_silent_phone(hass: HomeAssistant, phone, recent) -> None:  # noqa: F811
    """Told once, then told when it is back."""
    monitor = phone.data.monitor
    phone.data.store.settings["check"]["enabled"] = False
    monitor.async_settings_changed()
    assert monitor.next_run() is None
    lost, back = [], []
    hass.bus.async_listen(EVENT_PHONE_UNREACHABLE, lost.append)
    hass.bus.async_listen(EVENT_PHONE_REACHABLE, back.append)
    now = dt_util.utcnow()
    await monitor.async_work(now + timedelta(hours=11))
    assert not lost
    for hours in (13, 14):
        await monitor.async_work(now + timedelta(hours=hours))
    await hass.async_block_till_done()
    assert [e.data["device_name"] for e in lost] == ["Téléphone"]
    key = f"{DOMAIN}_{DEVICE}"
    assert key in hass.data["persistent_notification"]
    # Nobody else to tell.
    assert not phone.data.messages.messages

    await _subscribe(phone)
    await monitor.async_work(now + timedelta(hours=15))
    await hass.async_block_till_done()
    assert len(back) == 1
    assert key not in hass.data["persistent_notification"]


async def test_saving_battery(hass: HomeAssistant, phone, recent) -> None:  # noqa: F811
    """A phone saving its battery is only expected once a day."""
    recent.economy = True
    phone.data.store.settings["check"]["enabled"] = False
    phone.data.monitor.async_settings_changed()
    now = dt_util.utcnow()
    await phone.data.monitor.async_work(now + timedelta(hours=25))
    assert not phone.data.store.health.get("unreachable")
    await phone.data.monitor.async_work(now + timedelta(hours=27))
    assert phone.data.store.health["unreachable"] == [DEVICE]


async def test_panel(hass: HomeAssistant, phone, recent, hass_ws_client) -> None:  # noqa: F811
    """The panel runs the test and shows its result."""
    admin = await hass_ws_client(hass)
    await admin.send_json_auto_id(
        {"type": f"{DOMAIN}/check/run", "device_ids": [DEVICE]}
    )
    result = (await admin.receive_json())["result"][DEVICE]
    assert result["text"] == "n'a pas répondu"
    await admin.send_json_auto_id({"type": f"{DOMAIN}/devices/list"})
    assert (await admin.receive_json())["result"][0]["check"] == result
    await admin.send_json_auto_id({"type": f"{DOMAIN}/check/get"})
    assert (await admin.receive_json())["result"]["next_run"]
