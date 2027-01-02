// Settings of the whole installation, sent to every phone with its config
// (the app shows them read-only).

import { LitElement, css, html, nothing } from "lit";
import { api } from "../api";
import { form, options, selector, type FormData } from "../components/form";
import { sharedStyles } from "../styles";
import type { CheckResult, CheckSettings, Device, HistorySettings, HomeAssistant, Settings } from "../types";
import { formatDate } from "../utils";
import { addReply, checkedDevices, newShortcut, shortcutProblem } from "./settings-model";
import { iconButton } from "../components/fields";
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
    devices: { attribute: false },
    _next: { state: true },
    _results: { state: true },
    _testing: { state: true },
    _reply: { state: true },
    _settings: { state: true },
    _saved: { state: true },
    _saving: { state: true },
  };

  declare hass: HomeAssistant;
  declare devices: Device[];
  /** When the next silent test is due. */
  declare _next: string | null | undefined;
  /** Results of a test started here. */
  declare _results: Record<string, CheckResult> | undefined;
  declare _testing: boolean;
  /** Sentence being added. */
  declare _reply: string | undefined;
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
      this._next = (await api.nextCheck(this.hass)).next_run;
    } catch (err) {
      showError(err);
    }
  }

  private async _save(): Promise<void> {
    this._saving = true;
    try {
      this._settings = await api.saveSettings(this.hass, this._settings!);
      this._saved = JSON.stringify(this._settings);
      this._next = (await api.nextCheck(this.hass)).next_run;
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

  private _set(part: Partial<Settings>): void {
    this._settings = { ...this._settings!, ...part };
  }

  private get _phones(): Device[] {
    return (this.devices ?? []).filter((device) => device.has_access);
  }

  private async _test(): Promise<void> {
    this._testing = true;
    this._results = undefined;
    try {
      const ids = checkedDevices(this._settings!.check, this._phones).map((device) => device.id);
      this._results = await api.runCheck(this.hass, ids);
    } catch (err) {
      showError(err);
    } finally {
      this._testing = false;
    }
  }

  private _renderMonitor(settings: Settings) {
    const { monitor } = settings;
    return html`<div class="card stack">
      <h3>Téléphone injoignable</h3>
      ${form(
        this.hass,
        [
          { name: "enabled", selector: { boolean: {} } },
          ...(monitor.enabled
            ? [{ name: "hours", required: true, selector: { number: { min: 1, max: 720, mode: "box", unit_of_measurement: "h" } } }]
            : []),
        ],
        monitor,
        { enabled: "M'avertir quand un téléphone ne répond plus", hours: "Après" },
        (v) => this._set({ monitor: { enabled: !!v.enabled, hours: v.hours >= 1 ? v.hours : monitor.hours } }),
        {
          enabled: "Notification dans Home Assistant et message sur les autres téléphones.",
          hours: "Un téléphone en économie de batterie ne se connecte qu'une fois par jour : 26 h au minimum pour lui.",
        },
      )}
    </div>`;
  }

  private _renderCheck(settings: Settings) {
    const { check } = settings;
    const phones = checkedDevices(check, this._phones);
    const unsaved = JSON.stringify(settings) !== this._saved;
    return html`<div class="card stack">
      <h3>Essai automatique de l'alarme</h3>
      <p class="hint">
        Silencieux : chaque téléphone reçoit un message invisible et répond s'il sonnerait vraiment (autorisations, volume du
        réveil, canal de secours).
      </p>
      ${form(
        this.hass,
        [
          { name: "enabled", selector: { boolean: {} } },
          ...(check.enabled
            ? [
                { name: "every", required: true, selector: { number: { min: 1, max: 365, mode: "box" } } },
                {
                  name: "unit",
                  required: true,
                  selector: { select: { mode: "dropdown", options: options([["days", "jours"], ["hours", "heures"]]) } },
                },
                ...(check.unit === "days" ? [{ name: "time", required: true, selector: { time: {} } }] : []),
              ]
            : []),
          { name: "all", selector: { boolean: {} } },
          ...(check.all
            ? []
            : [
                {
                  name: "device_ids",
                  selector: {
                    select: { multiple: true, mode: "list", options: options(this._phones.map((d) => [d.id, d.name] as const)) },
                  },
                },
              ]),
          ...(check.enabled ? [{ name: "notify_success", selector: { boolean: {} } }] : []),
        ],
        check,
        {
          enabled: "Tester régulièrement",
          every: "Tous les",
          unit: "Unité",
          time: "À",
          all: "Tester tous les téléphones",
          device_ids: "Téléphones à tester",
          notify_success: "M'écrire aussi quand tout va bien",
        },
        (v) =>
          this._set({
            check: {
              ...check,
              ...v,
              every: v.every >= 1 ? Math.round(v.every) : check.every,
              time: v.time || check.time,
              device_ids: v.device_ids ?? check.device_ids,
            } as CheckSettings,
          }),
        { enabled: "En cas de problème : notification dans Home Assistant et message sur tous les téléphones." },
      )}
      ${check.enabled && this._next && !unsaved ? html`<p class="hint">Prochain essai : ${formatDate(this._next)}</p>` : nothing}
      ${phones.length === 0 ? html`<p class="hint">⚠️ Aucun téléphone choisi.</p>` : nothing}
      <div class="row">
        <button ?disabled=${this._testing || phones.length === 0} @click=${() => void this._test()}>
          ${this._testing ? "Essai en cours… (1 min au plus)" : "Tester maintenant"}
        </button>
      </div>
      ${this._results
        ? this._phones
            .filter((d) => this._results![d.id])
            .map((d) => {
              const result = this._results![d.id]!;
              return html`<div>${result.status === "ok" ? "✅" : "⚠️"} ${d.name} : ${result.text}</div>`;
            })
        : nothing}
    </div>`;
  }

  private _renderHouse(settings: Settings) {
    const { house } = settings;
    const add = () => {
      this._set({ house: { ...house, replies: addReply(house.replies, this._reply) } });
      this._reply = undefined;
    };
    return html`<div class="card stack">
      <h3>Parler à la maison</h3>
      <p class="hint">Où arrivent les réponses, les textes et la voix envoyés depuis les téléphones.</p>
      ${form(
        this.hass,
        [
          { name: "speakers", selector: { entity: { multiple: true, filter: { domain: "media_player" } } } },
          { name: "tts", selector: { entity: { filter: { domain: "tts" } } } },
          { name: "script", selector: { entity: { filter: { domain: "script" } } } },
        ],
        house,
        { speakers: "Enceintes", tts: "Voix pour lire les textes", script: "Script d'affichage (facultatif)" },
        (v) => this._set({ house: { ...house, speakers: v.speakers ?? [], tts: v.tts ?? "", script: v.script ?? "" } }),
        { script: "Affiche le message sur les écrans. Il reçoit : titre, texte, parler, qui, duree." },
      )}
      <h4>Réponses toutes prêtes</h4>
      ${house.replies.map(
        (reply, index) => html`<div class="spread">
          <span>${reply}</span>
          ${iconButton("mdi:delete", "Supprimer", () =>
            this._set({ house: { ...house, replies: house.replies.filter((_, i) => i !== index) } }),
          )}
        </div>`,
      )}
      ${house.replies.length < 6
        ? html`<div class="row">
            <div class="grow">
              ${selector<string>(this.hass, { text: {} }, this._reply ?? "", (v) => (this._reply = v), { label: "Nouvelle phrase" })}
            </div>
            <button ?disabled=${!this._reply?.trim()} @click=${add}>Ajouter</button>
          </div>`
        : nothing}
    </div>`;
  }

  private _renderShortcuts(settings: Settings) {
    const { shortcuts } = settings;
    const put = (index: number, change: Partial<(typeof shortcuts)[number]>) =>
      this._set({ shortcuts: shortcuts.map((s, i) => (i === index ? { ...s, ...change } : s)) });
    return html`<div class="card stack">
      <h3>Boutons rapides</h3>
      <p class="hint">
        En haut de l'app, sur tous les téléphones associés. Ils agissent avec les droits de l'utilisateur du téléphone. Pour
        ouvrir ou désarmer, demande au moins l'empreinte.
      </p>
      ${shortcuts.map(
        (shortcut, index) => html`<div class="item">
          <div class="item-head">
            <b>${shortcut.label || "Nouveau bouton"}</b>
            <span>
              ${iconButton(
                "mdi:arrow-up",
                "Monter",
                () => {
                  const list = [...shortcuts];
                  [list[index - 1], list[index]] = [list[index]!, list[index - 1]!];
                  this._set({ shortcuts: list });
                },
                { disabled: index === 0 },
              )}
              ${iconButton("mdi:delete", "Supprimer", () =>
                this._set({ shortcuts: shortcuts.filter((_, i) => i !== index) }),
              )}
            </span>
          </div>
          ${form(
            this.hass,
            [
              { name: "label", required: true, selector: { text: {} } },
              { name: "icon", selector: { icon: {} } },
              { name: "require_confirm", selector: { boolean: {} } },
              { name: "require_biometric", selector: { boolean: {} } },
              { name: "requires_code", selector: { boolean: {} } },
            ],
            shortcut,
            {
              label: "Nom",
              icon: "Icône",
              require_confirm: "Demander confirmation",
              require_biometric: "Demander l'empreinte ou le code du téléphone",
              requires_code: "Demander un code",
            },
            (v) =>
              put(index, {
                label: v.label ?? "",
                icon: v.icon ?? "",
                require_confirm: !!v.require_confirm,
                require_biometric: !!v.require_biometric,
                requires_code: !!v.requires_code,
              }),
            { requires_code: "Transmis à l'action dans le champ « code » (alarme, serrure)." },
          )}
          ${selector<Record<string, unknown> | undefined>(
            this.hass,
            { ui_action: { actions: ["perform-action"] } },
            { action: "perform-action", ...shortcut.perform },
            (value) =>
              put(index, {
                perform: {
                  perform_action: typeof value?.perform_action === "string" ? value.perform_action : "",
                  ...(value?.target ? { target: value.target as Record<string, unknown> } : {}),
                  ...(value?.data ? { data: value.data as Record<string, unknown> } : {}),
                },
              }),
          )}
        </div>`,
      )}
      ${shortcuts.length < 12
        ? html`<div class="row"><button @click=${() => this._set({ shortcuts: [...shortcuts, newShortcut()] })}>Ajouter un bouton</button></div>`
        : nothing}
    </div>`;
  }

  protected override render() {
    const settings = this._settings;
    if (!settings) return nothing;
    const problem = shortcutProblem(settings.shortcuts);
    return html`
      <div class="stack">
        <h2>Réglages</h2>
        <p class="hint">Valables pour tous les téléphones.</p>

        ${this._renderCheck(settings)} ${this._renderMonitor(settings)} ${this._renderHouse(settings)}
        ${this._renderShortcuts(settings)}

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

        ${problem ? html`<p class="hint">⚠️ ${problem}</p>` : nothing}
        <div class="row end">
          <button
            class="primary"
            ?disabled=${this._saving || !!problem || JSON.stringify(settings) === this._saved}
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
      h4 {
        margin: 0;
      }

      .end {
        justify-content: flex-end;
      }
    `,
  ];
}

customElements.define("cb-settings-view", CbSettingsView);
