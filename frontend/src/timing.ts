// Steps of a call latency trace (Settings > Diagnostics > Trace call latency),
// shown in the History.

import type { TimingSummary } from "./types";

export interface TimingStep {
  key: string;
  label: string;
  ms: number;
  color: string;
}

const STEPS: readonly (readonly [keyof TimingSummary, string, string])[] = [
  ["ha_ms", "Home Assistant", "#5c6bc0"],
  ["send_ms", "Envoi", "#26a69a"],
  ["delivery_ms", "Acheminement", "#ffa726"],
  ["phone_ms", "Téléphone", "#ab47bc"],
  ["open_ms", "Écran d'appel", "#78909c"],
  ["load_ms", "Appel chargé", "#8d6e63"],
];

/** Known steps of a summary, in order (negative values from clock errors count as 0). */
export const timingSteps = (summary: TimingSummary): TimingStep[] =>
  STEPS.flatMap(([key, label, color]) => {
    const ms = summary[key];
    return typeof ms === "number" ? [{ key, label, ms: Math.max(ms, 0), color }] : [];
  });

export const formatMs = (ms: number | null): string =>
  ms === null ? "—" : ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(ms < 10000 ? 2 : 1)} s`;

/** Notes that explain a delay: what the phone reported. */
export const timingNotes = (summary: TimingSummary, phoneState: Record<string, unknown> | undefined): string[] => {
  const notes: string[] = [];
  if (summary.push_result && summary.push_result !== "ok") notes.push("téléphone injoignable");
  if (phoneState) {
    if (phoneState.idle) notes.push("téléphone en veille profonde");
    if (phoneState.power_save) notes.push("économie d'énergie active");
    if (phoneState.battery_optimized) notes.push("optimisation de batterie active");
    if (phoneState.interactive === false) notes.push("écran éteint");
    if (phoneState.full_screen_intent === false) notes.push("autorisation plein écran manquante");
    if (phoneState.waiting) notes.push("un autre appel était affiché");
    if (phoneState.standby_bucket) notes.push(`standby bucket ${phoneState.standby_bucket}`);
    if (phoneState.network) notes.push(`réseau ${phoneState.network}`);
  } else if (summary.push_result === "ok") {
    notes.push("pas encore de mesure du téléphone");
  }
  if (summary.sync_error_ms !== null) notes.push(`précision ±${formatMs(summary.sync_error_ms)}`);
  return notes;
};
