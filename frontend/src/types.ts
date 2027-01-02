// Types mirroring schema/call-definition.schema.json and the WebSocket API.

/** Minimal view of the `hass` object passed by Home Assistant to panels. */
export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown> & { friendly_name?: string };
}

export interface HomeAssistant {
  states: Record<string, HassEntity>;
  services: Record<string, Record<string, unknown>>;
  user: { id: string; name: string; is_admin: boolean };
  language: string;
  callWS<T>(msg: Record<string, unknown>): Promise<T>;
  /** Loads the frontend strings of a panel (e.g. "config"). */
  loadFragmentTranslation(fragment: string): Promise<unknown>;
  connection: {
    subscribeMessage<T>(callback: (message: T) => void, msg: Record<string, unknown>): Promise<() => void>;
  };
}

/** Settings of the whole installation, sent to the phones with their config. */
export interface Settings {
  stream: {
    /** Null: the player default. */
    hls_buffer_ms: number | null;
    hls_live_offset_ms: number | null;
    webrtc_port: { enabled: boolean; host: string; port: number };
  };
  /** Only for Home Assistant: latency tracing of the calls. */
  diagnostics: { trace_latency: boolean };
  /** Only for Home Assistant: call history kept by Appel Maison, and its limit. */
  history: HistorySettings;
  /** Alert when a phone gives no sign of life. */
  monitor: { enabled: boolean; hours: number };
  /** Silent test of the phones, at a chosen interval. */
  check: CheckSettings;
  /** Where the texts and the voice sent by the phones are played. */
  house: { speakers: string[]; tts: string; script: string; replies: string[] };
  shortcuts: Shortcut[];
}

export interface CheckSettings {
  enabled: boolean;
  every: number;
  unit: "hours" | "days";
  /** Time of the test, for an interval in days. */
  time: string;
  /** Every phone, or only `device_ids`. */
  all: boolean;
  device_ids: string[];
  notify_success: boolean;
}

/** Quick button of the app. */
export interface Shortcut {
  id: string;
  label: string;
  icon: string;
  require_confirm: boolean;
  require_biometric: boolean;
  requires_code: boolean;
  perform: { perform_action: string; target?: Record<string, unknown>; data?: Record<string, unknown> };
}

/** Last silent test of a phone. */
export interface CheckResult {
  at: string;
  status: "ok" | "problem" | "silent" | "outdated";
  text: string;
}

export interface HistorySettings {
  enabled: boolean;
  limit: "calls" | "days";
  max_calls: number;
  max_days: number;
}

/** The panel description Home Assistant passes to the panel element. */
export interface PanelInfo {
  config: { version?: string };
}

export type Priority = "critical" | "high" | "normal";

/** Home Assistant automation formats, edited with the native editors. */
export type Trigger = Record<string, unknown>;
export type Condition = Record<string, unknown>;

/**
 * Every paired device (`all`), or the listed devices and the devices of the
 * listed users. `all` is undefined until the admin chooses (new calls).
 */
export interface Targets {
  all?: boolean;
  device_ids: string[];
  user_ids: string[];
}

export interface Ring {
  timeout?: number;
  cooldown?: number;
  ringtone?: string;
  broadcast?: boolean;
  escalation?: { targets: Targets; timeout?: number } | null;
}

export type DataSource =
  | { id: string; kind: "snapshot"; entity_id: string }
  | { id: string; kind: "template"; template: string }
  | { id: string; kind: "active_entities"; entity_ids: string[]; state?: string };

export type ActionKind = "perform" | "script" | "acknowledge" | "hangup" | "tel" | "url";

/** Home Assistant action of a button (the value of the ui_action selector, without `action`). */
export interface PerformAction {
  perform_action: string;
  target?: Record<string, unknown>;
  data?: Record<string, unknown>;
}

/** What a button does; created and edited by its button element. */
export interface Action {
  id: string;
  kind: ActionKind;
  label: string;
  /** kind "perform": one Home Assistant action, as the "Perform action" of a dashboard button. */
  perform?: PerformAction;
  /** kind "script": Home Assistant script started by the button (variables: code, call). */
  script?: string;
  /** The app asks for a code: the `code` field of the action, or {{ code }} in the script. */
  requires_code?: boolean;
  /** kind "tel" / "url": phone number or link. */
  target?: string;
  /** Screens where its button is (derived from the screens on every change). */
  visible_in?: ScreenName[];
  require_confirm?: boolean;
  require_biometric?: boolean;
  close_call_after?: boolean;
  device_ids?: string[];
}

export type ElementType =
  | "stream"
  | "snapshot"
  | "image"
  | "text"
  | "tts"
  | "entity"
  | "entity_list"
  | "countdown"
  | "spacer"
  | "divider"
  | "button";

export type Align = "left" | "center" | "right";
export type TextSize = "s" | "m" | "l" | "xl";

/** A screen element. Which fields apply depends on `type` (see schema). */
export interface ScreenElement {
  /** Set by the designer: selection and drag and drop. */
  id: string;
  type: ElementType;
  /** Width share in the row (1-3). */
  span?: number;
  camera_entity?: string;
  muted?: boolean;
  fit?: "contain" | "cover";
  radius?: number;
  /** Data source of the element (snapshot, text, tts, entity_list). */
  source?: string;
  image_entity?: string;
  url?: string;
  /** Fixed text (text, tts), exclusive with `source`. */
  text?: string;
  align?: Align;
  size?: TextSize | number;
  weight?: 400 | 500 | 700;
  color?: string;
  entity_id?: string;
  show_icon?: boolean;
  entity_ids?: string[];
  seconds?: number;
  opacity?: number;
  thickness?: number;
  action_id?: string;
  icon?: string;
  text_color?: string;
}

/** An empty column, or the element it holds. */
export type Cell = ScreenElement | null;

export type VAlign = "top" | "center" | "bottom";

export interface Row {
  id: string;
  valign: VAlign;
  /** 1 to 4 columns. */
  columns: Cell[];
}

export type Zone = "top" | "middle" | "bottom";

/** Full-screen media behind a layout, shown whole over a blurred copy. */
export interface Background {
  type: "snapshot" | "stream" | "image";
  camera_entity?: string;
  muted?: boolean;
  source?: string;
  image_entity?: string;
  url?: string;
  /** Darkening, 0-80 %. */
  dim?: number;
}

export interface Layout {
  background?: Background | null;
  zones: Record<Zone, Row[]>;
}

export interface ScreenLayouts {
  portrait: Layout;
  /** Null: the app arranges the portrait layout itself. */
  landscape: Layout | null;
}

/** One page of a screen: the phone swipes between the pages of a screen. */
export interface ScreenPage extends ScreenLayouts {
  id: string;
}

/** Pages in left-to-right order; the call opens on the main one. */
export interface Screen {
  main: string;
  pages: ScreenPage[];
}

export type ScreenName = "ringing" | "active";
export type Orientation = "portrait" | "landscape";

export interface CallDefinition {
  id: string;
  name: string;
  enabled: boolean;
  priority: Priority;
  triggers: Trigger[];
  conditions: Condition[];
  targets: Targets;
  ring: Ring;
  data_sources: DataSource[];
  screens: Record<ScreenName, Screen>;
  actions: Action[];
  options: {
    /** No triggers: the call is started only by automations (trigger_call). */
    automation_only?: boolean;
  };
}

/** Manufacturer, model and screen metrics reported by a phone. */
export interface Hardware {
  manufacturer: string;
  model: string;
  screen: {
    width_dp: number;
    height_dp: number;
    density: number;
    insets: { top: number; bottom: number; left: number; right: number };
  };
}

export interface Device {
  id: string;
  user_id: string;
  name: string;
  platform: string;
  app_version: string;
  hardware: Hardware | null;
  /** The app has an open connection now (direct channel). */
  connected: boolean;
  /** Battery saving: not connected between calls, on purpose. */
  economy: boolean;
  /** Backup channel: "auto", "none" or a notify.mobile_app_* action. */
  notify_service: string;
  /** Action used by the backup channel now, without "notify."; null: none. */
  backup: string | null;
  /** How the house calls its owner; empty: the name of the user. */
  nickname: string;
  /** No sign of life for longer than the limit of the settings. */
  unreachable: boolean;
  check: CheckResult | null;
  revoked: boolean;
  /** False when revoked, or its token or user was deleted in Home Assistant: it does not ring. */
  has_access: boolean;
  registered_at: string;
  last_seen: string;
}

export interface CallRecord {
  id: string;
  definition_id: string;
  state: string;
  started_at: string;
  ended_at: string | null;
  device_ids: string[];
  answered_by: string | null;
  answered_by_name: string | null;
  /** Name of the call when it happened (it may have been renamed or deleted since). */
  definition_name: string;
  /** Latency trace, when tracing was on when the call started. */
  timing: CallTiming | null;
}

/** Duration of each step of a traced call on one phone, in ms (null: unknown). */
export interface TimingSummary {
  total_ms: number | null;
  ha_ms: number | null;
  send_ms: number | null;
  delivery_ms: number | null;
  phone_ms: number | null;
  open_ms: number | null;
  load_ms: number | null;
  sync_error_ms: number | null;
  push_result: string | null;
}

export interface CallTiming {
  trigger_at: number;
  started_at: number;
  devices: Record<
    string,
    { phone?: { device: Record<string, string | number | boolean | null> } }
  >;
  summary: Record<string, TimingSummary>;
}

export interface HaUser {
  id: string;
  name: string;
  system_generated: boolean;
  is_active: boolean;
}
