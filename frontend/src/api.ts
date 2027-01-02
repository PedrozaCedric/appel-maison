// Typed wrappers around the admin WebSocket commands of the integration.

import type {
  CallDefinition,
  CallRecord,
  CheckResult,
  Device,
  HaUser,
  HomeAssistant,
  Settings,
} from "./types";

const P = "appel_maison";

export const api = {
  info: (hass: HomeAssistant) =>
    hass.callWS<{ protocol_version: number; config_version: number }>({
      type: `${P}/info`,
    }),

  listDefinitions: (hass: HomeAssistant) =>
    hass.callWS<CallDefinition[]>({ type: `${P}/definitions/list` }),

  saveDefinition: (hass: HomeAssistant, definition: CallDefinition) =>
    hass.callWS<CallDefinition>({ type: `${P}/definitions/save`, definition }),

  deleteDefinition: (hass: HomeAssistant, definitionId: string) =>
    hass.callWS<void>({
      type: `${P}/definitions/delete`,
      definition_id: definitionId,
    }),

  listDevices: (hass: HomeAssistant) =>
    hass.callWS<Device[]>({ type: `${P}/devices/list` }),

  updateDevice: (hass: HomeAssistant, deviceId: string, name: string, notifyService: string, nickname: string) =>
    hass.callWS<void>({
      type: `${P}/devices/update`,
      device_id: deviceId,
      name,
      notify_service: notifyService,
      nickname,
    }),

  /** Phones of the official Home Assistant app, for the backup channel. */
  notifyChoices: (hass: HomeAssistant) => hass.callWS<string[]>({ type: `${P}/devices/notify_choices` }),

  revokeDevice: (hass: HomeAssistant, deviceId: string) =>
    hass.callWS<void>({ type: `${P}/devices/revoke`, device_id: deviceId }),

  deleteDevice: (hass: HomeAssistant, deviceId: string) =>
    hass.callWS<void>({ type: `${P}/devices/delete`, device_id: deviceId }),

  testCall: (hass: HomeAssistant, deviceId: string, definitionId: string) =>
    hass.callWS<CallRecord | null>({
      type: `${P}/devices/test_call`,
      device_id: deviceId,
      definition_id: definitionId,
    }),

  getSettings: (hass: HomeAssistant) => hass.callWS<Settings>({ type: `${P}/settings/get` }),

  saveSettings: (hass: HomeAssistant, settings: Settings) =>
    hass.callWS<Settings>({ type: `${P}/settings/save`, settings }),

  /** When the next silent test is due (null: disabled). */
  nextCheck: (hass: HomeAssistant) => hass.callWS<{ next_run: string | null }>({ type: `${P}/check/get` }),

  /** Tests phones now: up to a minute. */
  runCheck: (hass: HomeAssistant, deviceIds: string[]) =>
    hass.callWS<Record<string, CheckResult>>({ type: `${P}/check/run`, device_ids: deviceIds }),

  history: (hass: HomeAssistant) =>
    hass.callWS<CallRecord[]>({ type: `${P}/history` }),

  /** One-time QR link to pair a new phone as `userId`. */
  createPairing: (hass: HomeAssistant, userId: string, internal: boolean) =>
    hass.callWS<{ url: string; expires_at: number; link: string }>({
      type: `${P}/pairing/create`,
      user_id: userId,
      internal,
    }),

  /** Home Assistant users (built-in admin command). */
  listUsers: async (hass: HomeAssistant) =>
    (await hass.callWS<HaUser[]>({ type: "config/auth/list" })).filter(
      (user) => !user.system_generated && user.is_active,
    ),
};
