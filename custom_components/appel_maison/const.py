"""Constants for the Appel Maison integration."""

from __future__ import annotations

from typing import Final

DOMAIN: Final = "appel_maison"

# Version of the protocol spoken between the integration and the mobile app.
# Bump it on every breaking change of the WebSocket API or of the config schema.
PROTOCOL_VERSION: Final = 1

# Persistent storage (.storage/appel_maison).
STORAGE_KEY: Final = DOMAIN
STORAGE_VERSION: Final = 1
# Call history kept by Appel Maison (.storage/appel_maison.history), optional.
HISTORY_STORAGE_KEY: Final = f"{DOMAIN}.history"

# The Android app, and the broadcast it receives from the official Home
# Assistant app (backup channel, see push.py).
ANDROID_PACKAGE: Final = "app.appelmaison"
ANDROID_PUSH_ACTION: Final = "ch.appelmaison.PUSH"
# Backup channel of a phone: found from its model, or none.
NOTIFY_AUTO: Final = "auto"
NOTIFY_NONE: Final = "none"
# Checks that the official app really wakes this one up (backup channel only).
PUSH_BACKUP_TEST: Final = "backup_test"

# Messages (see messages.py): notifications kept on the phones, no ringing.
PUSH_MESSAGE: Final = "message"
# Silent test of a phone (see monitor.py), understood from this app version.
PUSH_CHECK: Final = "check"
CHECK_MIN_APP: Final = (1, 6, 0)
MESSAGES_STORAGE_KEY: Final = f"{DOMAIN}.messages"
MESSAGE_MAX_COUNT: Final = 300
MESSAGE_MAX_DAYS: Final = 30
# An old "open the door" button must not work days later.
MESSAGE_ACTION_HOURS: Final = 24
MESSAGE_IMAGE_URL: Final = f"/api/{DOMAIN}/message_image/{{message_id}}"
SERVICE_SEND_MESSAGE: Final = "send_message"
MESSAGE_VIDEO_URL: Final = f"/api/{DOMAIN}/message_video/{{message_id}}"
# Short videos kept (several MB each), and their length (seconds).
MESSAGE_MAX_VIDEOS: Final = 20
DEFAULT_VIDEO_SECONDS: Final = 8
# Recording sent by a phone, and its copy for the speakers (see house.py).
VOICE_URL: Final = f"/api/{DOMAIN}/voice"
AUDIO_URL: Final = f"/api/{DOMAIN}/audio/{{key}}"
EVENT_REPLY: Final = f"{DOMAIN}_reply"
EVENT_CHECK: Final = f"{DOMAIN}_check"
EVENT_PHONE_UNREACHABLE: Final = f"{DOMAIN}_phone_unreachable"
EVENT_PHONE_REACHABLE: Final = f"{DOMAIN}_phone_reachable"
EVENT_MESSAGE_ACTION: Final = f"{DOMAIN}_message_action"

# Frontend panel.
PANEL_URL_PATH: Final = "appel-maison"
PANEL_ELEMENT: Final = "appel-maison-panel"
PANEL_TITLE: Final = "Appel Maison"
# Registered by the icon set module served with the panel.
PANEL_ICON: Final = "appel_maison:logo"
FRONTEND_STATIC_URL: Final = "/appel_maison_static"

# Authenticated view serving call snapshots.
IMAGE_URL: Final = f"/api/{DOMAIN}/image/{{call_id}}/{{source_id}}"
# Exchange of a pairing code (QR) for an access token, by the app.
PAIR_URL: Final = f"/api/{DOMAIN}/pair"
# Link of the pairing QR, opened by the app.
PAIR_LINK: Final = "appelmaison://pair"

# Settings of the whole installation, sent to every phone with its config.
# Empty buffer values: the player defaults. WebRTC port: the one of the go2rtc
# built into Home Assistant (TCP).
DEFAULT_WEBRTC_PORT: Final = 18555
DEFAULT_SETTINGS: Final = {
    "stream": {
        "hls_buffer_ms": None,
        "hls_live_offset_ms": None,
        "webrtc_port": {"enabled": False, "host": "", "port": DEFAULT_WEBRTC_PORT},
    },
    # Latency tracing of the calls (see timing.py): pushes ask the phones to
    # report when each step happened.
    "diagnostics": {"trace_latency": False},
    # Call history kept by Appel Maison (see history.py), limited by number of
    # calls or by age. The events are always in the Home Assistant logbook.
    "history": {"enabled": True, "limit": "calls", "max_calls": 200, "max_days": 30},
    # Alert when a phone is silent for this long (see monitor.py).
    "monitor": {"enabled": True, "hours": 12},
    # Silent test of the alarm; ``time`` only counts for an interval in days.
    "check": {
        "enabled": True,
        "every": 7,
        "unit": "days",
        "time": "10:00:00",
        "all": True,
        "device_ids": [],
        "notify_success": False,
    },
    # What the phones send to the house (see house.py).
    "house": {
        "speakers": [],
        "tts": "",
        "script": "",
        "replies": ["J'arrive", "Bien reçu", "Je t'appelle"],
    },
    # Quick buttons of the app.
    "shortcuts": [],
}

# Call lifecycle.
DEFAULT_RING_TIMEOUT: Final = 30
DEFAULT_COOLDOWN: Final = 10
# Ended calls kept in memory (calls without the stored history, diagnostics).
HISTORY_SIZE: Final = 50
# Snapshots of ended calls are dropped after this delay (seconds).
IMAGE_RETENTION: Final = 600
# Config changes are pushed to devices after this debounce delay (seconds).
CONFIG_PUSH_DELAY: Final = 2

# Events fired on the Home Assistant bus.
EVENT_CALL_STARTED: Final = f"{DOMAIN}_call_started"
EVENT_CALL_ANSWERED: Final = f"{DOMAIN}_call_answered"
EVENT_CALL_DECLINED: Final = f"{DOMAIN}_call_declined"
EVENT_CALL_MISSED: Final = f"{DOMAIN}_call_missed"
EVENT_CALL_ENDED: Final = f"{DOMAIN}_call_ended"
EVENT_ACTION_EXECUTED: Final = f"{DOMAIN}_action_executed"
# Latency of a traced call on one phone (see timing.py).
EVENT_CALL_TIMING: Final = f"{DOMAIN}_call_timing"

# Push message kinds understood by the app.
PUSH_INCOMING_CALL: Final = "incoming_call"
PUSH_CALL_CANCELLED: Final = "call_cancelled"
PUSH_CONFIG_UPDATED: Final = "config_updated"

# Services.
SERVICE_TRIGGER_CALL: Final = "trigger_call"
SERVICE_CANCEL_CALL: Final = "cancel_call"
