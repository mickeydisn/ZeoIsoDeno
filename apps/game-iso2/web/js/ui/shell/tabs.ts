/// <reference lib="dom" />
/** The head tabs of a game: big icons with one word. A tab comes when the player needs it, with a dot until it is opened once. */
import { h } from "../../../../../../libs/web/dom.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { icon, type IconName } from "../icons.ts";

export interface TabDef {
  id: string;
  label: string;
  icon: IconName;
}

export class Tabs {
  readonly root = h("nav", { class: "i2-tabs", attrs: { "aria-label": "Menu du jeu" } });
  active: string | null = null;
  private shown: string[] | null = null;
  private fresh = new Set<string>();

  constructor(private defs: TabDef[], private pick: (id: string | null) => void) {
    this.root.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-tab]");
      if (!b) return;
      const id = b.dataset.tab!;
      this.select(this.active === id ? null : id);
      b.blur();
    });
  }

  select(id: string | null): void {
    if (id && !this.shown?.includes(id)) return;
    this.active = id;
    if (id) this.fresh.delete(id);
    this.draw();
    this.pick(id);
  }

  /** The tabs open now; those that come during the game get a dot. */
  update(open: string[]): void {
    if (this.shown && open.join() === this.shown.join()) return;
    if (this.shown) for (const id of open) if (!this.shown.includes(id)) this.fresh.add(id);
    this.shown = open;
    if (this.active && !open.includes(this.active)) this.select(null);
    this.draw();
  }

  private draw(): void {
    this.root.replaceChildren(...this.defs.filter((d) => this.shown?.includes(d.id)).map((d) =>
      h("button", { type: "button", class: `i2-tab${d.id === this.active ? " on" : ""}${this.fresh.has(d.id) ? " fresh" : ""}`, dataset: { tab: d.id }, attrs: { "aria-pressed": String(d.id === this.active), title: d.label } },
        icon(d.icon), h("small", {}, d.label))));
  }
}

export const TAB_DEFS: TabDef[] = [
  { id: "build", label: "Bâtir", icon: "build" },
  { id: "path", label: "Chemins", icon: "path" },
  { id: "ground", label: "Terrain", icon: "terrain" },
  { id: "bag", label: "Sac", icon: "bag" },
  { id: "know", label: "Savoir", icon: "know" },
  { id: "quest", label: "Quêtes", icon: "quest" },
  { id: "town", label: "Ville", icon: "town" },
  { id: "map", label: "Carte", icon: "map" },
  { id: "view", label: "Réglages", icon: "gear" },
];

/** The tabs the player needs now. `map`: the game has opened the map. */
export function openTabs(s: GameState, rules: Rules, map: boolean): string[] {
  const works = s.placed.some((p) => p.built && rules.builds.find((b) => b.id === p.build)?.role === "post"), later = s.age > 1;
  const open: Record<string, boolean> = {
    path: later || works || Object.keys(s.paths).length > 0,
    know: later || s.unlocks.length > 0 || !!s.research,
    town: later || s.citizens.length > 0,
    ground: rules.items.some((i) => i.ground && s.tools.includes(i.id)),
    map,
  };
  return TAB_DEFS.map((t) => t.id).filter((id) => open[id] ?? true);
}
