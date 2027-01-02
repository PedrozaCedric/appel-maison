// Paired phones: rename, revoke, delete.

import { LitElement, css, html, nothing } from "lit";
import { api } from "../api";
import { iconButton } from "../components/fields";
import { form } from "../components/form";
import { sharedStyles } from "../styles";
import type { CallDefinition, Device, HaUser, HomeAssistant } from "../types";
import { formatDate } from "../utils";
import { changed, showError } from "./events";
import "./pairing-card";

export class CbDevicesView extends LitElement {
  static override properties = {
    hass: { attribute: false },
    devices: { attribute: false },
    users: { attribute: false },
    definitions: { attribute: false },
    _renaming: { state: true },
    _name: { state: true },
    _notify: { state: true },
    _nickname: { state: true },
    _choices: { state: true },
  };

  declare hass: HomeAssistant;
  declare devices: Device[];
  declare users: HaUser[];
  declare definitions: CallDefinition[];
  /** Device whose rename form is open. */
  declare _renaming: string | undefined;
  declare _name: string | undefined;
  /** Backup channel in the open form, and the ones to choose from. */
  declare _notify: string | undefined;
  declare _choices: string[] | undefined;
  declare _nickname: string | undefined;

  private _poll?: ReturnType<typeof setInterval>;

  /** The list follows the pairings and the connections while it is shown. */
  override connectedCallback(): void {
    super.connectedCallback();
    this._poll = setInterval(() => {
      if (!this._renaming) changed(this);
    }, 5000);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearInterval(this._poll);
  }

  private async _run(action: () => Promise<void>): Promise<void> {
    try {
      await action();
      changed(this);
    } catch (err) {
      showError(err);
    }
  }

  private _saveName(device: Device): void {
    const name = this._name?.trim();
    this._renaming = undefined;
    if (name) {
      void this._run(() => api.updateDevice(this.hass, device.id, name, this._notify ?? "auto", this._nickname?.trim() ?? ""));
    }
  }

  private _renderRename(device: Device) {
    return html`
      <div class="rename">
        ${form(
          this.hass,
          [
            { name: "name", required: true, selector: { text: {} } },
            { name: "nickname", selector: { text: {} } },
            {
              name: "notify",
              required: true,
              selector: {
                select: {
                  mode: "dropdown",
                  options: [
                    { value: "auto", label: "Automatique (selon le modèle)" },
                    { value: "none", label: "Aucun" },
                    ...[...new Set([...(this._choices ?? []), ...(device.notify_service.startsWith("notify.") ? [device.notify_service] : [])])].map(
                      (value) => ({ value, label: value }),
                    ),
                  ],
                },
              },
            },
          ],
          { name: this._name, notify: this._notify, nickname: this._nickname },
          { name: "Nom du téléphone", nickname: "Nom dit à la maison (ex. Papa)", notify: "Canal de secours (app officielle Home Assistant)" },
          (v) => {
            this._name = v.name;
            this._notify = v.notify;
            this._nickname = v.nickname ?? "";
          },
          { nickname: "« Papa dit : J'arrive ». Vide : le nom de l'utilisateur.", notify: "Réveille ce téléphone quand la connexion directe est coupée. Choisir ce même téléphone." },
        )}
        <div class="row">
          <button @click=${() => (this._renaming = undefined)}>Annuler</button>
          <button class="primary" ?disabled=${!this._name?.trim()} @click=${() => this._saveName(device)}>Enregistrer</button>
        </div>
      </div>
    `;
  }

  private _revoke(device: Device): void {
    if (confirm(`Révoquer « ${device.name} » ? Il ne recevra plus d'appels.`)) {
      void this._run(() => api.revokeDevice(this.hass, device.id));
    }
  }

  private _delete(device: Device): void {
    if (confirm(`Supprimer « ${device.name} » ? Il faudra l'associer à nouveau.`)) {
      void this._run(() => api.deleteDevice(this.hass, device.id));
    }
  }

  private _userName(userId: string): string {
    return this.users.find((u) => u.id === userId)?.name ?? userId;
  }

  protected override render() {
    return html`
      <div class="stack">
        <h2>Téléphones</h2>
        <p class="hint">
          Installer l'app Appel Maison sur le téléphone, puis l'associer avec le QR code ci-dessous.
        </p>
        <cb-pairing-card .hass=${this.hass} .users=${this.users}></cb-pairing-card>
        ${this.devices.length === 0
          ? html`<div class="card muted">Aucun téléphone associé.</div>`
          : this.devices.map(
              (device) => html`
                <div class="card device ${device.revoked ? "revoked" : ""}">
                  <ha-icon icon=${device.platform === "ios" ? "mdi:apple-ios" : "mdi:android"}></ha-icon>
                  <div class="info">
                    <div class="name">
                      ${device.name}
                      ${device.revoked ? html`<span class="badge warn">révoqué</span>` : nothing}
                      ${!device.revoked && !device.has_access
                        ? html`<span
                            class="badge warn"
                            title="Son jeton ou son utilisateur a été supprimé dans Home Assistant : ce téléphone ne sonne pas. Le supprimer puis l'associer à nouveau."
                            >accès supprimé</span
                          >`
                        : nothing}
                      ${device.has_access
                        ? html`<span class="badge ${device.connected || (device.economy && device.backup) ? "on" : "warn"}">${device.connected ? "connecté" : device.economy ? "économie" : "déconnecté"}</span>
                            <span class="badge ${device.backup ? "on" : ""}" title=${device.backup ? `notify.${device.backup}` : "Pas de canal de secours : Modifier pour le choisir"}
                              >${device.backup ? "secours prêt" : "sans secours"}</span
                            >`
                        : nothing}
                    </div>
                    ${device.has_access && device.unreachable
                      ? html`<div><span class="badge warn">injoignable : une alarme ne le ferait pas sonner</span></div>`
                      : nothing}
                    ${device.has_access && device.check
                      ? html`<div class="muted">
                          ${device.check.status === "ok" ? "✅" : "⚠️"} Essai du ${formatDate(device.check.at)} : ${device.check.text}
                        </div>`
                      : nothing}
                    <div class="muted">
                      ${this._userName(device.user_id)} · app ${device.app_version} · vu
                      ${formatDate(device.last_seen)}
                    </div>
                  </div>
                  <div class="tools">
                  ${iconButton("mdi:pencil", "Modifier", () => {
                    this._renaming = device.id;
                    this._name = device.name;
                    this._notify = device.notify_service;
                    this._nickname = device.nickname;
                    void api.notifyChoices(this.hass).then((c) => (this._choices = c), showError);
                  })}
                  ${device.revoked
                    ? nothing
                    : iconButton("mdi:cancel", "Révoquer", () => this._revoke(device))}
                  ${iconButton("mdi:delete", "Supprimer", () => this._delete(device))}
                  </div>
                  ${this._renaming === device.id ? this._renderRename(device) : nothing}
                </div>
              `,
            )}
      </div>
    `;
  }

  static override styles = [
    sharedStyles,
    css`
      .device {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
      }

      .tools {
        display: flex;
        gap: 4px;
        margin-left: auto;
      }

      .rename {
        flex-basis: 100%;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .device.revoked {
        opacity: 0.6;
      }

      .info {
        flex: 1 1 200px;
        min-width: 0;
      }

      .name {
        display: flex;
        align-items: center;
        gap: 8px;
        font-weight: 500;
      }
    `,
  ];
}

customElements.define("cb-devices-view", CbDevicesView);
