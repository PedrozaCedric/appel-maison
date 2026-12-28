// The call: name, id, priority and general options.

import { html } from "lit";
import { form, options, type FormData } from "../../components/form";
import { PRIORITIES } from "../../presets";
import { slugify } from "../../utils";
import { SectionBase } from "../section-base";

const LABELS = {
  name: "Nom",
  id: "Identifiant",
  priority: "Priorité",
  enabled: "Activé",
};

const HELPERS = {
  priority:
    "Critique : volume du réveil, même en silencieux. Urgente : sonnerie. Normale : vibreur seul. Chaque téléphone peut changer ses sonneries dans l'app.",
  id: "Utilisé par appel_maison.trigger_call ; non modifiable après l'enregistrement.",
};

export class CbGeneralSection extends SectionBase {
  private _onChange(value: FormData): void {
    const d = this.definition;
    const name = value.name ?? "";
    // While the call is new the id follows the name, unless it was edited.
    const idFollowsName = this.isNew && d.id === slugify(d.name) && value.id === d.id;
    this.patch({
      name,
      id: idFollowsName ? slugify(name) : (value.id ?? ""),
      priority: value.priority,
      enabled: value.enabled ?? false,
    });
  }

  protected override render() {
    const d = this.definition;
    const schema = [
      { name: "name", required: true, selector: { text: {} } },
      { name: "id", required: true, disabled: !this.isNew, selector: { text: {} } },
      { name: "priority", required: true, selector: { select: { mode: "dropdown", options: options(PRIORITIES) } } },
      { name: "enabled", selector: { boolean: {} } },
    ];
    const data = {
      name: d.name,
      id: d.id,
      priority: d.priority,
      enabled: d.enabled,
    };
    return html`${form(this.hass, schema, data, LABELS, (v) => this._onChange(v), HELPERS)}`;
  }
}

customElements.define("cb-general-section", CbGeneralSection);
