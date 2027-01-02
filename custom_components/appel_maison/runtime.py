"""Runtime objects of the loaded config entry."""

from __future__ import annotations

from dataclasses import dataclass

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from .call_manager import CallManager
from .const import DOMAIN
from .devices import DeviceManager
from .history import CallHistory
from .house import HouseManager
from .messages import MessageManager
from .monitor import PhoneMonitor
from .pairing import PairingCodes
from .push import PushClient
from .store import AppelMaisonStore
from .triggers import TriggerManager


@dataclass
class AppelMaisonData:
    """Everything the integration needs while it is loaded."""

    store: AppelMaisonStore
    push: PushClient
    devices: DeviceManager
    calls: CallManager
    triggers: TriggerManager
    pairing: PairingCodes
    history: CallHistory
    messages: MessageManager
    house: HouseManager
    monitor: PhoneMonitor


type AppelMaisonConfigEntry = ConfigEntry[AppelMaisonData]


def get_runtime(hass: HomeAssistant) -> AppelMaisonData | None:
    """Return the runtime data of the loaded entry, if any."""
    entries: list[AppelMaisonConfigEntry] = hass.config_entries.async_loaded_entries(
        DOMAIN
    )
    return entries[0].runtime_data if entries else None
