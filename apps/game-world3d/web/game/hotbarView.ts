/// <reference lib="dom" />
/**
 * La barre rapide à l'écran : 9 cases, le chiffre de la touche en coin, l'icône du bâtiment.
 * Clic : prendre en main (ou ranger l'outil en main dans une case vide). Clic droit : vider la case.
 * Une case dont le bâtiment est trop cher est grisée. Elle montre, ne décide de rien.
 */
import { h } from "../../../../libs/web/dom.ts";
import { count } from "@iso-engine/game/inventory.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { buildIconUrl } from "./buildIcons.ts";
import { type Hotbar, PATH, SLOTS } from "./hotbar.ts";

export interface HotbarHandlers {
  /** Clic gauche sur la case `i`. */
  use(i: number): void;
  /** Clic droit : vider. */
  clear(i: number): void;
}

export class HotbarView {
  readonly root = h("div", { class: "jeu-hotbar" });
  private cells = Array.from({ length: SLOTS }, (_, i) => h("button", { type: "button", class: "cell", dataset: { slot: String(i) } }));
  private key = "";

  constructor(private rules: Rules, private say: (code: string, vars?: Record<string, string | number>) => string, on: HotbarHandlers) {
    this.root.append(...this.cells);
    this.root.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-slot]");
      if (b) on.use(Number(b.dataset.slot));
      (document.activeElement as HTMLElement | null)?.blur();
    });
    this.root.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-slot]");
      if (b) on.clear(Number(b.dataset.slot));
    });
  }

  /** Redessine ce qui a changé : la barre, l'outil en main, ce que le sac permet de payer. */
  render(bar: Hotbar | null, tool: string | null, s: GameState): void {
    const slots = bar?.slots ?? Array(SLOTS).fill(null);
    const afford = (id: string) => {
      const def = this.rules.builds.find((b) => b.id === id);
      return !def || def.cost.every((c) => count(s.inventory, c.id) >= c.n);
    };
    const key = JSON.stringify([slots, tool, slots.map((v) => (v && v !== PATH ? afford(v) : true))]);
    if (key === this.key) return;
    this.key = key;
    this.cells.forEach((el, i) => {
      const v = slots[i];
      const def = v && v !== PATH ? this.rules.builds.find((b) => b.id === v) : null;
      el.className = `cell${v ? "" : " empty"}${v && v === tool ? " on" : ""}${v && v !== PATH && !afford(v) ? " poor" : ""}`;
      el.title = v ? (v === PATH ? this.say("ui_path") : def?.name ?? v) : this.say("ui_slot_empty", { n: i + 1 });
      el.replaceChildren(
        h("b", {}, i + 1),
        ...(v ? [h("i", { style: { "background-image": `url(${buildIconUrl(v === PATH ? "path" : def ?? "path")})` } })] : []),
      );
    });
  }
}
