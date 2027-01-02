"""Services callable from automations and scripts."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.core import (
    HomeAssistant,
    ServiceCall,
    ServiceResponse,
    SupportsResponse,
    callback,
)
from homeassistant.exceptions import ServiceValidationError
import homeassistant.helpers.config_validation as cv

from .const import (
    DEFAULT_VIDEO_SECONDS,
    DOMAIN,
    SERVICE_CANCEL_CALL,
    SERVICE_SEND_MESSAGE,
    SERVICE_TRIGGER_CALL,
)
from .runtime import AppelMaisonData, get_runtime

TRIGGER_CALL_SCHEMA = vol.Schema(
    {
        vol.Required("call_id"): cv.string,
        vol.Optional("variables", default={}): dict,
        vol.Optional("overrides", default={}): vol.Schema(
            {vol.Optional("camera_entity"): cv.entity_id}
        ),
    }
)
CANCEL_CALL_SCHEMA = vol.Schema({vol.Required("call_id"): cv.string})


def _button(value: dict[str, Any]) -> dict[str, Any]:
    if "url" in value and "action" in value:
        raise vol.Invalid("a button has either an action or an url")
    return value


SEND_MESSAGE_SCHEMA = vol.Schema(
    {
        vol.Required("message"): cv.string,
        vol.Optional("title"): cv.string,
        vol.Optional("recipients", default=[]): vol.All(cv.ensure_list, [cv.string]),
        vol.Exclusive("camera", "picture"): cv.entity_domain(["camera", "image"]),
        vol.Exclusive("image", "picture"): cv.string,
        vol.Optional("importance", default="normal"): vol.In(["low", "normal", "high"]),
        vol.Optional("tag"): cv.string,
        vol.Optional("category"): vol.All(cv.string, vol.Length(max=30)),
        vol.Optional("reply", default=False): cv.boolean,
        vol.Optional("video"): cv.entity_domain("camera"),
        vol.Optional("video_seconds", default=DEFAULT_VIDEO_SECONDS): vol.All(
            vol.Coerce(int), vol.Range(min=2, max=20)
        ),
        vol.Optional("buttons", default=[]): vol.All(
            cv.ensure_list,
            vol.Length(max=3),
            [
                vol.All(
                    {
                        vol.Required("label"): vol.All(cv.string, vol.Length(max=40)),
                        vol.Optional("id"): cv.string,
                        vol.Optional("url"): vol.All(cv.url, vol.Length(max=400)),
                        vol.Optional("action"): cv.service,
                        vol.Optional("target"): dict,
                        vol.Optional("data"): dict,
                    },
                    _button,
                )
            ],
        ),
    }
)


def _runtime(hass: HomeAssistant) -> AppelMaisonData:
    data = get_runtime(hass)
    if data is None:
        raise ServiceValidationError(
            translation_domain=DOMAIN, translation_key="not_loaded"
        )
    return data


def _check_definition(data: AppelMaisonData, call_id: str) -> None:
    definition = data.store.definitions.get(call_id)
    if definition is None:
        raise ServiceValidationError(
            translation_domain=DOMAIN,
            translation_key="unknown_call",
            translation_placeholders={"call_id": call_id},
        )
    if not definition.get("enabled", True):
        raise ServiceValidationError(
            translation_domain=DOMAIN,
            translation_key="call_disabled",
            translation_placeholders={"call_id": call_id},
        )


@callback
def async_setup_services(hass: HomeAssistant) -> None:
    """Register the services (once, in async_setup)."""

    async def trigger_call(service_call: ServiceCall) -> None:
        data = _runtime(hass)
        call_id = service_call.data["call_id"]
        _check_definition(data, call_id)
        # Conditions configured in the panel are not checked here: the
        # automation calling the service decides when the call starts.
        await data.calls.async_start(
            call_id,
            service_call.data["variables"],
            service_call.data["overrides"],
            source={"trigger": "service"},
        )

    async def cancel_call(service_call: ServiceCall) -> None:
        data = _runtime(hass)
        await data.calls.async_cancel_definition(service_call.data["call_id"])

    async def send_message(service_call: ServiceCall) -> ServiceResponse:
        values = service_call.data
        return await _runtime(hass).messages.async_send(
            message=values["message"],
            title=values.get("title"),
            recipients=values["recipients"],
            image_entity=values.get("camera"),
            image_path=values.get("image"),
            buttons=[dict(button) for button in values["buttons"]],
            importance=values["importance"],
            tag=values.get("tag"),
            category=values.get("category"),
            reply=values["reply"],
            video_entity=values.get("video"),
            video_seconds=values["video_seconds"],
        )

    hass.services.async_register(
        DOMAIN,
        SERVICE_SEND_MESSAGE,
        send_message,
        schema=SEND_MESSAGE_SCHEMA,
        supports_response=SupportsResponse.OPTIONAL,
    )
    hass.services.async_register(
        DOMAIN, SERVICE_TRIGGER_CALL, trigger_call, schema=TRIGGER_CALL_SCHEMA
    )
    hass.services.async_register(
        DOMAIN, SERVICE_CANCEL_CALL, cancel_call, schema=CANCEL_CALL_SCHEMA
    )
