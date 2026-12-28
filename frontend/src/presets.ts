// Call types: each one only picks a ready starting design for a new call
// (screens, buttons, priority). The type itself is not saved.

import { newBackground, newBlock } from "./designer/blocks.ts";
import { emptyLayout, newRow, singlePage } from "./designer/model.ts";
import type { Action, Background, CallDefinition, DataSource, Layout, Priority, ScreenElement, Zone } from "./types";

export type CallType =
  | "doorbell"
  | "gate"
  | "delivery"
  | "person"
  | "intrusion"
  | "sos"
  | "fire"
  | "gas"
  | "flood"
  | "fault"
  | "custom";

export interface CallTypeInfo {
  label: string;
  icon: string;
  priority: Priority;
  description: string;
}

export const CALL_TYPES: Record<CallType, CallTypeInfo> = {
  doorbell: { label: "Sonnette", icon: "mdi:doorbell-video", priority: "high", description: "Caméra en direct, ouvrir la porte." },
  gate: { label: "Portail / accès", icon: "mdi:gate", priority: "normal", description: "Caméra en direct, ouvrir le portail." },
  delivery: { label: "Livraison", icon: "mdi:package-variant", priority: "normal", description: "Photo de la caméra et un message." },
  person: { label: "Personne / véhicule détecté", icon: "mdi:account-eye", priority: "normal", description: "Caméra en direct de la détection." },
  intrusion: { label: "Alarme intrusion", icon: "mdi:shield-alert", priority: "critical", description: "Caméra en direct, prise en charge, désarmement par code." },
  sos: { label: "SOS / assistance", icon: "mdi:account-alert", priority: "critical", description: "Grande alerte, prise en charge." },
  fire: { label: "Feu / fumée", icon: "mdi:fire-alert", priority: "critical", description: "Grande alerte, prise en charge." },
  gas: { label: "Gaz / CO", icon: "mdi:molecule-co", priority: "critical", description: "Grande alerte, prise en charge." },
  flood: { label: "Fuite d'eau", icon: "mdi:water-alert", priority: "high", description: "Grande alerte, prise en charge." },
  fault: { label: "Panne critique", icon: "mdi:alert-octagon", priority: "high", description: "Alerte avec l'état d'une entité." },
  custom: { label: "Personnalisé", icon: "mdi:phone-ring", priority: "normal", description: "Un écran simple à composer soi-même." },
};

export const PRIORITIES: readonly (readonly [Priority, string])[] = [
  ["critical", "Critique"],
  ["high", "Urgente"],
  ["normal", "Normale"],
];

/** Collects the elements, data sources and actions of a starting design. */
class Design {
  sources: DataSource[] = [];
  actions: Action[] = [];

  block(type: ScreenElement["type"], fields: Partial<ScreenElement> = {}): ScreenElement {
    const block = newBlock(type);
    this.sources.push(...block.sources);
    this.actions.push(...block.actions);
    return { ...block.element, ...fields };
  }

  button(label: string, icon: string, color: string, action: Partial<Action>): ScreenElement {
    const element = this.block("button", { icon, color });
    const index = this.actions.findIndex((a) => a.id === element.action_id);
    this.actions[index] = { ...this.actions[index], label, ...action };
    return element;
  }

  background(type: Background["type"]): Background {
    const created = newBackground(type);
    this.sources.push(...created.sources);
    return created.background;
  }

  layout(zones: Partial<Record<Zone, ScreenElement[][]>>, background: Background | null = null): Layout {
    const layout = emptyLayout();
    layout.background = background;
    for (const [zone, rows] of Object.entries(zones) as [Zone, ScreenElement[][]][]) {
      layout.zones[zone] = rows.map((cells) => newRow(cells));
    }
    return layout;
  }
}

const text = (d: Design, value: string, size: "s" | "m" | "l" | "xl", color = "#ffffff", weight: 400 | 500 | 700 = 500) =>
  d.block("text", { text: value, size, color, weight });

type Starter = Pick<CallDefinition, "screens" | "data_sources" | "actions">;

const camera = (message: string, opens: string | null): Starter => {
  const d = new Design();
  const open = () =>
    opens
      ? [[d.button(opens, "mdi:door-open", "#2e7d32", { kind: "perform", require_biometric: true, close_call_after: true })]]
      : [];
  return {
    screens: {
      ringing: singlePage(d.layout({ top: [[text(d, message, "m")]], bottom: open() }, d.background("stream"))),
      active: singlePage(d.layout({ middle: [[d.block("stream")]], bottom: open() })),
    },
    data_sources: d.sources,
    actions: d.actions,
  };
};

const alarm = (message: string, withCamera: boolean, code: boolean): Starter => {
  const d = new Design();
  const takeOver = () => [[d.button("Je m'en occupe", "mdi:hand-back-right", "#1565c0", { kind: "acknowledge" })]];
  const disarm = code
    ? [[d.button("Désarmer", "mdi:shield-off", "#2e7d32", { kind: "perform", requires_code: true, close_call_after: true })]]
    : [];
  return {
    screens: {
      ringing: singlePage(d.layout(
          { top: [[text(d, message, "xl", "#ff8a80", 700)]], bottom: takeOver() },
          withCamera ? d.background("stream") : null,
        )),
      active: singlePage(d.layout({
          top: [[text(d, message, "l", "#ff8a80", 700)]],
          middle: withCamera ? [[d.block("stream")]] : [[d.block("entity")]],
          bottom: [...takeOver(), ...disarm],
        })),
    },
    data_sources: d.sources,
    actions: d.actions,
  };
};

const custom = (): Starter => {
  const d = new Design();
  return {
    screens: {
      ringing: singlePage(d.layout({ top: [[text(d, "Texte", "l")]] })),
      active: singlePage(d.layout({ top: [[text(d, "Texte", "l")]] })),
    },
    data_sources: d.sources,
    actions: d.actions,
  };
};

const STARTERS: Record<CallType, () => Starter> = {
  doorbell: () => camera("Quelqu'un est à la porte", "Ouvrir"),
  gate: () => camera("Quelqu'un est au portail", "Ouvrir le portail"),
  delivery: () => {
    const d = new Design();
    return {
      screens: {
        ringing: singlePage(d.layout({ top: [[text(d, "Une livraison est arrivée", "m")]] }, d.background("snapshot"))),
        active: singlePage(d.layout({ middle: [[d.block("snapshot")]] })),
      },
      data_sources: d.sources,
      actions: d.actions,
    };
  },
  person: () => camera("Quelqu'un a été détecté", null),
  intrusion: () => alarm("Intrusion détectée", true, true),
  sos: () => alarm("Demande d'aide", false, false),
  fire: () => alarm("Fumée détectée", false, false),
  gas: () => alarm("Gaz détecté", false, false),
  flood: () => alarm("Fuite d'eau", false, false),
  fault: () => alarm("Panne critique", false, false),
  custom,
};

/** A blank new call; the Type step fills in its starting design. */
export const blankDefinition = (id: string): CallDefinition => ({
  id,
  name: "",
  enabled: true,
  priority: "normal",
  triggers: [],
  conditions: [],
  targets: { device_ids: [], user_ids: [] },
  ring: { timeout: 30, cooldown: 10, broadcast: false, escalation: null },
  options: { automation_only: false },
  ...custom(),
});

/** The starting design of `type` applied to a new call (name and priority only if not set). */
export const applyType = (d: CallDefinition, type: CallType, previous: CallType | undefined): CallDefinition => {
  const info = CALL_TYPES[type];
  const keepName = d.name.trim() && (!previous || d.name !== CALL_TYPES[previous].label);
  return { ...d, ...STARTERS[type](), name: keepName ? d.name : info.label, priority: info.priority };
};
