// Pairing of a new phone, the only way a phone can join: the user it will act
// as, then a QR the app scans (or its link, opened on the phone itself). The
// QR holds the external address (or the local one, for phones that reach Home
// Assistant only at home or through a VPN) and a one-time code valid 10 minutes.

import { LitElement, css, html, nothing } from "lit";
import { api } from "../api";
import { form, selector } from "../components/form";
import { sharedStyles } from "../styles";
import type { HaUser, HomeAssistant } from "../types";

interface Pairing {
  url: string;
  link: string;
  expires_at: number;
}

export class CbPairingCard extends LitElement {
  static override properties = {
    hass: { attribute: false },
    users: { attribute: false },
    _open: { state: true },
    _userId: { state: true },
    _internal: { state: true },
    _copied: { state: true },
    _pairing: { state: true },
    _error: { state: true },
    _busy: { state: true },
    _now: { state: true },
  };

  declare hass: HomeAssistant;
  declare users: HaUser[];
  declare _open: boolean;
  declare _userId: string | undefined;
  declare _internal: boolean;
  declare _copied: boolean;
  declare _pairing: Pairing | undefined;
  declare _error: string | undefined;
  declare _busy: boolean;
  declare _now: number;
  private _timer?: ReturnType<typeof setInterval>;

  constructor() {
    super();
    this._open = false;
    this._internal = false;
    this._copied = false;
    this._busy = false;
    this._now = Date.now();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearInterval(this._timer);
  }

  private _start(): void {
    this._open = true;
    // No user preselected: the admin chooses on purpose who the phone acts as.
    this._userId = undefined;
    this._pairing = undefined;
    this._error = undefined;
  }

  private _close(): void {
    this._open = false;
    this._pairing = undefined;
    clearInterval(this._timer);
  }

  private async _create(): Promise<void> {
    if (!this._userId) return;
    this._busy = true;
    this._error = undefined;
    this._copied = false;
    try {
      this._pairing = await api.createPairing(this.hass, this._userId, this._internal);
      this._now = Date.now();
      clearInterval(this._timer);
      this._timer = setInterval(() => (this._now = Date.now()), 1000);
    } catch (err) {
      this._error = (err as { message?: string }).message ?? String(err);
    } finally {
      this._busy = false;
    }
  }

  private async _copy(link: string): Promise<void> {
    await navigator.clipboard.writeText(link);
    this._copied = true;
  }

  private _renderQr(pairing: Pairing) {
    const left = Math.max(0, Math.round(pairing.expires_at - this._now / 1000));
    if (!left) {
      return html`<p class="muted" role="status">Le code a expiré.</p>
        <div class="row"><button class="primary" @click=${this._create}>Nouveau code</button></div>`;
    }
    return html`
      <div class="qr">${selector(this.hass, { qr_code: { data: pairing.link, scale: 6, error_correction_level: "medium" } }, undefined, () => undefined)}</div>
      <p class="muted">
        Ouvrir Appel Maison sur le téléphone et choisir « Scanner le QR code ». Le code sert une seule fois, encore
        ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}. Adresse de Home Assistant :
        ${pairing.url}
      </p>
      <p class="muted">Sur le téléphone à associer, ouvrir plutôt le lien.</p>
      <div class="row">
        <a class="link-button" href=${pairing.link}><ha-icon icon="mdi:open-in-app"></ha-icon>Ouvrir dans l'app</a>
        <button @click=${() => this._copy(pairing.link)}>
          <ha-icon icon="mdi:content-copy"></ha-icon>${this._copied ? "Copié" : "Copier le lien"}
        </button>
      </div>
      <div class="row"><button @click=${this._create}>Nouveau code</button><button @click=${this._close}>Terminé</button></div>
    `;
  }

  protected override render() {
    if (!this._open) {
      return html`<div class="row"><button class="primary" @click=${this._start}><ha-icon icon="mdi:qrcode"></ha-icon>Associer un téléphone</button></div>`;
    }
    const options = this.users.map((user) => ({ value: user.id, label: user.name }));
    return html`
      <div class="card stack">
        <h3>Associer un téléphone</h3>
        ${this._pairing
          ? this._renderQr(this._pairing)
          : html`
              ${form(
                this.hass,
                [
                  { name: "user_id", required: true, selector: { select: { mode: "dropdown", options } } },
                  { name: "internal", selector: { boolean: {} } },
                ],
                { user_id: this._userId, internal: this._internal },
                { user_id: "Le téléphone agit en tant que", internal: "Utiliser l'adresse locale" },
                (v) => {
                  this._userId = v.user_id;
                  this._internal = v.internal ?? false;
                },
                {
                  user_id: "Les boutons des appels s'exécutent avec les droits de cet utilisateur.",
                  internal: "Pour un téléphone qui n'atteint Home Assistant qu'à la maison ou par VPN.",
                },
              )}
              ${this._error ? html`<div class="error" role="alert">${this._error}</div>` : nothing}
              <div class="row">
                <button @click=${this._close}>Annuler</button>
                <button class="primary" ?disabled=${!this._userId || this._busy} @click=${this._create}>Afficher le QR code</button>
              </div>
            `}
      </div>
    `;
  }

  static override styles = [
    sharedStyles,
    css`
      h3 {
        margin: 0;
        font-weight: 500;
      }
      .qr {
        display: flex;
        justify-content: center;
        padding: 8px;
        background: #fff;
        border-radius: 12px;
        align-self: center;
      }
      .error {
        color: var(--error-color);
      }
      .link-button {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 7px 14px;
        border: 1px solid var(--primary-color);
        border-radius: 18px;
        background: var(--primary-color);
        color: var(--text-primary-color, #fff);
        text-decoration: none;
        font: inherit;
        font-size: 13px;
        font-weight: 500;
      }
    `,
  ];
}

customElements.define("cb-pairing-card", CbPairingCard);
