"""Direct (WebSocket) and backup (official app) channels."""

from __future__ import annotations

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.appel_maison.const import DOMAIN
from custom_components.appel_maison.security.crypto import decrypt_payload
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.setup import async_setup_component

from .conftest import DOORBELL, new_key

DEVICE = "device-aaaaaaaaaaaaaaaa"
HARDWARE = {
    "manufacturer": "samsung",
    "model": "SM-S921B",
    "screen": {
        "width_dp": 360,
        "height_dp": 780,
        "density": 3,
        "insets": {"top": 24, "bottom": 24, "left": 0, "right": 0},
    },
}


@pytest.fixture
async def phone(hass: HomeAssistant, hass_ws_client, hass_admin_user):
    """An integration with real channels, one call and one paired phone."""
    await async_setup_component(hass, "http", {})
    await async_setup_component(hass, "script", {})
    hass.services.async_register("test", "light_on", lambda call: None)
    entry = MockConfigEntry(domain=DOMAIN)
    entry.add_to_hass(hass)
    await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    data = entry.runtime_data
    definition = DOORBELL | {
        "targets": {"all": True, "device_ids": [], "user_ids": []},
        "data_sources": [],
    }
    data.store.definitions[definition["id"]] = definition
    code, _ = data.pairing.async_create(hass_admin_user.id)
    client = await hass_ws_client(hass, await data.pairing.async_exchange(code, "P"))
    client.key = new_key()
    client.data = data
    client.definition = definition["id"]
    await client.send_json_auto_id(
        {
            "type": f"{DOMAIN}/register_device",
            "device_id": DEVICE,
            "name": "Téléphone",
            "platform": "android",
            "app_version": "1",
            "encryption_key": client.key,
            "hardware": HARDWARE,
        }
    )
    assert (await client.receive_json())["success"]
    yield client
    await data.calls.async_cancel_all()


async def _subscribe(client) -> int:
    await client.send_json_auto_id(
        {"type": f"{DOMAIN}/subscribe_pushes", "device_id": DEVICE}
    )
    answer = await client.receive_json()
    assert answer["success"]
    return answer["id"]


async def _message(client) -> tuple[str, dict]:
    event = (await client.receive_json())["event"]
    return event["kind"], decrypt_payload(client.key, event["kind"], event["payload"])


async def test_direct(hass: HomeAssistant, phone) -> None:
    """A connected phone receives the call, then its cancellation."""
    await _subscribe(phone)
    call = await phone.data.calls.async_start(phone.definition)
    kind, payload = await _message(phone)
    assert (kind, payload["call_id"]) == ("incoming_call", call.id)
    await phone.data.calls.async_cancel_definition(phone.definition)
    kind, payload = await _message(phone)
    assert (kind, payload["state"]) == ("call_cancelled", "cancelled")


async def test_late_connection_catches_up(hass: HomeAssistant, phone) -> None:
    """A phone that connects while the call is ringing rings."""
    call = await phone.data.calls.async_start(phone.definition)
    await _subscribe(phone)
    kind, payload = await _message(phone)
    assert (kind, payload["call_id"]) == ("incoming_call", call.id)


async def test_backup_found_from_the_model(hass: HomeAssistant, phone) -> None:
    """The official app of the same model hands the encrypted message over."""
    sent: list[ServiceCall] = []

    async def notify(call: ServiceCall) -> None:
        sent.append(call)

    hass.services.async_register("notify", "mobile_app_sm_s921b", notify)
    MockConfigEntry(
        domain="mobile_app", data={"model": "SM-S921B", "device_name": "SM-S921B"}
    ).add_to_hass(hass)
    device = phone.data.devices.devices[DEVICE]
    assert phone.data.push.can_push(device)

    call = await phone.data.calls.async_start(phone.definition)
    assert sent[0].data["message"] == "command_broadcast_intent"
    # As the official app reads them: name:value:type, separated by commas.
    extras = dict(
        part.split(":")[:2] for part in sent[0].data["data"]["intent_extras"].split(",")
    )
    assert extras["device"] == DEVICE
    payload = decrypt_payload(phone.key, extras["kind"], extras["payload"])
    assert payload["call_id"] == call.id

    # Two phones of the same model: the choice is left to the panel.
    hass.services.async_register("notify", "mobile_app_autre", notify)
    MockConfigEntry(
        domain="mobile_app", data={"model": "SM-S921B", "device_name": "Autre"}
    ).add_to_hass(hass)
    assert phone.data.push.notify_action(device) is None
    phone.data.devices.async_update(DEVICE, "P", "notify.mobile_app_autre")
    assert phone.data.push.notify_action(device) == "mobile_app_autre"
    phone.data.devices.async_update(DEVICE, "P", "none")
    assert not phone.data.push.can_push(device)


async def test_failing_backup_does_not_stop_the_call(
    hass: HomeAssistant, phone
) -> None:
    """The direct channel rings even when the official app is unreachable."""

    async def notify(call: ServiceCall) -> None:
        raise TimeoutError

    hass.services.async_register("notify", "mobile_app_x", notify)
    phone.data.devices.async_update(DEVICE, "P", "notify.mobile_app_x")
    await _subscribe(phone)
    await phone.data.calls.async_start(phone.definition)
    assert (await _message(phone))[0] == "incoming_call"
    assert phone.data.push.last_push[DEVICE]["channels"] == ["direct"]


async def test_battery_saving(hass: HomeAssistant, phone) -> None:
    """The backup is tested alone; the saving mode survives a registration."""
    sent: list[ServiceCall] = []

    async def notify(call: ServiceCall) -> None:
        sent.append(call)

    async def command(kind: str, **data) -> dict:
        await phone.send_json_auto_id(
            {"type": f"{DOMAIN}/{kind}", "device_id": DEVICE, **data}
        )
        return await phone.receive_json()

    assert (await command("test_backup"))["result"] == {"sent": False}
    hass.services.async_register("notify", "mobile_app_x", notify)
    phone.data.devices.async_update(DEVICE, "P", "notify.mobile_app_x")
    await _subscribe(phone)
    # The next message is the answer: nothing came on the direct channel.
    assert (await command("test_backup"))["result"] == {"sent": True}
    assert "kind:backup_test:" in sent[0].data["data"]["intent_extras"]

    assert (await command("set_economy", economy=True))["success"]
    await command(
        "register_device",
        name="Téléphone",
        platform="android",
        app_version="1",
        encryption_key=phone.key,
        hardware=HARDWARE,
    )
    assert phone.data.devices.devices[DEVICE].economy is True
