// Call history: saved by the integration (Settings > History), or the calls
// since the last restart. The calls are also in the Home Assistant logbook.

import { LitElement, css, html, nothing } from "lit";
import { api } from "../api";
import { iconButton } from "../components/fields";
import { timingDetails, timingStyles } from "../components/timing";
import { sharedStyles } from "../styles";
import type { CallRecord, Device, HistorySettings, HomeAssistant } from "../types";
import { formatDate } from "../utils";
import { showError } from "./events";

const STATE_LABELS: Record<string, string> = {
  ringing: "sonne",
  answered: "répondu",
  ended: "terminé, répondu",
  declined: "refusé",
  missed: "manqué",
  cancelled: "annulé",
};

const STATE_ICONS: Record<string, string> = {
  ringing: "mdi:phone-ring",
  answered: "mdi:phone-in-talk",
  ended: "mdi:phone-hangup",
  declined: "mdi:phone-remove",
  missed: "mdi:phone-missed",
  cancelled: "mdi:phone-cancel",
};

export class CbHistoryView extends LitElement {
  static override properties = {
    hass: { attribute: false },
    devices: { attribute: false },
    _calls: { state: true },
    _settings: { state: true },
  };

  declare hass: HomeAssistant;
  declare devices: Device[];
  declare _calls: CallRecord[];
  declare _settings: HistorySettings | undefined;

  constructor() {
    super();
    this._calls = [];
  }

  override connectedCallback(): void {
    super.connectedCallback();
    void this._load();
  }

  private async _load(): Promise<void> {
    try {
      const [calls, settings] = await Promise.all([api.history(this.hass), api.getSettings(this.hass)]);
      this._calls = calls;
      this._settings = settings.history;
    } catch (err) {
      showError(err);
    }
  }

  private _deviceName(id: string | null): string {
    return (id && this.devices.find((d) => d.id === id)?.name) || "—";
  }

  private _hint(settings: HistorySettings) {
    const kept = !settings.enabled
      ? "Appels depuis le dernier redémarrage de Home Assistant (historique désactivé dans Réglages)."
      : settings.limit === "days"
        ? `Appels des ${settings.max_days} derniers jours.`
        : `Les ${settings.max_calls} derniers appels.`;
    return html`${kept} Les appels figurent aussi dans le <a href="/logbook">Journal de Home Assistant</a>.`;
  }

  protected override render() {
    return html`
      <div class="stack">
        <div class="spread">
          <h2>Historique</h2>
          ${iconButton("mdi:refresh", "Actualiser", () => void this._load())}
        </div>
        ${this._settings ? html`<p class="hint">${this._hint(this._settings)}</p>` : nothing}
        ${this._calls.length === 0
          ? html`<div class="card muted">Aucun appel.</div>`
          : html`
              <div class="card list">
                ${this._calls.map(
                  (call) => html`
                    <div class="entry">
                      <div class="head">
                        <ha-icon icon=${STATE_ICONS[call.state] ?? "mdi:phone"}></ha-icon>
                        <div class="info">
                          <div>${call.definition_name}</div>
                          <div class="muted">
                            ${formatDate(call.started_at)} · ${STATE_LABELS[call.state] ?? call.state}${call.answered_by
                              ? ` par ${call.answered_by_name ?? this._deviceName(call.answered_by)}`
                              : ""}
                          </div>
                        </div>
                      </div>
                      ${call.timing ? timingDetails(call.timing, (id) => this._deviceName(id)) : nothing}
                    </div>
                  `,
                )}
              </div>
            `}
      </div>
    `;
  }

  static override styles = [
    sharedStyles,
    timingStyles,
    css`
      .list {
        padding: 0;
      }

      .entry {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 12px 16px;
        border-bottom: 1px solid var(--divider-color);
      }

      .head {
        display: flex;
        align-items: center;
        gap: 12px;
      }

      .entry:last-child {
        border-bottom: none;
      }
    `,
  ];
}

customElements.define("cb-history-view", CbHistoryView);
