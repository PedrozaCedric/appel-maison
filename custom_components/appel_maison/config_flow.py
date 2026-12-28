"""Config flow for Appel Maison.

The config entry only enables the integration: there is nothing to configure
here. Everything else is managed from the Appel Maison panel. Only one entry is
allowed (``single_config_entry`` in the manifest).
"""

from __future__ import annotations

from typing import Any

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult

from .const import DOMAIN, PANEL_TITLE


class AppelMaisonConfigFlow(ConfigFlow, domain=DOMAIN):
    """Handle the creation of the single Appel Maison entry."""

    VERSION = 1

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Ask for a confirmation and create the entry."""
        if user_input is not None:
            return self.async_create_entry(title=PANEL_TITLE, data={})
        return self.async_show_form(step_id="user")
