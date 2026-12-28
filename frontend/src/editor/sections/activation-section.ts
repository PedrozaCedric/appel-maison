// Step 2: triggers and conditions, with the native automation editors.

import { html } from "lit";
import { form, selector } from "../../components/form";
import type { Condition, Trigger } from "../../types";
import { SectionBase } from "../section-base";

export class CbActivationSection extends SectionBase {
  protected override render() {
    const d = this.definition;
    const automationOnly = d.options.automation_only ?? false;
    return html`
      <div class="stack">
        ${form(
          this.hass,
          [{ name: "automation_only", selector: { boolean: {} } }],
          { automation_only: automationOnly },
          { automation_only: "Lancer cet appel uniquement depuis des automatisations" },
          (v) => this.patch({ options: { ...d.options, automation_only: v.automation_only ?? false } }),
          { automation_only: "Pas de déclencheur ici : une automatisation appelle appel_maison.trigger_call." },
        )}

        ${automationOnly
          ? ""
          : html`
              <h3>Déclencheurs</h3>
              <p class="hint">L'appel part dès qu'un déclencheur se produit et que toutes les conditions sont vraies.</p>
              ${selector<Trigger[]>(this.hass, { trigger: {} }, d.triggers, (triggers) =>
                this.patch({ triggers: triggers ?? [] }),
              )}

              <h3>Conditions</h3>
              <p class="hint">Facultatif. Vérifiées seulement pour les déclencheurs ci-dessus.</p>
              ${selector<Condition[]>(this.hass, { condition: {} }, d.conditions, (conditions) =>
                this.patch({ conditions: conditions ?? [] }),
              )}
            `}

        <h3>Depuis une automatisation</h3>
        <p class="hint">
          L'appel peut aussi partir d'une automatisation ou d'un script ; les conditions ci-dessus ne
          s'appliquent alors pas.
        </p>
        <pre>action: appel_maison.trigger_call
data:
  call_id: ${d.id}
  variables: {}        # facultatif, pour les modèles
  overrides: {}        # facultatif, ex. camera_entity: camera.garage</pre>
      </div>
    `;
  }
}

customElements.define("cb-activation-section", CbActivationSection);
