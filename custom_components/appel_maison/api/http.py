"""HTTP views.

Snapshots are served by an authenticated view instead of being put in the
push, which is size-limited and travels through third parties. Pairing codes
are exchanged by an unauthenticated view: the code is the authentication.
"""

from __future__ import annotations

from http import HTTPStatus

from aiohttp import web
import voluptuous as vol

from homeassistant.components.http import (
    KEY_HASS,
    KEY_HASS_REFRESH_TOKEN_ID,
    KEY_HASS_USER,
    HomeAssistantView,
)
from homeassistant.components.http.ban import log_invalid_auth, process_success_login
from homeassistant.exceptions import HomeAssistantError

from ..const import (
    AUDIO_URL,
    DOMAIN,
    IMAGE_URL,
    MESSAGE_IMAGE_URL,
    MESSAGE_VIDEO_URL,
    PAIR_URL,
    VOICE_URL,
)
from ..house import MAX_AUDIO_BYTES, is_wav
from ..messages import image_type
from ..models import Device
from ..runtime import get_runtime


def _phones(request: web.Request) -> list[Device]:
    """Phones using the token of the request (one, in practice)."""
    data = get_runtime(request.app[KEY_HASS])
    token = request.get(KEY_HASS_REFRESH_TOKEN_ID)
    return [
        device
        for device in (data.devices.devices.values() if data else [])
        if device.refresh_token_id == token and data.devices.has_access(device)
    ]


class CallImageView(HomeAssistantView):
    """Serve the snapshots of a call.

    Access is granted to admins and to the users owning a device the call was
    sent to. Anything else gets a 404, so call ids cannot be probed.
    """

    url = IMAGE_URL
    name = f"api:{DOMAIN}:image"
    requires_auth = True

    async def get(
        self, request: web.Request, call_id: str, source_id: str
    ) -> web.Response:
        """Return one snapshot."""
        hass = request.app[KEY_HASS]
        user = request[KEY_HASS_USER]
        data = get_runtime(hass)
        if data is None:
            raise web.HTTPNotFound

        call = data.calls.calls.get(call_id)
        if call is None or source_id not in call.images:
            raise web.HTTPNotFound
        if not user.is_admin:
            owners = {
                device.user_id
                for device_id in call.device_ids
                if (device := data.devices.get_active(device_id))
            }
            if user.id not in owners:
                raise web.HTTPNotFound

        content_type, content = call.images[source_id]
        return web.Response(
            body=content,
            content_type=content_type,
            headers={"Cache-Control": "private, no-store"},
        )


class MessageImageView(HomeAssistantView):
    """Serve the picture of a message to the phones it was sent to."""

    url = MESSAGE_IMAGE_URL
    name = f"api:{DOMAIN}:message_image"
    requires_auth = True

    async def get(self, request: web.Request, message_id: str) -> web.Response:
        """Return the picture."""
        data = get_runtime(request.app[KEY_HASS])
        for device in _phones(request):
            if content := await data.messages.async_image(message_id, device):
                return web.Response(
                    body=content,
                    content_type=image_type(content),
                    headers={"Cache-Control": "private, max-age=604800"},
                )
        raise web.HTTPNotFound


class MessageVideoView(HomeAssistantView):
    """Serve the video of a message to the phones it was sent to."""

    url = MESSAGE_VIDEO_URL
    name = f"api:{DOMAIN}:message_video"
    requires_auth = True

    async def get(self, request: web.Request, message_id: str) -> web.StreamResponse:
        """Return the video."""
        hass = request.app[KEY_HASS]
        data = get_runtime(hass)
        for device in _phones(request):
            file = data.messages.video(message_id, device)
            if file and await hass.async_add_executor_job(file.is_file):
                return web.FileResponse(file, headers={"Content-Type": "video/mp4"})
        raise web.HTTPNotFound


class VoiceView(HomeAssistantView):
    """Receive a recording of a phone and play it in the house."""

    url = VOICE_URL
    name = f"api:{DOMAIN}:voice"
    requires_auth = True

    async def post(self, request: web.Request) -> web.Response:
        """Play the WAV file of the body; ``message_id``: what it answers."""
        phones = _phones(request)
        if not phones:
            raise web.HTTPNotFound
        content = bytearray()
        async for chunk in request.content.iter_chunked(65536):
            content += chunk
            if len(content) > MAX_AUDIO_BYTES:
                raise web.HTTPRequestEntityTooLarge(MAX_AUDIO_BYTES, len(content))
        if not is_wav(content):
            return self.json_message("Enregistrement illisible", HTTPStatus.BAD_REQUEST)
        data = get_runtime(request.app[KEY_HASS])
        device = phones[0]
        message_id = request.query.get("message_id")
        try:
            message = message_id and data.messages.answerable(message_id, device)
            await data.house.async_voice(device, bytes(content), message or None)
        except HomeAssistantError as err:
            return self.json_message(str(err), HTTPStatus.CONFLICT)
        if not message:
            return self.json({})
        name = await data.house.async_name(device)
        return self.json(data.messages.async_replied(message, "", True, name))


class AudioView(HomeAssistantView):
    """Serve a recording to the speakers, which cannot log in.

    As for the voices of Home Assistant, the random address is the key.
    """

    url = AUDIO_URL
    name = f"api:{DOMAIN}:audio"
    requires_auth = False

    async def get(self, request: web.Request, key: str) -> web.Response:
        """Return the recording."""
        data = get_runtime(request.app[KEY_HASS])
        if not (content := data and data.house.audio(key)):
            raise web.HTTPNotFound
        return web.Response(body=content, content_type="audio/wav")


PAIR_SCHEMA = vol.Schema(
    {
        vol.Required("code"): vol.All(str, vol.Length(min=20, max=128)),
        # Same limit as the device name of register_device.
        vol.Required("name"): vol.All(str, vol.Length(min=1, max=100)),
    }
)


class PairView(HomeAssistantView):
    """Exchange a pairing code of the QR for a long-lived access token.

    Wrong codes count as failed logins: with ``ip_ban_enabled`` the address is
    banned like for a wrong password.
    """

    url = PAIR_URL
    name = f"api:{DOMAIN}:pair"
    requires_auth = False

    @log_invalid_auth
    async def post(self, request: web.Request) -> web.Response:
        """Return ``{"access_token"}`` for a valid code."""
        hass = request.app[KEY_HASS]
        data = get_runtime(hass)
        try:
            body = PAIR_SCHEMA(await request.json())
        except (ValueError, vol.Invalid):
            return self.json_message("Invalid request", HTTPStatus.BAD_REQUEST)
        token = data and await data.pairing.async_exchange(body["code"], body["name"])
        if not token:
            return self.json_message("Invalid or expired code", HTTPStatus.UNAUTHORIZED)
        process_success_login(request)
        return self.json({"access_token": token})
