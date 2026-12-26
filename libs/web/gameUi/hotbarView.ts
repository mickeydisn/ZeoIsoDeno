/// <reference lib="dom" />
/**
 * La barre rapide à l'écran : 9 cases, le chiffre de la touche en coin, l'icône du bâtiment.
 * Clic : prendre en main (ou ranger l'outil en main dans une case vide). Clic droit : vider la case.
 * Une case dont le bâtiment est trop cher est grisée. Elle montre, ne décide de rien.
 */
import { h } from "../dom.ts";
import { count } from "@iso-engine/game/inventory.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { bestTool, TOOL_FAMILIES } from "@iso-engine/game/tools.ts";
import { buildIconUrl } from "./buildIcons.ts";
import { iconUrl } from "../itemIcons.ts";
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
  /** The best tool of each family, left of the slots; the one the aimed plant calls for is lit. */
  private belt = h("div", { class: "belt" });
  private aimed: string | undefined;

  constructor(private rules: Rules, private say: (code: string, vars?: Record<string, string | number>) => string, on: HotbarHandlers) {
    this.root.append(this.belt, ...this.cells);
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

  /** The tool the aimed plant would be taken with (undefined: bare hands). */
  aim(tool: string | undefined): void {
    this.aimed = tool;
  }

  /** The pictures of the buildings changed: drawn again at the next render. */
  refresh(): void {
    this.key = "";
  }

  private drawBelt(s: GameState): void {
    const owned = TOOL_FAMILIES.map((f) => bestTool(s, this.rules, f)).filter((t) => t !== undefined);
    this.belt.hidden = !owned.length;
    this.belt.replaceChildren(...owned.map((t) =>
      h("div", { class: `cell tool${t.id === this.aimed ? " on" : ""}`, title: this.say("ui_tool_in_hand", { name: t.name }) }, h("i", { style: { "background-image": `url(${iconUrl(t.id)})` } }))
    ));
  }

  /** Redessine ce qui a changé : la barre, l'outil en main, ce que le sac permet de payer. */
  render(bar: Hotbar | null, tool: string | null, s: GameState): void {
    const slots = bar?.slots ?? Array(SLOTS).fill(null);
    const afford = (id: string) => {
      const def = this.rules.builds.find((b) => b.id === id);
      return !def || def.cost.every((c) => count(s.inventory, c.id) >= c.n);
    };
    const key = JSON.stringify([slots, tool, s.tools, this.aimed, slots.map((v) => (v && v !== PATH ? afford(v) : true))]);
    if (key === this.key) return;
    this.key = key;
    this.drawBelt(s);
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
