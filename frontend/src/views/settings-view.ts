// Settings of the whole installation, sent to every phone with its config
// (the app shows them read-only).

import { LitElement, css, html, nothing } from "lit";
import { api } from "../api";
import { form, options, type FormData } from "../components/form";
import { sharedStyles } from "../styles";
import type { HistorySettings, HomeAssistant, Settings } from "../types";
import { showError } from "./events";


const HISTORY_LABELS = {
  enabled: "Conserver l'historique des appels",
  limit: "Limite",
  max_calls: "Appels à conserver",
  max_days: "Jours à conserver",
};

const HISTORY_HELPERS = {
  enabled:
    "Chaque appel est enregistré et reste visible après un redémarrage. Désactiver supprime les appels enregistrés.",
};

const LIMITS = [
  ["calls", "Nombre d'appels"],
  ["days", "Âge en jours"],
] as const;

export class CbSettingsView extends LitElement {
  static override properties = {
    hass: { attribute: false },
    _settings: { state: true },
    _saved: { state: true },
    _saving: { state: true },
  };

  declare hass: HomeAssistant;
  declare _settings: Settings | undefined;
  /** Last saved settings, to tell whether there is something to save. */
  declare _saved: string | undefined;
  declare _saving: boolean;

  override connectedCallback(): void {
    super.connectedCallback();
    void this._load();
  }

  private async _load(): Promise<void> {
    try {
      this._settings = await api.getSettings(this.hass);
      this._saved = JSON.stringify(this._settings);
    } catch (err) {
      showError(err);
    }
  }

  private async _save(): Promise<void> {
    this._saving = true;
    try {
      this._settings = await api.saveSettings(this.hass, this._settings!);
      this._saved = JSON.stringify(this._settings);
    } catch (err) {
      showError(err);
    } finally {
      this._saving = false;
    }
  }

  private _onHistory(v: FormData): void {
    const history = this._settings!.history;
    const count = (value: unknown, fallback: number) => (typeof value === "number" && value >= 1 ? value : fallback);
    this._settings = {
      ...this._settings!,
      history: {
        enabled: !!v.enabled,
        limit: v.limit === "days" ? "days" : "calls",
        max_calls: count(v.max_calls, history.max_calls),
        max_days: count(v.max_days, history.max_days),
      } satisfies HistorySettings,
    };
  }

  protected override render() {
    const settings = this._settings;
    if (!settings) return nothing;
    return html`
      <div class="stack">
        <h2>Réglages</h2>
        <p class="hint">Valables pour tous les téléphones.</p>

        <div class="card stack">
          <h3>Diagnostic</h3>
          ${form(
            this.hass,
            [{ name: "trace_latency", selector: { boolean: {} } }],
            settings.diagnostics,
            { trace_latency: "Mesurer la latence des appels" },
            (v) => (this._settings = { ...settings, diagnostics: { trace_latency: !!v.trace_latency } }),
            {
              trace_latency:
                "Chaque appel enregistre la durée de chaque étape, du déclencheur à la sonnerie : visible dans l'Historique, le fichier de diagnostic et l'événement appel_maison_call_timing.",
            },
          )}
        </div>

        <div class="card stack">
          <h3>Historique</h3>
          <p class="hint">
            Les appels figurent toujours dans le journal de Home Assistant, selon la durée de conservation de l'enregistreur.
          </p>
          ${form(
            this.hass,
            [
              { name: "enabled", selector: { boolean: {} } },
              ...(settings.history.enabled
                ? [
                    {
                      name: "limit",
                      required: true,
                      selector: { select: { mode: "dropdown", options: options(LIMITS) } },
                    },
                    settings.history.limit === "days"
                      ? {
                          name: "max_days",
                          required: true,
                          selector: { number: { min: 1, max: 3650, mode: "box", unit_of_measurement: "days" } },
                        }
                      : {
                          name: "max_calls",
                          required: true,
                          selector: { number: { min: 1, max: 10000, mode: "box" } },
                        },
                  ]
                : []),
            ],
            settings.history,
            HISTORY_LABELS,
            (v) => this._onHistory(v),
            HISTORY_HELPERS,
          )}
        </div>

        <div class="row end">
          <button
            class="primary"
            ?disabled=${this._saving || JSON.stringify(settings) === this._saved}
            @click=${() => void this._save()}
          >
            Enregistrer
          </button>
        </div>
      </div>
    `;
  }

  static override styles = [
    sharedStyles,
    css`
      .end {
        justify-content: flex-end;
      }
    `,
  ];
}

customElements.define("cb-settings-view", CbSettingsView);
