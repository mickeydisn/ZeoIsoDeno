/// <reference lib="dom" />
/**
 * The player's choice of how fine the pictures are loaded and drawn (iso-game/page/definition.ts), kept beside the other
 * settings of this game only. The pictures are reduced while they load, so another choice opens the page again.
 */
import { type Definition, definitionOf, DEFINITIONS, isSeen } from "../../../../../iso-game/page/definition.ts";
import type { SettingsStore } from "../../../../../libs/web/gameUi/settings.ts";
import { h } from "../../../../../libs/web/dom.ts";

export const FINE_KEY = "zeoiso-definition";
export const FINE_LABEL = "Définition des images";

export class FineChoice {
  /** The one drawn now. */
  readonly now: Definition;

  /** `open`: saves the game and opens the page again; false when the game could not be saved. */
  constructor(private store: SettingsStore, private open: (d: Definition) => boolean) {
    this.now = definitionOf(store.getItem(FINE_KEY));
  }

  /** Keeps the choice and opens the page on it; else a sentence saying why not. */
  choose(d: Definition): string {
    if (d.id === this.now.id) return "";
    try {
      this.store.setItem(FINE_KEY, d.id);
    } catch (e) {
      console.warn("Definition: the choice was not kept", e);
      return "Le choix n'a pas pu être gardé dans le navigateur.";
    }
    if (this.open(d)) return "";
    this.store.setItem(FINE_KEY, this.now.id);
    return "La partie n'a pas pu être sauvegardée : rien n'a été changé.";
  }

  /** The rows of the window "Paramètres". */
  rows(): HTMLElement[] {
    const note = h("p", { class: "zs-note" }, `${this.now.says} Changer sauvegarde la partie et recharge la page.`);
    const one = (d: Definition) => {
      const on = d.id === this.now.id, seen = on || isSeen(d, devicePixelRatio);
      return h("button", {
        type: "button",
        class: `zm-btn small${on ? " on" : ""}`,
        disabled: !seen,
        title: seen ? d.says : "Ton écran ne montrerait pas la différence.",
        attrs: { "aria-pressed": String(on) },
        onclick: () => (note.textContent = this.choose(d) || note.textContent),
      }, d.name);
    };
    const seg = h("div", { class: "zs-seg", attrs: { role: "group", "aria-label": FINE_LABEL } }, ...DEFINITIONS.map(one));
    return [h("div", { class: "zs-row" }, h("label", {}, FINE_LABEL), seg, note)];
  }
}
