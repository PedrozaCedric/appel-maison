// Last step: what the call does, and its screens as the phone shows them.

import { css, html, nothing, type PropertyValues } from "lit";
import { PRIORITIES } from "../../presets";
import type { PhoneModel } from "../../designer/devices/devices.ts";
import { elementsOf, mainPage } from "../../designer/model.ts";
import "../../designer/phone-picker";
import { phoneStyles, phoneView } from "../../designer/preview";
import { ACTION_KINDS } from "../../designer/properties";
import { sharedStyles } from "../../styles";
import type { DataSource, Orientation, ScreenName } from "../../types";
import { SectionBase } from "../section-base";
import type { StepId } from "../validation";

const describeSource = (s: DataSource): string =>
  s.kind === "snapshot"
    ? `photo de ${s.entity_id || "une caméra"}`
    : s.kind === "template"
      ? `modèle ${s.template}`
      : `entités dans l'état ${s.state}`;

export class CbSummarySection extends SectionBase {
  static override properties = {
    ...SectionBase.properties,
    problems: { attribute: false },
    model: { attribute: false },
    phone: {},
    _screen: { state: true },
    _orientation: { state: true },
    _room: { state: true },
  };

  /** Problems of every step, found when the summary was opened. */
  declare problems: Partial<Record<StepId, string[]>>;
  declare model: PhoneModel;
  declare phone: string;
  declare _screen: ScreenName;
  declare _orientation: Orientation;
  declare _room: { width: number; height: number };

  private _resize = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    this._room = { width, height };
  });

  constructor() {
    super();
    this._screen = "ringing";
    this._orientation = "portrait";
    this._room = { width: 0, height: 0 };
  }

  protected override firstUpdated(changed: PropertyValues<this>): void {
    super.firstUpdated(changed);
    this._resize.observe(this.renderRoot.querySelector(".fit")!);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._resize.disconnect();
  }

  private _goTo(step: StepId): void {
    this.dispatchEvent(new CustomEvent("cb-go-to", { detail: step, bubbles: true, composed: true }));
  }

  private _recipients(): string {
    const { all, device_ids, user_ids } = this.definition.targets;
    if (all === undefined) return "non choisi";
    if (all) return "tous les téléphones associés";
    if (!device_ids.length && !user_ids.length) return "personne";
    const devices = this.devices.filter((d) => device_ids.includes(d.id)).map((d) => d.name);
    const users = this.users.filter((u) => user_ids.includes(u.id)).map((u) => `tous les téléphones de ${u.name}`);
    return [...devices, ...users].join(", ") || "personne";
  }

  private _design(): string {
    const d = this.definition;
    return (["ringing", "active"] as const)
      .map((screen) => {
        const page = mainPage(d.screens[screen]);
        const blocks = elementsOf(page.portrait).length;
        const background = page.portrait.background?.type;
        return `${screen === "ringing" ? "Sonnerie" : "Appel en cours"} : ${blocks} bloc(s)${background ? `, fond ${background}` : ""}, paysage ${page.landscape ? "personnalisé" : "automatique"}`;
      })
      .join(" · ");
  }

  protected override render() {
    const d = this.definition;
    const buttons = d.actions.map((a) => `${a.label} (${ACTION_KINDS.find(([k]) => k === a.kind)?.[1] ?? a.kind})`);
    const sections: [StepId, string, string[]][] = [
      ["general", "Appel", [`${d.name} (${d.id}) · priorité ${PRIORITIES.find(([v]) => v === d.priority)?.[1] ?? d.priority}${d.enabled ? "" : " · désactivé"}`]],
      [
        "activation",
        "Activation",
        [d.options.automation_only ? "Uniquement depuis des automatisations (appel_maison.trigger_call)" : `${d.triggers.length} déclencheur(s), ${d.conditions.length} condition(s), ou depuis des automatisations`],
      ],
      [
        "recipients",
        "Destinataires et sonnerie",
        [
          `${this._recipients()} pendant ${d.ring.timeout} s${d.ring.broadcast ? ", même après une réponse" : ""}`,
          d.ring.escalation ? `Escalade après ${d.ring.timeout} s, pendant ${d.ring.escalation.timeout} s` : "Pas d'escalade",
        ],
      ],
      ["design", "Écran", [this._design()]],
      ["design", "Boutons", buttons.length ? buttons : ["Aucun"]],
      ["design", "Données lues au début de l'appel", d.data_sources.length ? d.data_sources.map(describeSource) : ["Aucun"]],
    ];
    const problems = Object.entries(this.problems ?? {}).flatMap(([step, list]) => (list ?? []).map((p) => [step as StepId, p] as const));
    return html`
      <div class="summary">
        <div class="data stack">
          ${problems.length
            ? html`<div class="card problems" role="alert">
                <strong>À corriger avant d'enregistrer :</strong>
                <ul>
                  ${problems.map(([step, problem]) => html`<li><span>${problem}</span><button @click=${() => this._goTo(step)}>Corriger</button></li>`)}
                </ul>
              </div>`
            : nothing}
          ${sections.map(
            ([step, label, lines], i) => html`
              <div class="item">
                <div class="spread">
                  <h3>${label}</h3>
                  ${sections.findIndex(([s]) => s === step) === i ? html`<button @click=${() => this._goTo(step)}>Modifier</button>` : nothing}
                </div>
                ${lines.map((line) => html`<div class="muted">${line}</div>`)}
              </div>
            `,
          )}
        </div>
        <div class="preview">
          <div class="toolbar">
            <div class="seg" role="group" aria-label="Écran">
              ${(["ringing", "active"] as const).map(
                (s) => html`<button aria-pressed=${this._screen === s} @click=${() => (this._screen = s)}>${s === "ringing" ? "Sonnerie" : "Appel en cours"}</button>`,
              )}
            </div>
            <div class="seg" role="group" aria-label="Orientation">
              ${(["portrait", "landscape"] as const).map(
                (o) => html`<button aria-pressed=${this._orientation === o} @click=${() => (this._orientation = o)}>${o === "portrait" ? "Portrait" : "Paysage"}</button>`,
              )}
            </div>
            <cb-phone-picker .hass=${this.hass} .devices=${this.devices} .value=${this.phone}></cb-phone-picker>
          </div>
          ${this._orientation === "landscape"
            ? html`<p class="hint">${mainPage(d.screens[this._screen]).landscape ? "Disposition paysage personnalisée." : "Paysage généré depuis la disposition portrait."}</p>`
            : nothing}
          <div class="fit">
            ${this.model && this._room.width
              ? phoneView({
                  hass: this.hass,
                  definition: d,
                  model: this.model,
                  screen: this._screen,
                  orientation: this._orientation,
                  room: this._room,
                  editable: false,
                  selection: null,
                })
              : nothing}
          </div>
        </div>
      </div>
    `;
  }

  static override styles = [
    sharedStyles,
    phoneStyles,
    css`
      :host {
        display: block;
        height: 100%;
        min-height: 0;
      }
      .summary {
        display: grid;
        grid-template-columns: minmax(280px, 420px) 1fr;
        gap: 16px;
        height: 100%;
        min-height: 0;
      }
      .data {
        overflow: auto;
        min-height: 0;
      }
      .item {
        border-bottom: 1px solid var(--divider-color);
        padding-bottom: 10px;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .problems {
        border-color: var(--error-color);
      }
      .problems ul {
        margin: 8px 0 0;
        padding: 0;
        list-style: none;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .problems li {
        display: flex;
        gap: 8px;
        align-items: center;
        justify-content: space-between;
      }
      .preview {
        display: flex;
        flex-direction: column;
        gap: 10px;
        min-height: 0;
      }
      .toolbar {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        align-items: center;
        justify-content: center;
      }
      .seg {
        display: inline-flex;
      }
      .seg button {
        border-radius: 0;
      }
      .seg button:first-child {
        border-radius: 18px 0 0 18px;
      }
      .seg button:last-child {
        border-radius: 0 18px 18px 0;
      }
      .seg button + button {
        border-left-width: 0;
      }
      .seg button[aria-pressed="true"] {
        background: var(--primary-color);
        border-color: var(--primary-color);
        color: var(--text-primary-color, #fff);
      }
      .fit {
        flex: 1;
        min-height: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
      }
      .hint {
        text-align: center;
      }
    `,
  ];
}

customElements.define("cb-summary-section", CbSummarySection);
