// Step 3: who receives the call and how it rings.

import { html } from "lit";
import { form, type FormData } from "../../components/form";
import { recipientsWarning, withoutLostDevices } from "../recipients.ts";
import { SectionBase } from "../section-base";

const LABELS = {
  recipients: "Destinataires",
  device_ids: "Téléphones",
  user_ids: "Utilisateurs (tous leurs téléphones)",
  timeout: "Durée de la sonnerie",
  cooldown: "Délai minimal entre deux appels",
  broadcast: "Continuer à sonner sur les autres téléphones après une réponse",
  escalation: "Si personne ne répond, appeler d'autres destinataires",
  escalation_device_ids: "Téléphones de l'escalade",
  escalation_user_ids: "Utilisateurs de l'escalade",
  escalation_timeout: "Durée de sonnerie de l'escalade",
};

const HELPERS = {
  recipients: "« Tous » inclut les téléphones associés plus tard.",
  cooldown: "Les nouveaux déclenchements sont ignorés pendant ce délai après le début d'un appel.",
};

export class CbRecipientsSection extends SectionBase {
  private _onChange(v: FormData): void {
    const ring = this.definition.ring;
    this.patch({
      targets: {
        all: v.recipients === undefined ? undefined : v.recipients === "all",
        device_ids: v.device_ids ?? [],
        user_ids: v.user_ids ?? [],
      },
      ring: {
        ...ring,
        timeout: v.timeout,
        cooldown: v.cooldown,
        broadcast: v.broadcast ?? false,
        escalation: v.escalation
          ? {
              targets: { all: false, device_ids: v.escalation_device_ids ?? [], user_ids: v.escalation_user_ids ?? [] },
              timeout: v.escalation_timeout ?? ring.timeout,
            }
          : null,
      },
    });
  }

  protected override render() {
    const { targets, ring } = this.definition;
    const escalation = ring.escalation;
    const select = (choices: [string, string][]) => ({
      select: { multiple: true, mode: "list", options: choices.map(([value, label]) => ({ value, label })) },
    });
    const seconds = (min: number, max: number) => ({
      number: { min, max, step: 1, mode: "box", unit_of_measurement: "s" },
    });
    const schema = [
      {
        name: "recipients",
        required: true,
        selector: {
          select: {
            mode: "dropdown",
            options: [
              { value: "all", label: "Tous les téléphones associés" },
              { value: "list", label: "Téléphones et utilisateurs choisis" },
            ],
          },
        },
      },
      ...(targets.all !== false
        ? []
        : [
            { name: "device_ids", selector: select(this.deviceOptions) },
            { name: "user_ids", selector: select(this.userOptions) },
          ]),
      { name: "timeout", required: true, selector: seconds(5, 600) },
      { name: "cooldown", required: true, selector: seconds(0, 3600) },
      { name: "broadcast", selector: { boolean: {} } },
      { name: "escalation", selector: { boolean: {} } },
      ...(escalation
        ? [
            { name: "escalation_device_ids", selector: select(this.deviceOptions) },
            { name: "escalation_user_ids", selector: select(this.userOptions) },
            { name: "escalation_timeout", required: true, selector: seconds(5, 600) },
          ]
        : []),
    ];
    const data = {
      recipients: targets.all === undefined ? undefined : targets.all ? "all" : "list",
      device_ids: targets.device_ids,
      user_ids: targets.user_ids,
      timeout: ring.timeout,
      cooldown: ring.cooldown,
      broadcast: ring.broadcast ?? false,
      escalation: !!escalation,
      escalation_device_ids: escalation?.targets.device_ids ?? [],
      escalation_user_ids: escalation?.targets.user_ids ?? [],
      escalation_timeout: escalation?.timeout,
    };
    const warning = recipientsWarning(this.definition, this.devices);
    const cleaned = withoutLostDevices(this.definition, this.devices);
    return html`
      ${warning && this.deviceOptions.length
        ? html`<p role="alert">
            ${warning}
            ${cleaned !== this.definition
              ? html`<button @click=${() => this.patch(cleaned)}>Retirer les téléphones manquants</button>`
              : ""}
          </p>`
        : ""}
      ${this.deviceOptions.length ? "" : html`<p class="hint">Aucun téléphone associé : en associer un dans l'onglet Téléphones.</p>`}
      ${form(this.hass, schema, data, LABELS, (v) => this._onChange(v), HELPERS)}
    `;
  }
}

customElements.define("cb-recipients-section", CbRecipientsSection);
