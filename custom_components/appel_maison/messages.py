"""Messages: notifications that stay readable on the phones, without ringing.

A message is stored here before being sent: a phone that is off gets it when it
connects again (``get_messages``). Its picture is kept in a file of ``.storage``
and served by an authenticated view; the push only carries the text. A short
video is recorded after the message is sent, and kept out of the backups.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
from pathlib import Path
import shutil
import time
from typing import Any
import uuid

from homeassistant.core import Context, HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers.storage import Store

from .const import (
    DEFAULT_VIDEO_SECONDS,
    DOMAIN,
    EVENT_MESSAGE_ACTION,
    MESSAGE_ACTION_HOURS,
    MESSAGE_MAX_COUNT,
    MESSAGE_MAX_DAYS,
    MESSAGE_MAX_VIDEOS,
    MESSAGES_STORAGE_KEY,
    PUSH_MESSAGE,
)
from .devices import DeviceManager
from .models import Device
from .push import PushClient

_LOGGER = logging.getLogger(__name__)

SAVE_DELAY = 2
IMAGE_TIMEOUT = 6
MAX_IMAGE_BYTES = 10 * 1024 * 1024
# The push travels in a notification of the official app, limited to 4 KB.
MAX_PUSH_TEXT = 1200
SENT_TO_PHONE = 100
MAX_VIDEO_BYTES = 30 * 1024 * 1024
_MAGIC = (
    (b"\xff\xd8\xff", "image/jpeg"),
    (b"\x89PNG", "image/png"),
    (b"GIF8", "image/gif"),
    (b"RIFF", "image/webp"),
)


def image_type(content: bytes) -> str | None:
    """Content type of a picture, from its first bytes."""
    return next((kind for magic, kind in _MAGIC if content.startswith(magic)), None)


def _shorten(text: str, limit: int) -> str:
    """Cut a text to ``limit`` bytes."""
    raw = text.encode()
    if len(raw) <= limit:
        return text
    return raw[: limit - 3].decode(errors="ignore") + "…"


class MessageManager:
    """Send, keep and answer the messages."""

    def __init__(
        self, hass: HomeAssistant, devices: DeviceManager, push: PushClient
    ) -> None:
        """Initialize the manager."""
        self._hass = hass
        self._devices = devices
        self._push = push
        self._store: Store[dict[str, Any]] = Store(
            hass, 1, MESSAGES_STORAGE_KEY, private=True, atomic_writes=True
        )
        self._folder = Path(hass.config.path(".storage", f"{DOMAIN}_messages"))
        self._videos = Path(hass.config.cache_path(f"{DOMAIN}_videos"))
        self._recordings: set[asyncio.Task] = set()
        # Oldest first.
        self.messages: list[dict[str, Any]] = []

    async def async_load(self) -> None:
        """Load the messages from disk."""
        self.messages = (await self._store.async_load() or {}).get("messages", [])
        for message in self.messages:
            if message.get("video") == "recording":
                message["video"] = None
        await self._async_prune()

    async def async_flush(self) -> None:
        """Save now (integration unloaded)."""
        await self._store.async_save(self._data())

    @callback
    def async_stop(self) -> None:
        """Stop the recordings (integration unloaded)."""
        for task in self._recordings:
            task.cancel()

    async def async_remove(self) -> None:
        """Delete everything (integration removed)."""
        await self._store.async_remove()
        for folder in (self._folder, self._videos):
            await self._hass.async_add_executor_job(shutil.rmtree, folder, True)

    @callback
    def _data(self) -> dict[str, Any]:
        return {"messages": self.messages}

    # Recipients ---------------------------------------------------------------

    async def _async_recipients(self, names: list[str]) -> list[Device]:
        """Phones of the persons, users or phones named; every phone if none."""
        everyone = self._devices.resolve_targets({"all": True})
        if not names:
            if not everyone:
                raise ServiceValidationError("Appel Maison : aucun téléphone associé")
            return everyone
        users = {
            user.name.casefold(): user.id
            for user in await self._hass.auth.async_get_users()
            if user.name
        }
        chosen: dict[str, Device] = {}
        for name in names:
            if (person := self._hass.states.get(name)) and name.startswith("person."):
                user_id = person.attributes.get("user_id")
            else:
                user_id = users.get(name.casefold(), name)
            found = [
                device
                for device in everyone
                if device.id == name
                or device.name.casefold() == name.casefold()
                or device.user_id == user_id
            ]
            if not found:
                raise ServiceValidationError(
                    f"Appel Maison : aucun téléphone associé pour « {name} »"
                )
            chosen |= {device.id: device for device in found}
        return list(chosen.values())

    # Pictures -----------------------------------------------------------------

    async def _async_picture(
        self, entity_id: str | None, path: str | None
    ) -> bytes | None:
        """Picture of a camera or image entity, or of a file. Never fatal."""
        try:
            if entity_id:
                if entity_id.startswith("image."):
                    import homeassistant.components.image as source  # noqa: PLC0415
                else:
                    import homeassistant.components.camera as source  # noqa: PLC0415
                content = (
                    await source.async_get_image(
                        self._hass, entity_id, timeout=IMAGE_TIMEOUT
                    )
                ).content
            elif path:
                content = await self._hass.async_add_executor_job(self._read, path)
            else:
                return None
        except (HomeAssistantError, OSError, TimeoutError, KeyError) as err:
            _LOGGER.warning("Message sent without its picture: %s", err)
            return None
        if len(content) > MAX_IMAGE_BYTES or image_type(content) is None:
            _LOGGER.warning("Message sent without its picture: unsupported file")
            return None
        return content

    def _read(self, path: str) -> bytes:
        if path.startswith("/local/"):
            path = self._hass.config.path("www", path.removeprefix("/local/"))
        if not self._hass.config.is_allowed_path(path):
            raise HomeAssistantError(f"{path} is not in allowlist_external_dirs")
        file = Path(path)
        if file.stat().st_size > MAX_IMAGE_BYTES:
            raise HomeAssistantError(f"{path} is too big")
        return file.read_bytes()

    def _file(self, message_id: str) -> Path:
        return self._folder / message_id

    def _write(self, message_id: str, content: bytes) -> None:
        self._folder.mkdir(parents=True, exist_ok=True)
        self._file(message_id).write_bytes(content)

    async def async_image(self, message_id: str, device: Device) -> bytes | None:
        """Picture of a message, for one of its recipients."""
        message = self._find(message_id, device)
        if message is None or not message["image"]:
            return None
        with contextlib.suppress(OSError):
            return await self._hass.async_add_executor_job(
                self._file(message_id).read_bytes
            )
        return None

    # Sending ------------------------------------------------------------------

    async def async_send(
        self,
        *,
        message: str,
        title: str | None = None,
        recipients: list[str] | None = None,
        image_entity: str | None = None,
        image_path: str | None = None,
        buttons: list[dict[str, Any]] | None = None,
        importance: str = "normal",
        tag: str | None = None,
        category: str | None = None,
        reply: bool = False,
        video_entity: str | None = None,
        video_seconds: int = DEFAULT_VIDEO_SECONDS,
    ) -> dict[str, Any]:
        """Store a message and send it to its phones."""
        devices = await self._async_recipients(recipients or [])
        buttons = buttons or []
        picture = await self._async_picture(image_entity, image_path)
        entry = {
            "id": uuid.uuid4().hex,
            "at": int(time.time() * 1000),
            "title": title,
            "message": message,
            "importance": importance,
            "tag": tag,
            "image": picture is not None,
            "buttons": buttons,
            "device_ids": [device.id for device in devices],
            "done": None,
            "category": category,
            "reply": reply,
            "replies": [],
            "video": "recording" if video_entity else None,
        }
        if picture is not None:
            await self._hass.async_add_executor_job(self._write, entry["id"], picture)
        if tag:
            # The new message takes the place of the previous one.
            ids = set(entry["device_ids"])
            for old in self.messages:
                if old["tag"] == tag:
                    old["device_ids"] = [d for d in old["device_ids"] if d not in ids]
        self.messages.append(entry)
        if video_entity:
            # At once: the visitor is in front of the camera now.
            task = self._hass.async_create_background_task(
                self._async_record(entry, video_entity, video_seconds),
                f"{DOMAIN} video",
            )
            self._recordings.add(task)
            task.add_done_callback(self._recordings.discard)
        await self._async_prune()
        self._store.async_delay_save(self._data, SAVE_DELAY)

        room = MAX_PUSH_TEXT - sum(len(b.get("url", "")) for b in buttons)
        payload = self._public(entry) | {
            "title": _shorten(title, 200) if title else None,
            "message": _shorten(message, max(room, 200)),
        }
        reached = await asyncio.gather(
            *(
                self._push.async_push(
                    device, PUSH_MESSAGE, payload, importance != "low"
                )
                for device in devices
            )
        )
        return {
            "message_id": entry["id"],
            "image": entry["image"],
            "phones": {
                device.name: "sent" if ok else "waiting"
                for device, ok in zip(devices, reached, strict=True)
            },
        }

    async def _async_prune(self) -> None:
        """Forget the old messages, and the files without message."""
        limit = (time.time() - MESSAGE_MAX_DAYS * 86400) * 1000
        self.messages = [
            m for m in self.messages if m["at"] > limit and m["device_ids"]
        ][-MESSAGE_MAX_COUNT:]
        keep = {m["id"] for m in self.messages if m["image"]}
        videos = [m for m in self.messages if m.get("video")]
        for message in videos[:-MESSAGE_MAX_VIDEOS]:
            message["video"] = None
        keep_videos = {m["id"] for m in videos[-MESSAGE_MAX_VIDEOS:]}

        def clean() -> None:
            for folder, ids in (self._folder, keep), (self._videos, keep_videos):
                with contextlib.suppress(OSError):
                    for file in folder.iterdir():
                        if file.name.split(".")[0] not in ids:
                            file.unlink(missing_ok=True)

        await self._hass.async_add_executor_job(clean)

    # Videos -------------------------------------------------------------------

    def _video(self, message_id: str) -> Path:
        return self._videos / f"{message_id}.mp4"

    async def _async_record(
        self, entry: dict[str, Any], entity_id: str, seconds: int
    ) -> None:
        """Record the camera, then tell the phones. Never fatal."""
        file = self._video(entry["id"])
        partial = file.with_suffix(".part")
        try:
            await self._async_ffmpeg(entity_id, seconds, partial)
            await self._hass.async_add_executor_job(partial.replace, file)
            entry["video"] = "ready"
        except (HomeAssistantError, OSError, TimeoutError) as err:
            _LOGGER.warning("No video for the message: %s", err)
            entry["video"] = None
        self._async_updated(entry)

    async def _async_ffmpeg(self, entity_id: str, seconds: int, file: Path) -> None:
        from homeassistant.components import camera  # noqa: PLC0415

        source = await camera.async_get_stream_source(self._hass, entity_id)
        if not source:
            raise HomeAssistantError(f"{entity_id} has no video stream")
        await self._hass.async_add_executor_job(
            lambda: self._videos.mkdir(parents=True, exist_ok=True)
        )
        # The path set in the ffmpeg integration, which may not be loaded.
        manager = self._hass.data.get("ffmpeg")
        binary = getattr(manager, "binary", None) or "ffmpeg"
        transport = ["-rtsp_transport", "tcp"] if source.startswith("rtsp") else []
        # The picture is copied as it is: no work for the processor.
        process = await asyncio.create_subprocess_exec(
            *(binary, "-nostdin", "-loglevel", "error", *transport, "-i", source),
            *("-map", "0:v:0", "-map", "0:a:0?", "-c:v", "copy", "-c:a", "aac"),
            *("-t", str(seconds), "-fs", str(MAX_VIDEO_BYTES)),
            *("-movflags", "+faststart", "-f", "mp4", "-y", str(file)),
            stdin=asyncio.subprocess.DEVNULL,
            stdout=asyncio.subprocess.DEVNULL,
            stderr=asyncio.subprocess.PIPE,
        )
        try:
            async with asyncio.timeout(seconds + 20):
                _, problem = await process.communicate()
        finally:
            if process.returncode is None:
                process.kill()
                await process.wait()
        if process.returncode:
            # The address of the camera holds its password.
            text = problem.decode(errors="ignore").replace(source, entity_id)
            raise HomeAssistantError(text.strip()[-300:])

    def video(self, message_id: str, device: Device) -> Path | None:
        """Video of a message, for one of its recipients."""
        message = self._find(message_id, device)
        ready = message is not None and message.get("video") == "ready"
        return self._video(message_id) if ready else None

    @callback
    def _async_updated(self, message: dict[str, Any]) -> None:
        """Save a change and show it on the connected phones.

        The others read it when they open the list.
        """
        self._store.async_delay_save(self._data, SAVE_DELAY)
        for device_id in message["device_ids"]:
            if device := self._devices.get_active(device_id):
                self._push.async_push_connected(
                    device, PUSH_MESSAGE, self._public(message) | {"update": True}
                )

    # Phones -------------------------------------------------------------------

    def _find(self, message_id: str, device: Device) -> dict[str, Any] | None:
        return next(
            (
                m
                for m in self.messages
                if m["id"] == message_id and device.id in m["device_ids"]
            ),
            None,
        )

    @staticmethod
    def _expired(message: dict[str, Any]) -> bool:
        age = time.time() - message["at"] / 1000
        return age > MESSAGE_ACTION_HOURS * 3600

    def _public(self, message: dict[str, Any]) -> dict[str, Any]:
        """What the phones see: the actions themselves stay here."""
        return {
            key: message[key]
            for key in ("id", "at", "title", "message", "importance", "tag", "image")
        } | {
            "buttons": [
                {"label": b["label"], "url": b.get("url")} for b in message["buttons"]
            ],
            "done": message["done"],
            "category": message.get("category"),
            "reply": message.get("reply", False),
            "replies": message.get("replies", []),
            "video": message.get("video"),
        }

    def messages_for(self, device: Device) -> list[dict[str, Any]]:
        """Messages of a phone, newest first."""
        found = [self._public(m) for m in self.messages if device.id in m["device_ids"]]
        return found[: -SENT_TO_PHONE - 1 : -1]

    async def async_action(self, message_id: str, index: int, device: Device) -> dict:
        """Press a button, with the permissions of the user of the phone."""
        message = self._find(message_id, device)
        if message is None or not 0 <= index < len(message["buttons"]):
            raise HomeAssistantError("Ce message n'existe plus")
        if self._expired(message):
            raise HomeAssistantError("Trop tard : ce bouton a expiré")
        button = message["buttons"][index]
        context = Context(user_id=device.user_id)
        if action := button.get("action"):
            domain, service = action.split(".", 1)
            if not self._hass.services.has_service(domain, service):
                raise HomeAssistantError(f"L'action {action} n'existe pas")
            await self._hass.services.async_call(
                domain,
                service,
                dict(button.get("data") or {}),
                blocking=True,
                context=context,
                target=button.get("target") or None,
            )
        message["done"] = {"label": button["label"], "by": device.name}
        self._async_updated(message)
        self._hass.bus.async_fire(
            EVENT_MESSAGE_ACTION,
            {
                "message_id": message_id,
                "tag": message["tag"],
                "button": button.get("id") or button["label"],
                "device_id": device.id,
                "device_name": device.name,
                "user_id": device.user_id,
            },
            context=context,
        )
        return self._public(message)

    def answerable(self, message_id: str, device: Device) -> dict[str, Any]:
        """Return a message this phone may reply to."""
        message = self._find(message_id, device)
        if message is None or not message.get("reply"):
            raise HomeAssistantError("Ce message n'existe plus")
        return message

    @callback
    def async_replied(
        self, message: dict[str, Any], text: str, voice: bool, by: str
    ) -> dict[str, Any]:
        """Show a reply under its message, on every phone that got it."""
        reply = {"text": text, "voice": voice, "by": by, "at": int(time.time() * 1000)}
        message["replies"] = [*message["replies"], reply][-10:]
        self._async_updated(message)
        return self._public(message)
