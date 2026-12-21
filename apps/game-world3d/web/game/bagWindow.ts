/// <reference lib="dom" />
/**
 * The inventory (key E): the bag on the left, a dense grid of squares; on the right what can be made, a grid
 * of pictures sorted in groups, buildings included (a building picked goes in the hand). With a reserve open,
 * its content takes the right side. No list to read: the name, the cost and the time come in a card that
 * follows the mouse. It shows and asks; the rules decide.
 */
import { h } from "../../../../libs/web/dom.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { availableBuilds } from "@iso-engine/game/state.ts";
import type { BuildDef, GameState, Recipe, Rules } from "@iso-engine/game/types.ts";
import { clickAmount, type Tab, TABS, tabOf, useCode } from "./bagLogic.ts";
import { buildIconUrl } from "./buildIcons.ts";
import { iconUrl } from "./icons.ts";
import { modelOf } from "./works.ts";

type Say = (code: string, vars?: Record<string, string | number>) => string;

export interface BagHandlers {
  craft(recipe: string, n: number): void;
  build(id: string): void;
  path(): void;
  take(id: number, item: string, n: number): void;
  deposit(id: number, item: string, n: number): void;
  sort(): void;
}

/** What a shift click makes. */
export const CRAFT_MANY = 5;
/** Squares in a row, and rows shown at least (those the bag does not have yet are dark). */
const COLS = 10, ROWS = 5;

type Group = Tab | "builds";
const GROUPS: readonly Group[] = ["builds", ...TABS];
const GROUP_ICON: Record<Group, string> = { builds: "ui_build", tools: "axe", matter: "rope", know: "ui_research" };

/** How many times a recipe can be made with what the bag holds. */
export function canMake(s: GameState, list: { id: string; n: number }[]): number {
  return list.length ? Math.min(...list.map((x) => Math.floor(count(s.inventory, x.id) / x.n))) : 0;
}

export class BagWindow {
  readonly root = h("div", { class: "jeu-bag", hidden: true });
  private left = h("div", { class: "half left" });
  private right = h("div", { class: "half right" });
  private card = h("div", { class: "info-box", hidden: true });
  private group: Group = "builds";
  private depotId: number | null = null;
  private key = "";
  private state: GameState | null = null;

  constructor(private rules: Rules, private say: Say, private on: BagHandlers) {
    this.root.append(this.left, this.right, this.card);
    this.root.addEventListener("click", (e) => this.click(e, e.shiftKey ? CRAFT_MANY : 1));
    this.root.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      this.click(e, CRAFT_MANY);
    });
    this.root.addEventListener("mousemove", (e) => this.hover(e));
    this.root.addEventListener("mouseleave", () => (this.card.hidden = true));
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  /** Opens it; with `depot`, that reserve's content on the right. */
  open(depot: number | null = null): void {
    this.depotId = depot;
    this.root.hidden = false;
    this.card.hidden = true;
    this.key = "";
    if (this.state) this.render(this.state);
  }

  /** Opens it on the buildings. */
  openBuilds(): void {
    this.group = "builds";
    this.open();
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  close(): void {
    this.root.hidden = true;
    this.depotId = null;
  }

  render(s: GameState): void {
    this.state = s;
    if (!this.isOpen) return;
    const depot = this.depotId === null ? null : s.placed.find((p) => p.id === this.depotId) ?? null;
    if (this.depotId !== null && !depot) return this.close(); // the reserve was taken back
    const key = JSON.stringify([s.inventory, s.tools, s.age, s.unlocks, depot?.store, this.group, s.placed.length]);
    if (key === this.key) return;
    this.key = key;
    this.drawBag(s, !!depot);
    if (depot) this.drawDepot(s, depot.build, depot.store);
    else this.drawCraft(s);
  }

  private square(url: string | null, n: number | null, data: Record<string, string> = {}, extra = ""): HTMLElement {
    if (!url) return h("div", { class: `cell empty ${extra}` });
    return h("button", { type: "button", class: `cell ${extra}`, dataset: data }, h("i", { style: { "background-image": `url(${url})` } }), n !== null ? h("b", {}, n > 999 ? `${Math.floor(n / 100) / 10}k` : n) : null);
  }

  private drawBag(s: GameState, toDepot: boolean): void {
    const all = Math.max(ROWS * COLS, Math.ceil(s.inventory.size / COLS) * COLS);
    this.left.replaceChildren(
      h("div", { class: "bar" }, h("h2", {}, this.say("ui_bag")), h("button", { type: "button", dataset: { sort: "1" }, title: this.say("ui_sort_tip") }, this.say("ui_sort"))),
      h("div", { class: "col" }, h("div", { class: "grid" }, ...Array.from({ length: all }, (_, i) => {
        const st = s.inventory.slots[i];
        if (st) return this.square(iconUrl(st.id), st.n, { item: st.id, ...(toDepot && { deposit: st.id }) });
        return this.square(null, null, {}, i < s.inventory.size ? "" : "locked");
      }))),
      h("div", { class: "grid tools" }, ...Array.from({ length: COLS }, (_, i) => (s.tools[i] ? this.square(iconUrl(s.tools[i]), null, { item: s.tools[i] }, "tool") : this.square(null, null, {}, "tool")))),
    );
  }

  private drawDepot(s: GameState, build: string, store: { id: string; n: number }[]): void {
    const def = this.rules.builds.find((b) => b.id === build), full = store.reduce((n, x) => n + x.n, 0), cap = def?.capacity ?? 0;
    const cells = Math.max(ROWS * COLS, store.length);
    this.right.replaceChildren(
      h("div", { class: "bar" }, h("h2", {}, def?.name ?? ""), h("span", {}, `${full} / ${cap}`), this.cross()),
      h("div", { class: "fill" }, h("i", { style: { width: `${cap ? Math.min(100, (100 * full) / cap) : 0}%` } })),
      h("div", { class: "col depot" }, h("div", { class: "grid" }, ...Array.from({ length: cells }, (_, i) => (store[i] ? this.square(iconUrl(store[i].id), store[i].n, { item: store[i].id, take: store[i].id }) : this.square(null, null))))),
      h("p", { class: "help" }, this.say("ui_depot_hint")),
    );
  }

  private cross(): HTMLElement {
    return h("button", { type: "button", class: "x", dataset: { close: "1" }, attrs: { "aria-label": this.say("ui_close") } }, "✕");
  }

  private builds(s: GameState): BuildDef[] {
    return availableBuilds(s, this.rules).filter((b) => modelOf(b) && !(b.max !== undefined && s.placed.filter((p) => p.build === b.id).length >= b.max));
  }

  private drawCraft(s: GameState): void {
    const cells = this.group === "builds"
      ? [this.square(iconUrl("ui_path"), null, { path: "1" }), ...this.builds(s).map((b) => this.square(buildIconUrl(b), canMake(s, b.cost) || null, { build: b.id }, canMake(s, b.cost) ? "" : "short"))]
      : this.rules.recipes.filter((r) => tabOf(r, this.rules) === this.group).map((r) => {
        const owned = this.rules.items.find((i) => i.id === r.out.id)?.tool && s.tools.includes(r.out.id), n = canMake(s, r.in);
        return this.square(iconUrl(r.out.id), owned ? null : n || null, { craft: r.id }, owned ? "owned" : n ? "" : "short");
      });
    while (cells.length < ROWS * COLS) cells.push(this.square(null, null));
    this.right.replaceChildren(
      h("div", { class: "bar" }, h("h2", {}, this.say("ui_craft")), this.cross()),
      h("div", { class: "tabs" }, ...GROUPS.map((g) => h("button", { type: "button", class: this.group === g ? "on" : "", dataset: { tab: g }, title: this.say(g === "builds" ? "ui_build" : `ui_tab_${g}`) }, h("i", { style: { "background-image": `url(${iconUrl(GROUP_ICON[g])})` } })))),
      h("div", { class: "grid" }, ...cells),
    );
  }

  // ---------- the card that follows the mouse ----------

  private hover(e: MouseEvent): void {
    const c = (e.target as HTMLElement).closest<HTMLElement>(".cell[data-item], .cell[data-craft], .cell[data-build], .cell[data-path]"), s = this.state;
    this.card.hidden = !c || !s;
    if (!c || !s) return;
    const d = c.dataset, id = d.craft ?? d.build ?? d.path ?? d.item!;
    if (this.card.dataset.of !== `${id}|${this.key.length}`) {
      this.card.dataset.of = `${id}|${this.key.length}`;
      this.card.replaceChildren(...(d.path ? [h("h4", {}, this.say("ui_path")), h("p", {}, this.say("ui_path_what")), h("p", { class: "dim" }, `${this.say("ui_free")} · C`)] : d.craft ? this.recipeCard(s, this.rules.recipes.find((r) => r.id === d.craft)!) : d.build ? this.buildCard(s, this.rules.builds.find((b) => b.id === d.build)!) : this.itemCard(s, d.item!)));
    }
    const box = this.root.getBoundingClientRect(), w = this.card.offsetWidth, hh = this.card.offsetHeight;
    const x = Math.min(e.clientX + 18, innerWidth - w - 8), y = Math.min(e.clientY + 14, innerHeight - hh - 8);
    this.card.style.transform = `translate(${Math.round(x - box.left)}px, ${Math.round(y - box.top)}px)`;
  }

  private costs(s: GameState, list: { id: string; n: number }[]): HTMLElement[] {
    return list.map((st) => {
      const have = count(s.inventory, st.id);
      return h("div", { class: `line ${have >= st.n ? "ok" : "no"}` }, h("i", { style: { "background-image": `url(${iconUrl(st.id)})` } }), h("span", {}, nameOf(this.rules, st.id)), h("b", {}, `${have} / ${st.n}`));
    });
  }

  private itemCard(s: GameState, id: string): HTMLElement[] {
    const n = count(s.inventory, id);
    return [h("h4", {}, nameOf(this.rules, id)), h("p", {}, this.say(useCode(this.rules, id))), ...(n ? [h("p", { class: "dim" }, this.say("ui_bag_total", { n }))] : [])];
  }

  private recipeCard(s: GameState, r: Recipe): HTMLElement[] {
    const table = r.at !== "hand" ? this.rules.builds.find((b) => b.id === r.at)?.name ?? r.at : null;
    return [h("h4", {}, r.out.n > 1 ? `${r.name} × ${r.out.n}` : r.name), ...this.costs(s, r.in), h("p", { class: "dim" }, this.say("ui_seconds", { n: r.seconds })),
      ...(table ? [h("p", { class: "dim" }, this.say("ui_at", { build: table }))] : []), h("p", { class: "dim" }, this.say("ui_craft_hint", { n: CRAFT_MANY }))];
  }

  private buildCard(s: GameState, b: BuildDef): HTMLElement[] {
    const w = b.workshop, out = w?.out[0], ex = b.extractor;
    const does = ex ? this.say("ui_rate", { n: ex.perMin, item: nameOf(this.rules, ex.item) }) : w && out ? `${w.in.map((i) => `${i.n} ${nameOf(this.rules, i.id)}`).join(" + ")} → ${out.n} ${nameOf(this.rules, out.id)}` : b.houses ? this.say("ui_houses", { n: b.houses }) : b.capacity ? this.say("ui_holds", { n: b.capacity }) : "";
    return [h("h4", {}, b.name), ...(does ? [h("p", {}, does)] : []), ...this.costs(s, b.cost), h("p", { class: "dim" }, this.say("ui_click_place"))];
  }

  // ---------- clicks ----------

  private click(e: MouseEvent, times: number): void {
    const b = (e.target as HTMLElement).closest<HTMLElement>("button"), s = this.state;
    if (!b || !s) return;
    const d = b.dataset;
    if (d.close) this.close();
    else if (d.tab) {
      this.group = d.tab as Group;
      this.render(s);
    } else if (d.craft) this.on.craft(d.craft, times);
    else if (d.build) {
      this.close();
      this.on.build(d.build);
    } else if (d.path) {
      this.close();
      this.on.path();
    } else if (d.sort) this.on.sort();
    else if (this.depotId !== null && d.take) {
      const have = s.placed.find((p) => p.id === this.depotId)?.store.find((x) => x.id === d.take)?.n ?? 0;
      this.on.take(this.depotId, d.take, clickAmount(this.rules, d.take, have, times > 1));
    } else if (this.depotId !== null && d.deposit) this.on.deposit(this.depotId, d.deposit, clickAmount(this.rules, d.deposit, count(s.inventory, d.deposit), times > 1));
    b.blur(); // the keys stay the game's
  }
}
