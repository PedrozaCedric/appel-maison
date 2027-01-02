// Pure functions of the settings view.

import type { CheckSettings, Device, Shortcut } from "../types";

/** Phones the silent test concerns. */
export const checkedDevices = (check: CheckSettings, devices: Device[]): Device[] =>
  check.all ? devices : devices.filter((device) => check.device_ids.includes(device.id));

export const newShortcut = (): Shortcut => ({
  // Not crypto.randomUUID: missing when the panel is opened over http.
  id: `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
  label: "",
  icon: "",
  require_confirm: false,
  require_biometric: false,
  requires_code: false,
  perform: { perform_action: "" },
});

/** What keeps the quick buttons from being saved, if anything. */
export const shortcutProblem = (shortcuts: Shortcut[]): string | undefined => {
  for (const shortcut of shortcuts) {
    if (!shortcut.label.trim()) return "Un bouton rapide n'a pas de nom.";
    if (!/^\w+\.\w+$/.test(shortcut.perform.perform_action)) return `Choisir l'action du bouton « ${shortcut.label} ».`;
  }
  return undefined;
};

export const addReply = (replies: string[], text: string | undefined): string[] => {
  const reply = (text ?? "").trim().slice(0, 60);
  return !reply || replies.includes(reply) || replies.length >= 6 ? replies : [...replies, reply];
};
