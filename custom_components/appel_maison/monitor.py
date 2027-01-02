"""Make sure the phones would ring.

- every few minutes: a phone silent for too long is called; without an answer,
  Home Assistant and the other phones are told (``monitor`` settings);
- at the chosen interval: a silent test of the chosen phones (``check``
  settings). Each channel carries its own message, and the phone answers with
  what would keep a critical call from ringing.
"""

from __future__ import annotations

import asyncio
from collections.abc import Callable
from datetime import datetime, time, timedelta
import logging
from typing import Any
import uuid

from homeassistant.components import persistent_notification
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.util import dt as dt_util

from .const import (
    CHECK_MIN_APP,
    DOMAIN,
    EVENT_CHECK,
    EVENT_PHONE_REACHABLE,
    EVENT_PHONE_UNREACHABLE,
    PUSH_CHECK,
)
from .devices import DeviceManager
from .messages import MessageManager
from .models import Device
from .push import PushClient
from .store import AppelMaisonStore

_LOGGER = logging.getLogger(__name__)

TICK = timedelta(minutes=5)
# The phones need some minutes to come back after a restart.
START_DELAY = timedelta(minutes=15)
ANSWER_TIMEOUT = 60
ATTEMPTS = 3
RETRY_DELAY = 600
# In battery saving, the app only connects once a day by itself.
ECONOMY_HOURS = 26

PROBLEMS = {
    "notifications": "les notifications de l'app sont bloquées",
    "call_channel": "les notifications « Appels » sont coupées",
    "full_screen": "l'affichage plein écran n'est pas autorisé",
    "battery": "la batterie n'est pas « sans restriction »",
    "volume": "le volume du réveil est à zéro",
    "sound": "la sonnerie critique est introuvable",
    "total_silence": "« Ne pas déranger » est réglé sur silence total",
    "direct": "la connexion directe ne répond pas",
    "backup": "le canal de secours (app officielle) ne répond pas",
}


def _version(text: str) -> tuple[int, ...]:
    return tuple(int(part) for part in text.split(".") if part.isdigit())


def next_check(
    check: dict[str, Any], last: datetime | None, armed: datetime
) -> datetime:
    """When the next test is due. ``armed``: when the tests were enabled."""
    if check["unit"] == "hours":
        return (last or armed) + timedelta(hours=check["every"])
    at = time.fromisoformat(check["time"])
    local = dt_util.as_local(last or armed)
    if last:
        day = local.date() + timedelta(days=check["every"])
    else:
        day = local.date() + timedelta(days=0 if local.time() < at else 1)
    return datetime.combine(day, at, tzinfo=dt_util.get_default_time_zone())


class PhoneMonitor:
    """Watch the phones and test them."""

    def __init__(
        self,
        hass: HomeAssistant,
        store: AppelMaisonStore,
        devices: DeviceManager,
        push: PushClient,
        messages: MessageManager,
    ) -> None:
        """Initialize the monitor."""
        self._hass = hass
        self._store = store
        self._devices = devices
        self._push = push
        self._messages = messages
        self._started = dt_util.utcnow()
        # Tests waiting for their answers: id -> channel -> problems.
        self._answers: dict[str, dict[str, list[str]]] = {}
        self._waiting: dict[str, asyncio.Event] = {}
        self._task: asyncio.Task | None = None

    @property
    def _health(self) -> dict[str, Any]:
        return self._store.health

    @callback
    def async_start(self) -> Callable[[], None]:
        """Watch the phones until the returned function is called."""
        self._arm()
        unsub = async_track_time_interval(self._hass, self._tick, TICK)

        @callback
        def stop() -> None:
            unsub()
            if self._task:
                self._task.cancel()

        return stop

    @callback
    def _arm(self) -> None:
        """Remember since when the tests are enabled."""
        enabled = self._store.settings["check"]["enabled"]
        if enabled and not self._health.get("armed_at"):
            self._store.async_set_health(armed_at=dt_util.utcnow().isoformat())
        elif not enabled and self._health.get("armed_at"):
            self._store.async_set_health(armed_at=None, last_run=None)

    @callback
    def async_settings_changed(self) -> None:
        """Apply new settings."""
        self._arm()

    def next_run(self) -> datetime | None:
        """When the next test is due; None without tests."""
        if not (armed := self._health.get("armed_at")):
            return None
        last = self._health.get("last_run")
        return next_check(
            self._store.settings["check"],
            dt_util.parse_datetime(last) if last else None,
            dt_util.parse_datetime(armed),
        )

    @callback
    def _tick(self, now: datetime) -> None:
        if self._task and not self._task.done():
            return
        if now - self._started < START_DELAY:
            return
        self._task = self._hass.async_create_background_task(
            self.async_work(now), f"{DOMAIN} monitor"
        )

    async def async_work(self, now: datetime) -> None:
        """Do what is due."""
        try:
            if self._store.settings["monitor"]["enabled"]:
                await self._async_watch(now)
            due = self.next_run()
            if due and now >= due:
                try:
                    await self.async_check(scheduled=True)
                except Exception:
                    _LOGGER.exception("Test of the phones failed")
                # Not reached when Home Assistant stops: tested again later.
                self._store.async_set_health(last_run=now.isoformat())
        except Exception:
            _LOGGER.exception("Monitoring of the phones failed")

    # Test ---------------------------------------------------------------------

    def selected(self) -> list[Device]:
        """Phones chosen for the test."""
        check = self._store.settings["check"]
        return self._devices.resolve_targets(
            {"all": check["all"], "device_ids": check["device_ids"], "user_ids": []}
        )

    @callback
    def async_answer(
        self, device: Device, check_id: str, channel: str, problems: list[str]
    ) -> None:
        """Receive the answer of a phone."""
        key = f"{device.id}:{check_id}"
        if key in self._answers:
            self._answers[key][channel] = problems
            self._waiting[key].set()

    async def _async_probe(self, device: Device) -> dict[str, Any]:
        """Test one phone through each of its channels."""
        result = {"at": dt_util.utcnow().isoformat(), "problems": []}
        if _version(device.app_version) < CHECK_MIN_APP:
            return result | {"status": "outdated"}
        check_id = uuid.uuid4().hex
        key = f"{device.id}:{check_id}"
        answers = self._answers[key] = {}
        event = self._waiting[key] = asyncio.Event()
        try:
            expected = [
                channel
                for channel in ("direct", "backup")
                if await self._push.async_push_channel(
                    device,
                    PUSH_CHECK,
                    {"check_id": check_id, "channel": channel},
                    channel,
                )
            ]
            try:
                async with asyncio.timeout(ANSWER_TIMEOUT):
                    while not set(expected) <= set(answers):
                        event.clear()
                        await event.wait()
            except TimeoutError:
                pass
        finally:
            del self._answers[key], self._waiting[key]
        if not answers:
            return result | {"status": "silent"}
        problems = list(dict.fromkeys(p for found in answers.values() for p in found))
        problems += [channel for channel in expected if channel not in answers]
        if self._push.notify_action(device) and "backup" not in expected:
            problems.append("backup")
        return result | {
            "status": "problem" if problems else "ok",
            "problems": problems,
        }

    async def async_check(
        self, scheduled: bool = False, devices: list[Device] | None = None
    ) -> dict[str, dict[str, Any]]:
        """Test the chosen phones; a scheduled test insists, then tells."""
        devices = self.selected() if devices is None else devices
        results: dict[str, dict[str, Any]] = {}
        remaining = devices
        for attempt in range(ATTEMPTS if scheduled else 1):
            if attempt:
                await asyncio.sleep(RETRY_DELAY)
            found = await asyncio.gather(*(self._async_probe(d) for d in remaining))
            results |= {d.id: r for d, r in zip(remaining, found, strict=True)}
            remaining = [d for d in remaining if results[d.id]["status"] == "silent"]
            if not remaining:
                break
        self._store.async_set_health(results=self._health.get("results", {}) | results)
        if scheduled and devices:
            await self._async_tell(devices, results)
        return results

    async def _async_tell(
        self, devices: list[Device], results: dict[str, dict[str, Any]]
    ) -> None:
        failed = [d for d in devices if results[d.id]["status"] != "ok"]
        self._hass.bus.async_fire(
            EVENT_CHECK,
            {
                "success": not failed,
                "phones": {d.name: results[d.id]["status"] for d in devices},
            },
        )
        if failed:
            text = "\n".join(f"• {d.name} : {describe(results[d.id])}" for d in failed)
            await self._async_alert(
                "check", "⚠️ Essai de l'alarme : à corriger", text, devices=None
            )
            return
        persistent_notification.async_dismiss(self._hass, f"{DOMAIN}_check")
        if self._store.settings["check"]["notify_success"]:
            names = ", ".join(d.name for d in devices)
            await self._async_message(
                "✅ Essai de l'alarme réussi",
                f"Sonneraient bien : {names}",
                "check",
                "low",
                None,
            )

    # Silent phones ------------------------------------------------------------

    def _silent_for(self, device: Device, now: datetime) -> timedelta:
        if self._push.is_connected(device):
            return timedelta()
        seen = dt_util.parse_datetime(device.last_seen or device.registered_at or "")
        return now - seen if seen else timedelta()

    async def _async_watch(self, now: datetime) -> None:
        hours = self._store.settings["monitor"]["hours"]
        known = set(self._health.get("unreachable", []))
        active = self._devices.resolve_targets({"all": True})
        lost = known & {device.id for device in active}
        for device in active:
            limit = timedelta(hours=max(hours, ECONOMY_HOURS if device.economy else 0))
            silent = self._silent_for(device, now)
            if silent < limit:
                if device.id in lost:
                    lost.discard(device.id)
                    await self._async_back(device)
                continue
            if device.id in lost:
                continue
            if (await self._async_probe(device))["status"] in ("ok", "problem"):
                # It answered: it has just been seen.
                continue
            lost.add(device.id)
            self._store.async_set_health(unreachable=sorted(lost))
            self._hass.bus.async_fire(
                EVENT_PHONE_UNREACHABLE,
                {"device_id": device.id, "device_name": device.name},
            )
            await self._async_alert(
                device.id,
                f"⚠️ {device.name} injoignable",
                f"Aucune nouvelle depuis {round(silent / timedelta(hours=1))} h : "
                "une alarme ne ferait pas sonner ce téléphone. Vérifie qu'il est "
                "allumé et connecté, puis ouvre Appel Maison.",
                devices=[d for d in active if d.id not in lost],
            )
        if lost != known:
            self._store.async_set_health(unreachable=sorted(lost))

    async def _async_back(self, device: Device) -> None:
        persistent_notification.async_dismiss(self._hass, f"{DOMAIN}_{device.id}")
        self._hass.bus.async_fire(
            EVENT_PHONE_REACHABLE,
            {"device_id": device.id, "device_name": device.name},
        )
        await self._async_message(
            f"✅ {device.name} de nouveau joignable",
            "Ce téléphone sonne à nouveau en cas d'alarme.",
            device.id,
            "low",
            None,
        )

    # Alerts -------------------------------------------------------------------

    async def _async_alert(
        self, tag: str, title: str, text: str, devices: list[Device] | None
    ) -> None:
        persistent_notification.async_create(
            self._hass, text, title, notification_id=f"{DOMAIN}_{tag}"
        )
        if devices is None or devices:
            await self._async_message(title, text, tag, "high", devices)

    async def _async_message(
        self,
        title: str,
        text: str,
        tag: str,
        importance: str,
        devices: list[Device] | None,
    ) -> None:
        try:
            await self._messages.async_send(
                message=text,
                title=title,
                recipients=[device.id for device in devices or []],
                importance=importance,
                tag=f"{DOMAIN}_{tag}",
                category="Technique",
            )
        except HomeAssistantError as err:
            _LOGGER.warning("%s: %s", title, err)


def describe(result: dict[str, Any]) -> str:
    """Result of a test, in words."""
    status = result["status"]
    if status == "ok":
        return "sonnerait bien"
    if status == "silent":
        return "n'a pas répondu"
    if status == "outdated":
        return "app à mettre à jour (1.6.0 minimum)"
    return ", ".join(PROBLEMS.get(code, code) for code in result["problems"])
