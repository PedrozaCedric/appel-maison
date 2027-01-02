"""Delivery of the messages to the phones, without any external relay.

Two independent channels, used together:

- **direct**: the app keeps a WebSocket connection to Home Assistant open and
  subscribes with ``appel_maison/subscribe_pushes``. Nothing leaves Home
  Assistant and the phone rings in a fraction of a second;
- **backup**: the official Home Assistant app of the same phone, through its
  ``notify.mobile_app_*`` action. It receives a high priority notification
  (which wakes a sleeping phone up) and hands the encrypted message over to
  this app with ``command_broadcast_intent``.

Every message is encrypted with the key of the phone, so the servers the backup
travels through only see an opaque blob. The app ignores duplicates.
"""

from __future__ import annotations

import asyncio
from collections.abc import Callable
import logging
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.util import dt as dt_util, slugify

from .const import (
    ANDROID_PACKAGE,
    ANDROID_PUSH_ACTION,
    NOTIFY_AUTO,
    NOTIFY_NONE,
    PUSH_BACKUP_TEST,
    PUSH_CONFIG_UPDATED,
    PUSH_MESSAGE,
)
from .models import Device
from .security.crypto import encrypt_payload
from .timing import now_ms

_LOGGER = logging.getLogger(__name__)

NOTIFY_TIMEOUT = 10
# A call is useless later; a message waits for a phone that is off.
MESSAGE_TTL = 3 * 86400
# Sent as is, without payload, on the direct channel.
CHANNEL_CLOSED = "channel_closed"

type Channel = Callable[[dict[str, Any]], None]


class PushClient:
    """Send encrypted messages to paired phones."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Initialize the client."""
        self._hass = hass
        self._channels: dict[str, list[Channel]] = {}
        # Outcome of the last message of each phone, in memory (diagnostics).
        self.last_push: dict[str, dict[str, Any]] = {}

    # Channels ---------------------------------------------------------------

    @callback
    def async_connect(self, device_id: str, channel: Channel) -> Callable[[], None]:
        """Add the open connection of a phone; return how to remove it."""
        channels = self._channels.setdefault(device_id, [])
        channels.append(channel)

        @callback
        def disconnect() -> None:
            if channel in channels:
                channels.remove(channel)

        return disconnect

    @callback
    def async_shutdown(self) -> None:
        """Tell the connected phones to reconnect (integration unloaded).

        Their WebSocket connection to Home Assistant stays open: without this
        they would wait for calls on a subscription that is gone.
        """
        for channels in self._channels.values():
            for channel in list(channels):
                channel({"kind": CHANNEL_CLOSED})
        self._channels.clear()

    def is_connected(self, device: Device) -> bool:
        """Whether the phone has an open connection now."""
        return bool(self._channels.get(device.id))

    def notify_action(self, device: Device) -> str | None:
        """Name of the ``notify`` action of the backup channel, if any."""
        if device.notify_service == NOTIFY_NONE:
            return None
        if device.notify_service != NOTIFY_AUTO:
            name = device.notify_service.removeprefix("notify.")
            return name if self._hass.services.has_service("notify", name) else None
        # Automatic: the only phone of that model in the official app.
        model = (device.hardware or {}).get("model")
        if not model:
            return None
        matches = [
            name
            for entry in self._hass.config_entries.async_entries("mobile_app")
            if entry.data.get("model") == model
            and self._hass.services.has_service(
                "notify",
                name := f"mobile_app_{slugify(entry.data.get('device_name', ''))}",
            )
        ]
        return matches[0] if len(matches) == 1 else None

    def notify_choices(self) -> list[str]:
        """Every phone or tablet of the official app."""
        return sorted(
            f"notify.{name}"
            for name in self._hass.services.async_services_for_domain("notify")
            if name.startswith("mobile_app_")
        )

    def can_push(self, device: Device) -> bool:
        """Whether a message can reach the phone now."""
        return self.is_connected(device) or self.notify_action(device) is not None

    # Messages ---------------------------------------------------------------

    async def async_push(
        self,
        device: Device,
        kind: str,
        payload: dict[str, Any],
        high_priority: bool,
        trace: dict[str, Any] | None = None,
    ) -> bool:
        """Send one message. Return True if at least one channel took it."""
        if trace is not None:
            trace["push_sent_at"] = now_ms()
        blob = encrypt_payload(device.encryption_key, kind, payload)
        used = []
        if self._send_direct(device, kind, blob):
            used.append("direct")
        if trace is not None:
            # The direct message is on its way: the backup, slower, must not
            # count as time spent in Home Assistant.
            trace["push_done_at"] = now_ms()
        # A configuration change can wait for the next connection, and a
        # connected phone reads the messages it missed when it connects again.
        backup = kind != PUSH_CONFIG_UPDATED and not (kind == PUSH_MESSAGE and used)
        if backup and await self._send_backup(device, kind, blob, high_priority):
            used.append("backup")
        result = "ok" if used else "unreachable"
        if trace is not None:
            if "direct" not in used:
                trace["push_done_at"] = now_ms()
            trace["push_result"] = result
        self.last_push[device.id] = {
            "kind": kind,
            "at": dt_util.utcnow().isoformat(),
            "result": result,
            "channels": used,
        }
        return bool(used)

    @callback
    def async_push_connected(
        self, device: Device, kind: str, payload: dict[str, Any]
    ) -> None:
        """Send a message only if the phone is connected now."""
        if self.is_connected(device):
            blob = encrypt_payload(device.encryption_key, kind, payload)
            self._send_direct(device, kind, blob)

    async def async_push_channel(
        self, device: Device, kind: str, payload: dict[str, Any], channel: str
    ) -> bool:
        """Send a message through one channel (``direct`` or ``backup``)."""
        blob = encrypt_payload(device.encryption_key, kind, payload)
        if channel == "direct":
            return self._send_direct(device, kind, blob)
        return await self._send_backup(device, kind, blob)

    async def async_test_backup(self, device: Device) -> bool:
        """Send a message through the backup channel only."""
        blob = encrypt_payload(device.encryption_key, PUSH_BACKUP_TEST, {})
        return await self._send_backup(device, PUSH_BACKUP_TEST, blob)

    @callback
    def _send_direct(self, device: Device, kind: str, blob: str) -> bool:
        channels = list(self._channels.get(device.id, []))
        for channel in channels:
            channel({"kind": kind, "payload": blob})
        return bool(channels)

    async def _send_backup(
        self, device: Device, kind: str, blob: str, high_priority: bool = True
    ) -> bool:
        if (action := self.notify_action(device)) is None:
            return False
        try:
            async with asyncio.timeout(NOTIFY_TIMEOUT):
                await self._hass.services.async_call(
                    "notify",
                    action,
                    {
                        "message": "command_broadcast_intent",
                        "data": {
                            "intent_package_name": ANDROID_PACKAGE,
                            "intent_action": ANDROID_PUSH_ACTION,
                            "intent_extras": (
                                f"device:{device.id}:String,"
                                f"kind:{kind}:String,"
                                f"payload:{blob}:String"
                            ),
                            "ttl": MESSAGE_TTL if kind == PUSH_MESSAGE else 0,
                            "priority": "high" if high_priority else "normal",
                        },
                    },
                    blocking=True,
                )
        except (HomeAssistantError, TimeoutError) as err:
            _LOGGER.warning("Backup channel notify.%s failed: %s", action, err)
            return False
        return True

    async def async_push_many(
        self,
        devices: list[Device],
        kind: str,
        payload: dict[str, Any],
        high_priority: bool,
        traces: dict[str, dict[str, Any]] | None = None,
    ) -> None:
        """Send the same message to several phones, in parallel.

        With ``traces`` (latency tracing), each phone gets its trace there.
        """
        await asyncio.gather(
            *(
                self.async_push(
                    device,
                    kind,
                    payload,
                    high_priority,
                    None if traces is None else traces.setdefault(device.id, {}),
                )
                for device in devices
            )
        )
