# App protocol (version 1)

Contract between the integration and the mobile app. The app talks to Home
Assistant over its standard WebSocket API, authenticated with the token it
received at pairing. All commands below are prefixed with `appel_maison/`.

## Compatibility

The app and the integration are updated independently, so any app version
may talk to any integration version. The integration keeps accepting the
commands and fields sent by every released app version and keeps answering
in a form they understand; new fields are optional. The protocol version
changes only for an incompatible change.

## Pairing

Pairing is the only way in: the app scans the QR code of the panel (Devices,
"Pair a new phone"), or opens its link on the phone itself. The admin
chooses the Home Assistant user the phone acts as (no default: the choice is
always explicit); the
QR is the link `appelmaison://pair?url=<address>&code=<code>`, with a random
code valid 10 minutes and usable once. The address is the external one, or
the local one when the admin chooses it (phones that reach Home Assistant
only at home or through a VPN). The app exchanges the code:

`POST /api/appel_maison/pair` (no authentication) `{"code", "name"}` →
`{"access_token"}`, a long-lived access token of that user named
"Appel Maison : <name> (<date>)", revocable in the user's profile. A wrong or
expired code answers 401 and counts as a failed login (IP ban, if enabled).
The admin command `appel_maison/pairing/create` `{user_id, internal?}`
returns `{url, link, expires_at}`; it fails with `no_external_url` when Home
Assistant has no external address (or Home Assistant Cloud), and with
`no_internal_url` when `internal` is set and there is no local address.

The integration keeps the ids of the tokens it created. Every app command
(`get_home`, `register_device` and the device commands) is refused with
`not_paired` on a connection made with any other token (an OAuth login, a
long-lived token created in the profile). A token serves one device: the
device is bound to it at registration and its commands only work with it. A
token no device has registered with 10 minutes after its creation is deleted
(checked every 5 minutes), and so is every pairing token when the integration
is removed. A device whose token or user no longer exists (deleted in Home
Assistant) receives no pushes.

Then, with the token:

1. The app generates a random `device_id` (16-64 chars, `[A-Za-z0-9_-]`) and
   a 32-byte AES key, both kept in secure storage.
2. The app sends `register_device`, again at every connection. Only the first registration of a
   device changes the configuration (`config_version`, triggers reloaded,
   `config_updated` to every device); registering a known device again only
   updates it.

| Command | Fields | Result |
|---|---|---|
| `get_home` | | `home_id` (Home Assistant instance id), `home_name` |
| `register_device` | `device_id`, `name`, `platform` (`android`/`ios`), `app_version`, `encryption_key` (base64), `hardware?` | `protocol_version`, `config_version` |

`hardware` (since 0.6.0) describes the phone for the designer preview of the
panel: `manufacturer`, `model` (Android `Build.MODEL`, matched against the
phone catalog of the panel) and `screen` with `width_dp`, `height_dp` (portrait,
whole screen), `density` and the system bar `insets` (`top`, `bottom`, `left`,
`right`, dp).

A device belongs to the user and the token that registered it. Revoking or
deleting a device in the panel deletes its token, which closes its
connections: the phone has to be paired again. A revoked device is refused
even after a new pairing, until an admin deletes it from the panel.

## Configuration

| Command | Fields | Result |
|---|---|---|
| `get_config` | `device_id` | `protocol_version`, `config_version`, `home_name` (the Home Assistant location name, since 0.6.0), `device` (`id`, `name`), `definitions[]`, `settings` (since 0.5.0: `stream.hls_buffer_ms`, `stream.hls_live_offset_ms`, null for the player default; `stream.webrtc_port` `{enabled, host, port}`) |

Definitions are reduced to what the app renders: triggers, conditions,
targets and the scripts of the actions are never sent. Screens (since 0.6.0) are
`screens.{ringing,active}`, each with `pages` (one or more, in left-to-right
order, the phone swipes between them) and `main`, the id of the page the call
opens on. A page has an `id`, a `portrait` layout and a `landscape` one
(`null`: the app arranges the portrait layout next to the controls). A layout
has an optional `background` (`snapshot`, `stream` or `image`, with `dim`
0-80 %) and three zones, `top`, `middle` and `bottom`, each a list of rows;
a row has `valign` and 1-4 `columns`, each `null` (empty space) or an element
with an optional `span` (1-3). Element fields and styles:
`schema/call-definition.schema.json`. A button element carries its look
(`icon`, `color`, `text_color`) and the id of its action (`action_id`). Actions expose `requires_code`
when the app must ask for a code (e.g. alarm PIN). Action kinds: `perform`,
`script`, `acknowledge`, `hangup` (run by Home Assistant through `run_action`), `tel`
and `url` (handled by the app).

## Push messages

Two channels carry the same messages (see `push.py`); the app ignores duplicates.

- **Direct**: `appel_maison/subscribe_pushes` `{device_id}` keeps a subscription on
  the open WebSocket; each event is `{kind, payload}`. Calls already ringing are
  sent again on subscription. `{kind: "channel_closed"}` (no payload) means the
  integration was unloaded: reconnect.
- `kind: "message"` carries `{id, at, title, message, importance, tag, image, buttons, done}`, with a
  shortened text. `get_messages` `{device_id}` returns the full ones, newest first;
  `message_action` `{device_id, message_id, index}` presses a button (24 h at most); the picture is at
  `/api/appel_maison/message_image/<id>`, with the token of the phone.
- `test_backup` `{device_id}` sends `kind: "backup_test"` through the backup only, and
  returns `{sent}`. `set_economy` `{device_id, economy}` records that the phone only
  connects during calls.
- **Backup**: the official Home Assistant app of the phone receives
  `command_broadcast_intent` and broadcasts `ch.appelmaison.PUSH` to
  `app.appelmaison` with the extras `device`, `kind` and `payload`.

`payload` is encrypted:

```
payload = base64( nonce[12] || AES-256-GCM(key, json, aad) )
aad     = "appel_maison:v1:<kind>"
```

| Kind | Payload |
|---|---|
| `incoming_call` | `call_id`, `definition_id`, `config_version`, `priority`, `texts?` (rendered templates, when small), `escalation?` (`true` when the call reaches the escalation targets), `trace?` (`true` with latency tracing: the phone reports its timing, see below) |
| `call_cancelled` | `call_id`, `state` (`answered` elsewhere, `missed`, `declined`, `cancelled`, `ended`), `answered_by_name` (with `answered`: who answered, shown by the phone), `broadcast?` (`true` when answered on a call that keeps ringing on the other phones) |
| `config_updated` | `config_version` |

## Calls

| Command | Fields | Result |
|---|---|---|
| `get_call` | `device_id`, `call_id` | call + `definition` |
| `subscribe_call` | `device_id`, `call_id` | events with the call on every change |
| `answer` | `device_id`, `call_id` | call (the first phone answering takes it; a call already answered elsewhere comes back unchanged, with `answered_by_name`) |
| `decline` | `device_id`, `call_id` | call |
| `hangup` | `device_id`, `call_id` | call |
| `run_action` | `device_id`, `call_id`, `action_id`, `code?` | call |
| `time` | `device_id` | `{now}`: Home Assistant clock (ms since the epoch) |
| `report_timing` | `device_id`, `call_id`, `report` | nothing |

A call contains `id`, `definition_id`, `state`, `started_at`, `ended_at`,
`device_ids`, `answered_by`, `answered_by_name` (Home Assistant user owning the
answering phone, or the phone name), `variables`, `overrides` and `data` (results of
the data sources; snapshots as `{"url": "/api/appel_maison/image/..."}`,
fetched with the user's bearer token). Snapshots are taken after the push:
a snapshot not ready yet has no key in `data`, and arrives with a
`subscribe_call` event (`null` if it failed).

Error codes: `not_paired` (the connection does not use a pairing token),
`unauthorized` (unknown, foreign or revoked device),
`call_error` (call not found, wrong state, unknown or app-side action),
`action_failed` (the script could not be started or was not permitted).
`run_action` answers once the script has started, not when it ends.

Streams use the standard Home Assistant camera APIs (WebRTC, HLS) and live
entity states use `subscribe_entities`.

## Latency tracing

When an `incoming_call` push has `trace: true`, the phone records, on its
monotonic clock (ms, `SystemClock.elapsedRealtime`), when the call reached
each step: `received` (push arrived), `notified` (ringing), `opened` (the
notification opened the app), `screen` (call screen shown), `loaded`
(`get_call` answered). It then calls `time`, noting its clock before
(`sent`) and after (`received`) the answer, and sends `report_timing` with:

```
report = {
  marks:  { received, notified?, opened?, screen?, loaded? },
  sync:   { sent, received, server_time },        // server_time = time.now
  device?: { idle, interactive, power_save, standby_bucket,
             full_screen_intent, network, waiting }
}
```

Home Assistant maps each mark to its clock as
`server_time + mark - (sent + received) / 2`, with an error of at most
`(received - sent) / 2`. Only the first report of each phone counts; calls
without tracing ignore reports. A phone that does not show the call keeps
its report and sends it the next time the app connects to that home.
