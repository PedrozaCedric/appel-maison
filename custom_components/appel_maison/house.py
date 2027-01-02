"""From the phones to the house: spoken replies, voice messages, quick buttons.

Settings of the panel (``house``): the speakers, the voice (``tts`` entity) and
a script showing the message on the screens of the house. What a phone sends is
also fired as an event, so automations can use it.
"""

from __future__ import annotations

import asyncio
import logging
import secrets
import time
from typing import Any

from homeassistant.core import Context, HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.network import NoURLAvailableError, get_url

from .const import AUDIO_URL, EVENT_REPLY
from .models import Device
from .store import AppelMaisonStore

_LOGGER = logging.getLogger(__name__)

# Long enough to report a failure; a speaker may answer only once it is done.
ANSWER_TIMEOUT = 8
# The speakers fetch the recording within seconds.
AUDIO_SECONDS = 600
MAX_AUDIO_BYTES = 6 * 1024 * 1024
SHOWN_SECONDS = 120


def is_wav(content: bytes) -> bool:
    """Whether a recording is the WAV file the app makes."""
    return len(content) > 1000 and content[:4] == b"RIFF" and content[8:12] == b"WAVE"


class HouseManager:
    """Play and show in the house what the phones send."""

    def __init__(self, hass: HomeAssistant, store: AppelMaisonStore) -> None:
        """Initialize the manager."""
        self._hass = hass
        self._store = store
        # Recordings being played, in memory only: key -> (expiry, content).
        self._audio: dict[str, tuple[float, bytes]] = {}

    @property
    def _settings(self) -> dict[str, Any]:
        return self._store.settings["house"]

    def app_settings(self) -> dict[str, Any]:
        """What the phones may know: the actions themselves stay here."""
        house = self._settings
        return {
            "house": {
                "text": bool(house["script"] or (house["speakers"] and house["tts"])),
                "voice": bool(house["speakers"]),
                "replies": house["replies"],
            },
            "shortcuts": [
                {key: value for key, value in shortcut.items() if key != "perform"}
                for shortcut in self._store.settings["shortcuts"]
            ],
        }

    async def async_name(self, device: Device) -> str:
        """How the house calls the owner of a phone."""
        if device.nickname:
            return device.nickname
        user = await self._hass.auth.async_get_user(device.user_id)
        return (user.name if user else None) or device.name

    # Messages -----------------------------------------------------------------

    async def async_say(
        self, device: Device, text: str, message: dict[str, Any] | None = None
    ) -> None:
        """Speak and show a text. ``message``: the message it replies to."""
        house = self._settings
        name = await self.async_name(device)
        sentence = f"{name} dit : {text}"
        speakers = self._speakers() if house["tts"] else []
        calls = []
        if speakers:
            calls.append(
                (
                    "tts",
                    "speak",
                    {
                        "entity_id": house["tts"],
                        "media_player_entity_id": speakers,
                        "message": sentence,
                    },
                )
            )
        calls += self._show(name, text, "" if speakers else sentence)
        await self._async_send(device, calls, name, text, False, message)

    async def async_voice(
        self, device: Device, content: bytes, message: dict[str, Any] | None = None
    ) -> None:
        """Play a recording on the speakers."""
        speakers = self._speakers()
        name = await self.async_name(device)
        calls = []
        if speakers:
            try:
                base = get_url(self._hass)
            except NoURLAvailableError as err:
                raise HomeAssistantError(
                    "Home Assistant ne connaît pas son adresse locale "
                    "(Paramètres → Système → Réseau)"
                ) from err
            now = time.monotonic()
            self._audio = {k: v for k, v in self._audio.items() if v[0] > now}
            key = f"{secrets.token_urlsafe(24)}.wav"
            self._audio[key] = (now + AUDIO_SECONDS, content)
            calls.append(
                (
                    "media_player",
                    "play_media",
                    {
                        "entity_id": speakers,
                        "media_content_id": base + AUDIO_URL.format(key=key),
                        "media_content_type": "music",
                        # Music goes on afterwards, where the speaker can.
                        "announce": True,
                    },
                )
            )
        elif message is None:
            raise HomeAssistantError("Aucune enceinte disponible à la maison")
        calls += self._show(name, "🎤 Message vocal", "")
        await self._async_send(device, calls, name, "", True, message)

    def audio(self, key: str) -> bytes | None:
        """Return a recording, for the speakers."""
        expiry, content = self._audio.get(key, (0, b""))
        return content if expiry > time.monotonic() else None

    def _speakers(self) -> list[str]:
        """Return the speakers that can play now."""
        return [
            entity_id
            for entity_id in self._settings["speakers"]
            if (state := self._hass.states.get(entity_id))
            and state.state not in ("unavailable", "unknown")
        ]

    def _show(self, name: str, text: str, speech: str) -> list[tuple[str, str, dict]]:
        if not (script := self._settings["script"]):
            return []
        variables = {
            "titre": f"💬 Message de {name}",
            "texte": text,
            # Already spoken by the speakers, otherwise left to the script.
            "parler": speech,
            "qui": name,
            "duree": SHOWN_SECONDS,
        }
        return [
            ("script", "turn_on", {"entity_id": script, "variables": variables}),
        ]

    async def _async_send(  # noqa: PLR0917
        self,
        device: Device,
        calls: list[tuple[str, str, dict[str, Any]]],
        name: str,
        text: str,
        voice: bool,
        message: dict[str, Any] | None,
    ) -> None:
        if not calls and message is None:
            raise HomeAssistantError("Aucune enceinte ni écran disponible à la maison")
        context = Context(user_id=device.user_id)
        self._hass.bus.async_fire(
            EVENT_REPLY,
            {
                "text": text,
                "voice": voice,
                "name": name,
                "message_id": message["id"] if message else None,
                "tag": message["tag"] if message else None,
                "device_id": device.id,
                "device_name": device.name,
                "user_id": device.user_id,
            },
            context=context,
        )
        if not calls:
            return
        tasks = [
            self._hass.async_create_task(
                self._async_call(domain, service, data, context),
                f"appel_maison {domain}.{service}",
            )
            for domain, service, data in calls
        ]
        done, _ = await asyncio.wait(tasks, timeout=ANSWER_TIMEOUT)
        problems = [problem for task in done if (problem := task.result())]
        if len(problems) == len(tasks):
            raise HomeAssistantError(
                f"La maison n'a pas pu le diffuser : {problems[0]}"
            )

    async def _async_call(
        self, domain: str, service: str, data: dict[str, Any], context: Context
    ) -> str | None:
        """Call an action; return the problem instead of raising it."""
        try:
            await self._hass.services.async_call(
                domain, service, data, blocking=True, context=context
            )
        except Exception as err:  # noqa: BLE001 - any integration may be behind it
            _LOGGER.warning("%s.%s failed: %s", domain, service, err)
            return str(err) or type(err).__name__
        return None

    # Quick buttons ------------------------------------------------------------

    async def async_shortcut(
        self, device: Device, shortcut_id: str, code: str | None
    ) -> None:
        """Run a quick button, with the permissions of the user of the phone."""
        shortcut = next(
            (s for s in self._store.settings["shortcuts"] if s["id"] == shortcut_id),
            None,
        )
        if shortcut is None:
            raise HomeAssistantError("Ce bouton n'existe plus")
        perform = shortcut["perform"]
        domain, service = perform["perform_action"].split(".", 1)
        if not self._hass.services.has_service(domain, service):
            raise HomeAssistantError(f"L'action {domain}.{service} n'existe pas")
        data = dict(perform.get("data") or {})
        if shortcut["requires_code"]:
            data["code"] = code
        await self._hass.services.async_call(
            domain,
            service,
            data,
            blocking=True,
            context=Context(user_id=device.user_id),
            target=perform.get("target") or None,
        )
