"""WebSocket commands used by the configuration panel (admins only)."""

from __future__ import annotations

from datetime import time
from typing import Any
from urllib.parse import urlencode

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
import homeassistant.helpers.config_validation as cv
from homeassistant.helpers.network import NoURLAvailableError, get_url

from ..const import DOMAIN, PAIR_LINK, PROTOCOL_VERSION
from ..monitor import describe
from ..runtime import AppelMaisonData, get_runtime
from ..timing import with_summary
from ..validation import InvalidDefinition, async_validate_definition


def _runtime(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> AppelMaisonData | None:
    data = get_runtime(hass)
    if data is None:
        connection.send_error(msg["id"], "not_loaded", "Appel Maison is not loaded")
    return data


def _check_result(data: AppelMaisonData, device_id: str) -> dict[str, Any] | None:
    """Last silent test of a phone, with its result in words."""
    result = data.store.health.get("results", {}).get(device_id)
    return result and result | {"text": describe(result)}


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/info"})
@websocket_api.require_admin
@callback
def ws_info(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Return general information for the panel."""
    if data := _runtime(hass, connection, msg):
        connection.send_result(
            msg["id"],
            {
                "protocol_version": PROTOCOL_VERSION,
                "config_version": data.store.config_version,
            },
        )


# Call definitions ---------------------------------------------------------


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/definitions/list"})
@websocket_api.require_admin
@callback
def ws_definitions_list(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Return every call definition."""
    if data := _runtime(hass, connection, msg):
        connection.send_result(msg["id"], list(data.store.definitions.values()))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/definitions/save",
        # Fully validated by async_validate_definition.
        vol.Required("definition"): dict,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_definitions_save(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Create or replace a call definition, if Home Assistant can run it."""
    if (data := _runtime(hass, connection, msg)) is None:
        return
    try:
        definition = await async_validate_definition(hass, msg["definition"])
    except InvalidDefinition as err:
        connection.send_error(msg["id"], "invalid_definition", str(err))
        return
    data.store.async_set_definition(definition)
    connection.send_result(msg["id"], definition)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/definitions/delete",
        vol.Required("definition_id"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_definitions_delete(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Delete a call definition; its running calls stop on every phone."""
    if data := _runtime(hass, connection, msg):
        await data.calls.async_cancel_definition(msg["definition_id"])
        data.store.async_delete_definition(msg["definition_id"])
        connection.send_result(msg["id"])


# Devices ------------------------------------------------------------------


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/devices/list"})
@websocket_api.require_admin
@callback
def ws_devices_list(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Return every device, without secrets."""
    if data := _runtime(hass, connection, msg):
        connection.send_result(
            msg["id"],
            [
                d.as_public_dict()
                | {
                    "has_access": data.devices.has_access(d),
                    "connected": data.push.is_connected(d),
                    "backup": data.push.notify_action(d),
                    "unreachable": d.id in data.store.health.get("unreachable", []),
                    "check": _check_result(data, d.id),
                }
                for d in data.devices.devices.values()
            ],
        )


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/devices/notify_choices"}
)
@websocket_api.require_admin
@callback
def ws_devices_notify_choices(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Return the phones of the official app, for the backup channel."""
    if data := _runtime(hass, connection, msg):
        connection.send_result(msg["id"], data.push.notify_choices())


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/devices/update",
        vol.Required("device_id"): str,
        vol.Required("name"): vol.All(str, vol.Length(min=1, max=100)),
        vol.Optional("notify_service"): vol.Match(
            r"^(auto|none|notify\.mobile_app_[a-z0-9_]+)$"
        ),
        vol.Optional("nickname"): vol.All(str, vol.Length(max=40)),
    }
)
@websocket_api.require_admin
@callback
def ws_devices_update(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Rename a device and choose its backup channel."""
    if (data := _runtime(hass, connection, msg)) is None:
        return
    if msg["device_id"] not in data.devices.devices:
        connection.send_error(msg["id"], "not_found", "Unknown device")
        return
    data.devices.async_update(
        msg["device_id"], msg["name"], msg.get("notify_service"), msg.get("nickname")
    )
    connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/devices/revoke",
        vol.Required("device_id"): str,
    }
)
@websocket_api.require_admin
@callback
def ws_devices_revoke(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Revoke a device and delete its token: the phone loses every access."""
    if (data := _runtime(hass, connection, msg)) is None:
        return
    if msg["device_id"] not in data.devices.devices:
        connection.send_error(msg["id"], "not_found", "Unknown device")
        return
    data.devices.async_revoke(msg["device_id"])
    connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/devices/delete",
        vol.Required("device_id"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_devices_delete(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Delete a device and its token. The phone has to be paired again."""
    if data := _runtime(hass, connection, msg):
        data.devices.async_delete(msg["device_id"])
        connection.send_result(msg["id"])


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/devices/test_call",
        vol.Required("device_id"): str,
        vol.Required("definition_id"): str,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_devices_test_call(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Ring one device with a call definition, ignoring triggers and cooldown."""
    if (data := _runtime(hass, connection, msg)) is None:
        return
    device = data.devices.get_active(msg["device_id"])
    if device is None or msg["definition_id"] not in data.store.definitions:
        connection.send_error(msg["id"], "not_found", "Unknown device or call")
        return
    call = await data.calls.async_start(
        msg["definition_id"], source={"trigger": "test"}, only_device=device
    )
    connection.send_result(msg["id"], call.as_dict() if call else None)


# Settings -----------------------------------------------------------------

_BUFFER_MS = vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=0, max=60000)))


def _time(value: str) -> str:
    """Accept only a time of day."""
    try:
        time.fromisoformat(value)
    except (TypeError, ValueError) as err:
        raise vol.Invalid("invalid time") from err
    return value


def _entity(domain: str) -> vol.Any:
    return vol.Any("", vol.All(cv.string, cv.entity_domain(domain)))


_TEXT = vol.All(str, vol.Strip, vol.Length(min=1, max=60))

SHORTCUT_SCHEMA = vol.Schema(
    {
        vol.Required("id"): vol.All(str, vol.Length(min=1, max=64)),
        vol.Required("label"): _TEXT,
        vol.Required("icon"): vol.All(str, vol.Length(max=64)),
        vol.Required("require_confirm"): bool,
        vol.Required("require_biometric"): bool,
        vol.Required("requires_code"): bool,
        vol.Required("perform"): {
            vol.Required("perform_action"): cv.service,
            vol.Optional("target"): dict,
            vol.Optional("data"): dict,
        },
    }
)

SETTINGS_SCHEMA = vol.Schema(
    {
        vol.Required("stream"): {
            vol.Required("hls_buffer_ms"): _BUFFER_MS,
            vol.Required("hls_live_offset_ms"): _BUFFER_MS,
            vol.Required("webrtc_port"): {
                vol.Required("enabled"): bool,
                # Empty: the address the phone uses to reach Home Assistant.
                vol.Required("host"): vol.All(str, vol.Length(max=253)),
                vol.Required("port"): vol.All(
                    vol.Coerce(int), vol.Range(min=1, max=65535)
                ),
            },
        },
        vol.Required("diagnostics"): {vol.Required("trace_latency"): bool},
        vol.Required("history"): {
            vol.Required("enabled"): bool,
            vol.Required("limit"): vol.In(["calls", "days"]),
            vol.Required("max_calls"): vol.All(
                vol.Coerce(int), vol.Range(min=1, max=10000)
            ),
            vol.Required("max_days"): vol.All(
                vol.Coerce(int), vol.Range(min=1, max=3650)
            ),
        },
        vol.Required("monitor"): {
            vol.Required("enabled"): bool,
            vol.Required("hours"): vol.All(vol.Coerce(int), vol.Range(min=1, max=720)),
        },
        vol.Required("check"): {
            vol.Required("enabled"): bool,
            vol.Required("every"): vol.All(vol.Coerce(int), vol.Range(min=1, max=365)),
            vol.Required("unit"): vol.In(["hours", "days"]),
            vol.Required("time"): _time,
            vol.Required("all"): bool,
            vol.Required("device_ids"): [str],
            vol.Required("notify_success"): bool,
        },
        vol.Required("house"): {
            vol.Required("speakers"): [cv.entity_domain("media_player")],
            vol.Required("tts"): _entity("tts"),
            vol.Required("script"): _entity("script"),
            vol.Required("replies"): vol.All([_TEXT], vol.Length(max=6)),
        },
        vol.Required("shortcuts"): vol.All([SHORTCUT_SCHEMA], vol.Length(max=12)),
    }
)


# Pairing of new phones ------------------------------------------------------


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/pairing/create",
        vol.Required("user_id"): str,
        # Internal address: for phones that reach Home Assistant only at home
        # or through a VPN.
        vol.Optional("internal", default=False): bool,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_pairing_create(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """One-time code and QR link to pair a new phone as ``user_id``."""
    if not (data := _runtime(hass, connection, msg)):
        return
    user = await hass.auth.async_get_user(msg["user_id"])
    if user is None or not user.is_active or user.system_generated:
        connection.send_error(msg["id"], "invalid_user", "Choose an active user")
        return
    try:
        if msg["internal"]:
            url = get_url(hass, allow_external=False, allow_cloud=False)
        else:
            # The phone reaches Home Assistant from outside the home too.
            url = get_url(hass, allow_internal=False, allow_ip=False)
    except NoURLAvailableError:
        if msg["internal"]:
            connection.send_error(
                msg["id"],
                "no_internal_url",
                "Set the local address of Home Assistant (Settings, System, Network)",
            )
        else:
            connection.send_error(
                msg["id"],
                "no_external_url",
                "Set the external address of Home Assistant (Settings, System, Network) or use Home Assistant Cloud",
            )
        return
    code, expires_at = data.pairing.async_create(user.id)
    connection.send_result(
        msg["id"],
        {
            "url": url,
            "expires_at": expires_at,
            "link": f"{PAIR_LINK}?{urlencode({'url': url, 'code': code})}",
        },
    )


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/settings/get"})
@websocket_api.require_admin
@callback
def ws_settings_get(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Return the settings of the installation."""
    if data := _runtime(hass, connection, msg):
        connection.send_result(msg["id"], data.store.settings)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/settings/save",
        vol.Required("settings"): SETTINGS_SCHEMA,
    }
)
@websocket_api.require_admin
@callback
def ws_settings_save(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Replace the settings of the installation."""
    if data := _runtime(hass, connection, msg):
        data.store.async_set_settings(msg["settings"])
        connection.send_result(msg["id"], data.store.settings)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/check/get"})
@websocket_api.require_admin
@callback
def ws_check_get(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Return when the next test of the phones is due."""
    if data := _runtime(hass, connection, msg):
        due = data.monitor.next_run()
        connection.send_result(msg["id"], {"next_run": due and due.isoformat()})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/check/run",
        vol.Required("device_ids"): [str],
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_check_run(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Test phones now, silently (up to a minute)."""
    if data := _runtime(hass, connection, msg):
        devices = data.devices.resolve_targets(
            {"all": False, "device_ids": msg["device_ids"], "user_ids": []}
        )
        await data.monitor.async_check(devices=devices)
        connection.send_result(
            msg["id"], {device.id: _check_result(data, device.id) for device in devices}
        )


# Designer -----------------------------------------------------------------


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/designer/favorites/get"}
)
@websocket_api.require_admin
@callback
def ws_favorites_get(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Return the phone models starred in the designer."""
    if data := _runtime(hass, connection, msg):
        connection.send_result(msg["id"], data.store.favorites)


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/designer/favorites/save",
        vol.Required("favorites"): vol.All(
            [vol.All(str, vol.Length(max=64))], vol.Length(max=50)
        ),
    }
)
@websocket_api.require_admin
@callback
def ws_favorites_save(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Replace the phone models starred in the designer."""
    if data := _runtime(hass, connection, msg):
        data.store.async_set_favorites(msg["favorites"])
        connection.send_result(msg["id"], data.store.favorites)


# History ------------------------------------------------------------------


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/history"})
@websocket_api.require_admin
@callback
def ws_history(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Return the recent calls, newest first."""
    if data := _runtime(hass, connection, msg):
        connection.send_result(
            msg["id"],
            [
                record | {"timing": with_summary(record["timing"])}
                for record in data.calls.history()
            ],
        )


ADMIN_COMMANDS = (
    ws_info,
    ws_definitions_list,
    ws_definitions_save,
    ws_definitions_delete,
    ws_devices_list,
    ws_devices_notify_choices,
    ws_devices_update,
    ws_devices_revoke,
    ws_devices_delete,
    ws_devices_test_call,
    ws_history,
    ws_settings_get,
    ws_settings_save,
    ws_check_get,
    ws_check_run,
    ws_favorites_get,
    ws_favorites_save,
    ws_pairing_create,
)
