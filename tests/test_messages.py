"""Messages: storage, delivery, pictures and buttons."""

from __future__ import annotations

from pathlib import Path
import time

import pytest

from custom_components.appel_maison.const import DOMAIN, EVENT_MESSAGE_ACTION
from custom_components.appel_maison.services import SEND_MESSAGE_SCHEMA
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.service import async_get_all_descriptions

from .test_push import DEVICE, _message, _subscribe, phone  # noqa: F401

PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 50


async def _send(hass: HomeAssistant, **data) -> dict:
    return await hass.services.async_call(
        DOMAIN,
        "send_message",
        {"message": "Bonjour"} | data,
        blocking=True,
        return_response=True,
    )


async def _command(phone, kind: str, **data) -> dict:  # noqa: F811
    await phone.send_json_auto_id(
        {"type": f"{DOMAIN}/{kind}", "device_id": DEVICE, **data}
    )
    return await phone.receive_json()


async def test_message(hass: HomeAssistant, phone, tmp_path) -> None:  # noqa: F811
    """A message with a picture and a button, from the service to the action."""
    picture = tmp_path / "photo.png"
    picture.write_bytes(PNG)
    hass.config.allowlist_external_dirs = {str(tmp_path)}
    opened: list[ServiceCall] = []
    hass.services.async_register("lock", "unlock", opened.append)
    events = []
    hass.bus.async_listen(EVENT_MESSAGE_ACTION, events.append)
    await _subscribe(phone)

    answer = await _send(
        hass,
        title="Sonnette",
        image=str(picture),
        buttons=[
            {
                "label": "Ouvrir",
                "action": "lock.unlock",
                "target": {"entity_id": "lock.entree"},
            },
            {"label": "Meet", "url": "https://meet.google.com/abc"},
        ],
    )
    assert answer["phones"] == {"Téléphone": "sent"}
    kind, payload = await _message(phone)
    assert (kind, payload["title"], payload["image"]) == ("message", "Sonnette", True)
    # The action stays in Home Assistant.
    assert payload["buttons"][0] == {"label": "Ouvrir", "url": None}

    device = phone.data.devices.devices[DEVICE]
    assert await phone.data.messages.async_image(payload["id"], device) == PNG

    await phone.send_json_auto_id(
        {
            "type": f"{DOMAIN}/message_action",
            "device_id": DEVICE,
            "message_id": payload["id"],
            "index": 0,
        }
    )
    # The other phones see who pressed it.
    _, update = await _message(phone)
    assert update["done"] == {"label": "Ouvrir", "by": "Téléphone"}
    assert (await phone.receive_json())["result"]["done"] == update["done"]
    assert opened[0].data["entity_id"] == "lock.entree"
    assert events[0].data["button"] == "Ouvrir"

    # The day after, the button no longer opens the door.
    phone.data.messages.messages[0]["at"] = (time.time() - 90000) * 1000
    result = await _command(phone, "message_action", message_id=payload["id"], index=0)
    assert result["error"]["code"] == "call_error"
    assert len(opened) == 1


async def test_picture_only_for_recipients(
    hass: HomeAssistant,
    phone,  # noqa: F811
    hass_client,
    hass_admin_user,
    tmp_path,
) -> None:
    """The picture needs the token of a phone that got the message."""
    picture = tmp_path / "photo.png"
    picture.write_bytes(PNG)
    hass.config.allowlist_external_dirs = {str(tmp_path)}
    answer = await _send(hass, image=str(picture))
    url = f"/api/{DOMAIN}/message_image/{answer['message_id']}"
    code, _ = phone.data.pairing.async_create(hass_admin_user.id)
    token = await phone.data.pairing.async_exchange(code, "P")
    client = await hass_client(token)
    assert (await client.get(url)).status == 404
    phone.data.devices.devices[
        DEVICE
    ].refresh_token_id = hass.auth.async_validate_access_token(token).id
    response = await client.get(url)
    assert response.status == 200
    assert await response.read() == PNG


async def test_offline_phone_reads_later(hass: HomeAssistant, phone) -> None:  # noqa: F811
    """Nothing is lost for a phone that is off; a tag replaces a message."""
    assert (await _send(hass, tag="sel"))["phones"] == {"Téléphone": "waiting"}
    await _send(hass, message="Deux", tag="sel")
    await _send(hass, message="Trois")
    result = await _command(phone, "get_messages")
    assert [m["message"] for m in result["result"]["messages"]] == ["Trois", "Deux"]
    await phone.data.messages.async_flush()
    await phone.data.messages.async_load()
    assert len(phone.data.messages.messages) == 2


async def test_backup_and_long_text(hass: HomeAssistant, phone) -> None:  # noqa: F811
    """Without connection, the official app gets a short copy that can wait."""
    sent: list[ServiceCall] = []

    async def notify(call: ServiceCall) -> None:
        sent.append(call)

    hass.services.async_register("notify", "mobile_app_x", notify)
    phone.data.devices.async_update(DEVICE, "P", "notify.mobile_app_x")
    await _send(hass, message="é" * 5000, importance="low")
    data = sent[0].data["data"]
    assert data["ttl"] > 86400
    assert data["priority"] == "normal"
    assert len(data["intent_extras"]) < 3500
    result = await _command(phone, "get_messages")
    assert len(result["result"]["messages"][0]["message"]) == 5000


async def test_recipients(hass: HomeAssistant, phone, hass_admin_user) -> None:  # noqa: F811
    """Persons, users and phones; an unknown name is an error."""
    hass.states.async_set("person.cedric", "home", {"user_id": hass_admin_user.id})
    for name in ("person.cedric", hass_admin_user.name, "téléphone"):
        assert list((await _send(hass, recipients=name))["phones"]) == ["Téléphone"]
    with pytest.raises(ServiceValidationError):
        await _send(hass, recipients=["person.inconnu"])


async def test_forbidden_file(hass: HomeAssistant, phone) -> None:  # noqa: F811
    """A file outside the allowed folders is not sent, the text is."""
    secret = Path(hass.config.path("secrets.yaml"))
    answer = await _send(hass, image=str(secret))
    assert answer["image"] is False


async def test_described_for_the_editor(hass: HomeAssistant, phone) -> None:  # noqa: F811
    """Every field of the service has a form in the automation editor."""
    descriptions = await async_get_all_descriptions(hass)
    fields = descriptions[DOMAIN]["send_message"]["fields"]
    assert set(fields) == {str(key) for key in SEND_MESSAGE_SCHEMA.schema}
