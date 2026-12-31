/// <reference lib="dom" />
/**
 * The head tabs of a game: an icon and one word. A tab comes when the player needs it, with a dot until it is opened once.
 * Which one is open, and what opening one closes: nav.ts.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { monoClosed } from "@iso-engine/game/mono/look.ts";
import { icon, type IconName } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { keyName } from "../../../../../../libs/web/gameUi/games/settings.ts";
import { emit } from "../../../../../../libs/web/gameUi/events.ts";
import { bareButton, cls } from "../../../../../../libs/web/gameUi/kit/pieces.ts";

export interface TabDef {
  id: string;
  label: string;
  icon: IconName;
  /** It opens this window (a dialog of frames.ts, or "research"); none: its bar at the bottom. */
  window?: string;
  /** The action of its key (games/settings.ts), said on hover. */
  key?: string;
}

export class Tabs {
  readonly root = h("nav", { class: "tabs ui-box", attrs: { "aria-label": "Menu du jeu" } });
  /** The tab whose bar or window is open. */
  active: string | null = null;
  private shown: string[] | null = null;
  private fresh = new Set<string>();
  /** The keys written on the hovers: drawn again when the player changes one. */
  private keys = "";

  constructor(private defs: TabDef[], pick: (id: string) => void) {
    this.root.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-tab]");
      if (!b) return;
      // the settings have no bar: their window of the menus opens at once
      if (b.dataset.tab === "view") emit("zeoiso-settings");
      else pick(b.dataset.tab!);
      b.blur();
    });
  }

  /** Which tab is lit, whatever opened its bar or window. */
  light(id: string | null): void {
    if (id === this.active) return;
    this.active = id;
    if (id) this.fresh.delete(id);
    this.draw();
  }

  /** The game has this tab. */
  has(id: string): boolean {
    return !!this.shown?.includes(id);
  }

  /** The tabs open now; those that come during the game get a dot. */
  update(open: string[]): void {
    const keys = this.defs.map((d) => d.key && keyName(d.key)).join();
    if (this.shown && keys === this.keys && open.join() === this.shown.join()) return;
    this.keys = keys;
    if (this.shown) for (const id of open) if (!this.shown.includes(id)) this.fresh.add(id);
    this.shown = open;
    this.draw();
  }

  private draw(): void {
    this.root.replaceChildren(...this.defs.filter((d) => this.shown?.includes(d.id)).map((d) =>
      bareButton({ class: cls("tab", d.id === this.active && "on", this.fresh.has(d.id) && "fresh"), dataset: { tab: d.id }, attrs: { "aria-pressed": String(d.id === this.active), title: d.key ? `${d.label} (${keyName(d.key)})` : d.label } },
        icon(d.icon), h("span", {}, d.label))));
  }
}

export const TAB_DEFS: TabDef[] = [
  { id: "build", label: "Bâtir", icon: "build", key: "construire" },
  { id: "path", label: "Chemins", icon: "path", key: "sentier" },
  { id: "mono", label: "Trains", icon: "train", key: "trains" },
  { id: "ground", label: "Terrain", icon: "terrain", key: "terrain" },
  { id: "bag", label: "Sac", icon: "bag", window: "bag", key: "sac" },
  { id: "know", label: "Savoir", icon: "know", window: "research", key: "recherche" },
  { id: "town", label: "Ville", icon: "town", window: "city", key: "ville" },
  { id: "map", label: "Carte", icon: "map", window: "map", key: "carte" },
  { id: "view", label: "Paramètres", icon: "gear" },
];

/** The tabs the player needs now. `map`: the game has opened the map. */
export function openTabs(s: GameState, rules: Rules, map: boolean): string[] {
  const works = s.placed.some((p) => p.built && rules.builds.find((b) => b.id === p.build)?.role === "post"), later = s.age > 1;
  const open: Record<string, boolean> = {
    path: later || works || Object.keys(s.paths).length > 0,
    mono: !monoClosed(s, rules),
    know: later || s.unlocks.some((id) => !rules.unlocks.find((u) => u.id === id)?.start) || !!s.research,
    town: later || s.citizens.length > 0,
    // a tool of the ground, or a research about them: the bar then says what to make
    ground: rules.items.some((i) => i.ground && s.tools.includes(i.id)) || rules.unlocks.some((u) => u.effects.brush && s.unlocks.includes(u.id)),
    map,
  };
  return TAB_DEFS.map((t) => t.id).filter((id) => open[id] ?? true);
}
