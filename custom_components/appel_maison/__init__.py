# Derived from CallTrigger for Home Assistant (studiobts), Apache-2.0. Modified: see README.md.
"""Appel Maison: turn Home Assistant events into phone calls.

Setup flow:
- ``async_setup`` registers what must exist once per Home Assistant run:
  services, WebSocket commands, HTTP views, the panel static files and
  the icon set loaded by the frontend;
- ``async_setup_entry`` loads the stored configuration, starts the triggers
  and adds the panel to the sidebar;
- ``async_unload_entry`` stops everything started by the entry.
"""

from __future__ import annotations

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
import homeassistant.helpers.config_validation as cv
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.typing import ConfigType

from .api.http import (
    AudioView,
    CallImageView,
    MessageImageView,
    MessageVideoView,
    PairView,
    VoiceView,
)
from .api.websocket_admin import ADMIN_COMMANDS
from .api.websocket_app import APP_COMMANDS
from .call_manager import CallManager
from .const import DOMAIN
from .devices import DeviceManager
from .history import CallHistory
from .house import HouseManager
from .messages import MessageManager
from .monitor import PhoneMonitor
from .pairing import PairingCodes
from .panel import async_register_frontend, async_register_panel, async_remove_panel
from .push import PushClient
from .runtime import AppelMaisonConfigEntry, AppelMaisonData
from .services import async_setup_services
from .store import AppelMaisonStore
from .triggers import TriggerManager

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register services, APIs, static files and the icon set."""
    async_setup_services(hass)
    for command in (*ADMIN_COMMANDS, *APP_COMMANDS):
        websocket_api.async_register_command(hass, command)
    hass.http.register_view(CallImageView())
    hass.http.register_view(MessageImageView())
    hass.http.register_view(MessageVideoView())
    hass.http.register_view(VoiceView())
    hass.http.register_view(AudioView())
    hass.http.register_view(PairView())
    await async_register_frontend(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: AppelMaisonConfigEntry) -> bool:
    """Start Appel Maison."""
    store = AppelMaisonStore(hass)
    await store.async_load()
    history = CallHistory(hass, store)
    await history.async_load()

    push = PushClient(hass)
    devices = DeviceManager(hass, store, push)
    calls = CallManager(hass, store, devices, push, history)
    messages = MessageManager(hass, devices, push)
    await messages.async_load()
    house = HouseManager(hass, store)
    monitor = PhoneMonitor(hass, store, devices, push, messages)

    @callback
    def on_trigger(
        definition_id: str, source: dict, trigger: dict, fired_at: float
    ) -> None:
        entry.async_create_task(
            hass,
            calls.async_start(
                definition_id, source=source, trigger=trigger, triggered_at=fired_at
            ),
            f"{DOMAIN} call {definition_id}",
        )

    triggers = TriggerManager(hass, on_trigger)
    pairing = PairingCodes(hass, store)
    entry.runtime_data = AppelMaisonData(
        store,
        push,
        devices,
        calls,
        triggers,
        pairing,
        history,
        messages,
        house,
        monitor,
    )

    @callback
    def update_triggers(_hass: HomeAssistant | None = None) -> None:
        entry.async_create_task(
            hass,
            triggers.async_update(list(store.definitions.values())),
            f"{DOMAIN} triggers",
        )

    @callback
    def on_config_changed() -> None:
        update_triggers()
        devices.async_schedule_config_push()
        history.async_settings_changed()
        monitor.async_settings_changed()

    # Like automations, start listening once Home Assistant has started: the
    # integrations providing the triggers are then set up.
    entry.async_on_unload(async_at_started(hass, update_triggers))
    entry.async_on_unload(store.async_add_listener(on_config_changed))
    entry.async_on_unload(history.async_start())
    entry.async_on_unload(pairing.async_start())
    entry.async_on_unload(monitor.async_start())
    entry.async_on_unload(messages.async_stop)
    entry.async_on_unload(triggers.async_stop)
    entry.async_on_unload(calls.async_shutdown)
    entry.async_on_unload(devices.async_shutdown)

    await async_register_panel(hass)
    return True


async def async_unload_entry(
    hass: HomeAssistant, entry: AppelMaisonConfigEntry
) -> bool:
    """Stop Appel Maison. The ``async_on_unload`` callbacks do the rest."""
    data = entry.runtime_data
    await data.calls.async_cancel_all()
    data.push.async_shutdown()
    await data.store.async_flush()
    await data.history.async_flush()
    await data.messages.async_flush()
    async_remove_panel(hass)
    return True


async def async_remove_entry(
    hass: HomeAssistant, entry: AppelMaisonConfigEntry
) -> None:
    """Delete the access of the phones and the stored configuration."""
    store = AppelMaisonStore(hass)
    await store.async_load()
    push = PushClient(hass)
    devices = DeviceManager(hass, store, push)
    await devices.async_forget_all()
    await MessageManager(hass, devices, push).async_remove()
    await store.async_remove()
    await CallHistory(hass, store).async_remove()
