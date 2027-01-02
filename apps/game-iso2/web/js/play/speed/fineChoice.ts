/// <reference lib="dom" />
/**
 * The player's choice of how fine the pictures are loaded and drawn (iso-game/page/definition.ts), kept beside the other
 * settings of this game only. The pictures are reduced while they load, so another choice opens the page again.
 */
import { type Definition, definitionOf, DEFINITIONS, isSeen } from "../../../../../../iso-game/page/definition.ts";
import type { SettingsStore } from "../../../../../../libs/web/gameUi/games/settings.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { segment, setting } from "../../../../../../libs/web/gameUi/menus/pieces.ts";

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
    const note = h("small", {}, `${this.now.says} Changer sauvegarde la partie et recharge la page.`);
    const seg = segment(FINE_LABEL, () => DEFINITIONS.map((d) => {
      const seen = d.id === this.now.id || isSeen(d, devicePixelRatio);
      return { id: d.id, label: d.name, title: d.says, off: !seen && "Ton écran ne montrerait pas la différence." };
    }), () => this.now.id, (id) => {
      note.textContent = this.choose(DEFINITIONS.find((d) => d.id === id)!) || note.textContent;
    });
    return [setting(FINE_LABEL, note, seg.el)];
  }
}
