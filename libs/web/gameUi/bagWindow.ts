/// <reference lib="dom" />
/**
 * The inventory (key E): the bag on the left, a dense grid of squares; on the right two tabs. "Crafting": what can
 * be made, a grid of pictures, one line per kind, buildings included (a building picked goes in the hand; what a
 * research or an age still keeps closed is there, dark). "Character": the player, the tools, the numbers of the
 * game. With a reserve open, its content takes the right side. No list to read: the name, the cost and the time come in a card that
 * follows the mouse. It shows and asks; the rules decide.
 */
import { toolLadder } from "./toolLadder.ts";
import { h } from "../dom.ts";
import { placesOf } from "@iso-engine/game/flows.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { availableBuilds } from "@iso-engine/game/state.ts";
import type { Action, BuildConfSet, BuildDef, GameState, Placed, Recipe, Rules } from "@iso-engine/game/types.ts";
import { clickAmount, type Tab, TABS, tabOf, useCode } from "./bagLogic.ts";
import { buildIconUrl, canPlace } from "./buildIcons.ts";
import { iconUrl } from "./icons.ts";
import { buildCards, buildList } from "./build/buildList.ts";
import { buildRates, itemRates } from "./build/rates.ts";
import { beastRows, buildingExtras } from "./build/buildingExtras.ts";
import { cycleOf, machineBody, nextKeep, reserveSettings, statusLine } from "./machine.ts";
import { runFix } from "./repair.ts";

type Say = (code: string, vars?: Record<string, string | number>) => string;

export interface BagHandlers {
  craft(recipe: string, n: number): void;
  build(id: string): void;
  path(): void;
  take(id: number, item: string, n: number): void;
  deposit(id: number, item: string, n: number): void;
  sort(): void;
  /** Upgrades and reconversions of the open building. */
  act(a: Action): void;
  /** Sets a building (its crew, its settings). */
  set(id: number, set: BuildConfSet): void;
}

/** What a shift click makes. */
export const CRAFT_MANY = 5;
/** Squares in a row, and rows shown at least (those the bag does not have yet are dark). */
const COLS = 10, ROWS = 10;

type Group = Tab | "builds";
const GROUPS: readonly Group[] = ["builds", ...TABS];
const GROUP_ICON: Record<Group, string> = { builds: "build_cabane_a", tools: "axe", matter: "rope", know: "tablet" };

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
  private page: "craft" | "self" | "tools" = "craft";
  private depotId: number | null = null;
  /** The settings of a reserve are shown in place of its content. */
  private sets = false;
  private key = "";
  /** The search box of the build list, kept while the list is drawn again. */
  private search = h("input", { type: "text", class: "bsearch", attrs: { placeholder: "Chercher un bâtiment", "aria-label": "Chercher un bâtiment" } }) as HTMLInputElement;
  /** "Plus tard" is open. */
  private later = false;
  private state: GameState | null = null;
  /** A button of the mouse is down on the window: nothing is drawn again before it is up, or the click would be lost. */
  private held = false;

  constructor(private rules: Rules, private say: Say, private on: BagHandlers) {
    this.root.append(this.left, this.right, this.card);
    this.root.addEventListener("pointerdown", () => (this.held = true));
    // after the click, which comes just behind
    for (const up of ["pointerup", "pointercancel", "blur"]) globalThis.addEventListener(up, () => setTimeout(() => (this.held = false)));
    this.root.addEventListener("click", (e) => this.click(e, e.shiftKey ? CRAFT_MANY : 1));
    this.root.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      this.click(e, CRAFT_MANY);
    });
    this.root.addEventListener("mousemove", (e) => this.hover(e));
    this.root.addEventListener("mouseleave", () => (this.card.hidden = true));
    this.search.addEventListener("input", () => this.state && this.render(this.state));
    // Escape leaves the search, then the window
    this.search.addEventListener("keydown", (e) => e.key === "Escape" && this.close());
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  /** Opens it; with `depot`, that building (a reserve, a post, a workshop, a relay) on the right. */
  open(depot: number | null = null): void {
    this.sets = false;
    this.held = false;
    this.depotId = depot;
    this.root.hidden = false;
    this.card.hidden = true;
    this.key = "";
    if (this.state) this.render(this.state);
  }

  /** Opens it on the buildings. */
  openBuilds(): void {
    this.group = "builds";
    this.search.value = "";
    this.later = false;
    this.page = "craft";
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
    const key = JSON.stringify([s.inventory, s.tools, s.age, s.unlocks, depot?.store, depot?.level, depot?.heads, depot && this.beat(s, depot), this.group, this.page, this.search.value, this.later, s.placed.length, this.page === "self" ? Math.floor(s.time / 5) : 0]);
    if (depot) this.right.querySelectorAll<HTMLElement>("[data-cycle]").forEach((el) => (el.style.width = `${cycleOf(this.rules, depot) * 100}%`));
    if (key === this.key || this.held) return;
    this.key = key;
    const role = depot && this.rules.builds.find((b) => b.id === depot.build)?.role;
    this.drawBag(s, !!depot);
    if (depot && role === "depot") this.drawDepot(s, depot);
    else if (depot) this.right.replaceChildren(h("div", { class: "bar" }, h("h2", {}, this.rules.builds.find((b) => b.id === depot.build)?.name ?? ""), this.cross()), h("div", { class: "col machine" }, ...(!this.works(depot.build) ? buildingExtras(s, this.rules, depot, (a) => this.on.act(a)) : machineBody(s, this.rules, this.say, depot, (f) => {
        runFix(f, this.on);
        // what is now in hand is used on the ground: the window leaves the way
        if (f.do === "build" || f.do === "path") this.close();
      }, buildingExtras(s, this.rules, depot, (a) => this.on.act(a)))), ...beastRows(s, this.rules, depot, (a) => this.on.act(a))));
    else if (this.page === "self") this.drawSelf(s);
    else if (this.page === "tools") this.right.replaceChildren(this.pages(), toolLadder(s, this.rules, (a) => this.on.act(a)));
    else this.drawCraft(s);
  }

  /** A building where nobody works (a house) has only what it holds and its levels. */
  private works(build: string): boolean {
    const def = this.rules.builds.find((b) => b.id === build);
    return !!def && !def.houses;
  }

  private square(url: string | null, n: number | null, data: Record<string, string> = {}, extra = ""): HTMLElement {
    if (!url) return h("div", { class: `cell empty ${extra}` });
    return h("button", { type: "button", class: `cell ${extra}`, dataset: data }, h("i", { style: { "background-image": `url(${url})` } }), n !== null ? h("b", {}, n > 999 ? `${Math.floor(n / 100) / 10}k` : n) : null);
  }

  private drawBag(s: GameState, toDepot: boolean): void {
    const all = Math.max((ROWS + 1) * COLS, Math.ceil(s.inventory.size / COLS) * COLS);
    this.left.replaceChildren(
      h("div", { class: "bar" }, h("h2", {}, this.say("ui_bag")), h("button", { type: "button", dataset: { sort: "1" }, title: this.say("ui_sort_tip") }, this.say("ui_sort"))),
      h("div", { class: "col" }, h("div", { class: "grid" }, ...Array.from({ length: all }, (_, i) => {
        const st = s.inventory.slots[i];
        if (st) return this.square(iconUrl(st.id), st.n, { item: st.id, ...(toDepot && { deposit: st.id }) });
        return this.square(null, null, {}, i < s.inventory.size ? "" : "locked");
      }))),
    );
  }

  /** What makes the window of a building be drawn again: its stocks, its people, and the numbers every second. */
  private beat(s: GameState, p: Placed): unknown[] {
    return [Math.floor(s.time), p.input, p.worker, p.conf, this.sets];
  }

  private drawDepot(s: GameState, p: Placed): void {
    const { build, store } = p;
    const def = this.rules.builds.find((b) => b.id === build), full = store.reduce((n, x) => n + x.n, 0), cap = def?.capacity ?? 0;
    const cells = Math.max(ROWS * COLS, store.length);
    this.right.replaceChildren(
      h("div", { class: "bar" }, h("h2", {}, def?.name ?? ""), h("span", {}, `${full} / ${cap}`), h("button", { type: "button", class: this.sets ? "on" : "", dataset: { sets: "1" } }, this.say("ui_settings")), this.cross()),
      statusLine(s, this.rules, this.say, p),
      h("div", { class: "fill" }, h("i", { style: { width: `${cap ? Math.min(100, (100 * full) / cap) : 0}%` } })),
      ...(this.sets ? [h("div", { class: "col" }, ...reserveSettings(s, this.rules, this.say, p))] : [h("div", { class: "col depot" }, h("div", { class: "grid" }, ...Array.from({ length: cells }, (_, i) => (store[i] ? this.square(iconUrl(store[i].id), store[i].n, { item: store[i].id, take: store[i].id }) : this.square(null, null))))),
        h("p", { class: "help" }, this.say("ui_depot_hint"))]),
    );
  }

  private cross(): HTMLElement {
    return h("button", { type: "button", class: "x", dataset: { close: "1" }, attrs: { "aria-label": this.say("ui_close") } }, "✕");
  }

  private builds(s: GameState): BuildDef[] {
    return availableBuilds(s, this.rules).filter((b) => canPlace(b) && !(b.max !== undefined && s.placed.filter((p) => p.build === b.id).length >= b.max));
  }

  /** The line at the top of the right side: the pages, and the cross. */
  private pages(): HTMLElement {
    const page = (id: "craft" | "self" | "tools", text: string) => h("button", { type: "button", class: this.page === id ? "page on" : "page", dataset: { page: id } }, text);
    return h("div", { class: "bar pages" }, page("craft", this.say("ui_craft")), page("self", this.say("ui_self")), page("tools", "Outils"), h("u", {}), this.cross());
  }

  private drawCraft(s: GameState): void {
    const tabs = h("div", { class: "tabs" }, ...GROUPS.map((g) => h("button", { type: "button", class: this.group === g ? "on" : "", dataset: { tab: g }, title: this.say(g === "builds" ? "ui_build" : `ui_tab_${g}`) }, h("i", { style: { "background-image": `url(${iconUrl(GROUP_ICON[g])})` } }))));
    if (this.group === "builds") return this.drawBuilds(s, tabs);
    const line = this.rules.recipes.filter((r) => tabOf(r, this.rules) === this.group && (!r.needs || s.unlocks.includes(r.needs))).map((r) => {
      const owned = this.rules.items.find((i) => i.id === r.out.id)?.tool && s.tools.includes(r.out.id), n = canMake(s, r.in);
      return this.square(iconUrl(r.out.id), owned ? null : n || null, { craft: r.id }, owned ? "owned" : n ? "" : "short");
    });
    // what is left of the last line is a groove
    const cells = [...line, ...Array.from({ length: (COLS - (line.length % COLS)) % COLS }, () => this.square(null, null, {}, "groove"))];
    while (cells.length < ROWS * COLS) cells.push(this.square(null, null, {}, "groove"));
    this.right.replaceChildren(this.pages(), tabs, h("div", { class: "col" }, h("div", { class: "grid" }, ...cells)));
  }

  private drawBuilds(s: GameState, tabs: HTMLElement): void {
    const typing = document.activeElement === this.search;
    const scroll = this.right.querySelector(".col.builds")?.scrollTop ?? 0;
    const list = buildList(this.rules, s.age, this.builds(s), (b) => (canPlace(b) ? this.opener(s, b) : ""), this.search.value);
    const col = h("div", { class: "col builds" }, ...buildCards(s, this.rules, list, buildIconUrl, this.later || !!this.search.value, !this.search.value));
    this.right.replaceChildren(this.pages(), tabs, this.search, col);
    col.scrollTop = scroll;
    if (typing) this.search.focus({ preventScroll: true });
  }

  /** What opens a building that is still closed; "": nothing does (there is one already, for instance). */
  private opener(s: GameState, b: BuildDef): string {
    if (availableBuilds(s, this.rules).some((x) => x.id === b.id)) return "";
    const u = this.rules.unlocks.find((x) => x.effects.builds?.includes(b.id) && !s.unlocks.includes(x.id));
    if (u) return this.say("ui_opens_research", { name: u.name });
    return b.age > s.age ? this.say("ui_opens_age", { n: b.age }) : "";
  }

  private drawSelf(s: GameState): void {
    const sum = (r: Record<string, number>) => Object.values(r).reduce((n, x) => n + x, 0);
    const minutes = Math.floor(s.time / 60), row = (code: string, n: string | number) => h("div", { class: "stat" }, h("span", {}, this.say(code)), h("b", {}, typeof n === "number" ? n.toLocaleString("fr-FR") : n));
    this.right.replaceChildren(
      this.pages(),
      h("div", { class: "self" }, h("i", { style: { "background-image": `url(${iconUrl("ui_player")})` } }), h("div", {}, h("h4", {}, this.say("ui_age_n", { n: s.age })), h("p", {}, this.say("ui_bag_size", { n: s.inventory.size })), h("p", {}, this.say("ui_folk", { n: s.citizens.length })))),
      h("h3", {}, this.say("ui_tab_tools")),
      h("div", { class: "grid" }, ...Array.from({ length: Math.max(1, Math.ceil(s.tools.length / COLS)) * COLS }, (_, i) => (s.tools[i] ? this.square(iconUrl(s.tools[i]), null, { item: s.tools[i] }) : this.square(null, null)))),
      h("h3", {}, this.say("ui_numbers")),
      h("div", { class: "stats" },
        row("ui_n_time", minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`), row("ui_n_built", s.placed.filter((p) => p.built).length), row("ui_n_paths", Object.keys(s.paths).length),
        row("ui_n_made", sum(s.stats.produced)), row("ui_n_crafted", sum(s.stats.crafted)), row("ui_n_known", `${s.unlocks.length} / ${this.rules.unlocks.length}`)),
    );
  }

  // ---------- the card that follows the mouse ----------

  private hover(e: MouseEvent): void {
    const c = (e.target as HTMLElement).closest<HTMLElement>(".cell[data-item], .cell[data-craft], .bcard[data-build], .bcard[data-closed], .bcard[data-path]"), s = this.state;
    this.card.hidden = !c || !s;
    if (!c || !s) return;
    const d = c.dataset, id = d.craft ?? d.build ?? d.closed ?? d.path ?? d.item!;
    if (this.card.dataset.of !== `${id}|${this.key.length}`) {
      this.card.dataset.of = `${id}|${this.key.length}`;
      this.card.replaceChildren(...(d.path ? [h("h4", {}, this.say("ui_path")), h("p", {}, this.say("ui_path_what")), h("p", { class: "dim" }, `${this.say("ui_free")} · C`)] : d.craft ? this.recipeCard(s, this.rules.recipes.find((r) => r.id === d.craft)!) : d.build || d.closed ? this.buildCard(s, this.rules.builds.find((b) => b.id === (d.build ?? d.closed))!) : this.itemCard(s, d.item!)));
      const def = this.rules.builds.find((b) => b.id === (d.build ?? d.closed));
      const made = d.craft ? this.rules.recipes.find((r) => r.id === d.craft)?.out.id : d.item;
      const rates = def ? buildRates(s, this.rules, def) : made ? itemRates(s, this.rules, made) : [];
      this.card.append(...rates.map((t) => h("p", { class: "dim" }, t)));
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
    const places = placesOf(b), facts = [...(ex ? [this.say("ui_reach", { n: ex.radius })] : []), ...(places ? [this.say("ui_places_max", { n: places })] : [])];
    return [h("h4", {}, b.name), ...(does ? [h("p", {}, does)] : []), ...facts.map((t) => h("p", { class: "dim" }, t)), ...this.costs(s, b.cost), ((shut) => h("p", { class: shut ? "shut" : "dim" }, shut || this.say("ui_click_place")))(this.opener(s, b))];
  }

  // ---------- clicks ----------

  private click(e: MouseEvent, times: number): void {
    const b = (e.target as HTMLElement).closest<HTMLElement>("button"), s = this.state;
    if (!b || !s) return;
    const d = b.dataset;
    if (d.close) this.close();
    else if (d.later) {
      this.later = !this.later;
      this.render(s);
    }
    else if (this.depotId !== null && d.crew) this.on.set(this.depotId, { crew: Number(d.crew) });
    else if (this.depotId !== null && d.filter !== undefined) this.on.set(this.depotId, { only: d.filter ? [d.filter] : null });
    else if (this.depotId !== null && d.set) {
      const [what, n] = d.set.split(":");
      this.on.set(this.depotId, what === "off" ? { off: n === "1" } : what === "priority" ? { priority: Number(n) as 0 | 1 | 2 } : { stopAt: Number(n) || null });
    } else if (d.sets) {
      this.sets = !this.sets;
      this.render(s);
    } else if (this.depotId !== null && d.all) this.on.set(this.depotId, { only: null, keep: null });
    else if (this.depotId !== null && d.accept) {
      const p = s.placed.find((q) => q.id === this.depotId)!, keep = { ...p.conf?.keep, [d.accept]: nextKeep(Number(d.keep)) };
      if (e.type === "contextmenu") this.on.set(this.depotId, { keep: Object.fromEntries(Object.entries(keep).filter(([, n]) => n > 0)) });
      else {
        // the first click on "everything" keeps this item alone; the next ones add and take away
        const only = p.conf?.only, next = !only ? [d.accept] : only.includes(d.accept) ? only.filter((x) => x !== d.accept) : [...only, d.accept];
        this.on.set(this.depotId, { only: next.length ? next : null });
      }
    }
    else if (d.tab) {
      this.group = d.tab as Group;
      this.render(s);
    } else if (d.page) {
      this.page = d.page as "craft" | "self" | "tools";
      this.render(s);
    } else if (d.craft) this.on.craft(d.craft, times);
    else if (d.build) {
      this.close();
      this.on.build(d.build);
    } else if (d.path) {
      this.close();
      this.on.path();
    } else if (d.sort) this.on.sort();
    else if (this.depotId !== null && d.pour) this.on.deposit(this.depotId, d.pour, count(s.inventory, d.pour));
    else if (this.depotId !== null && d.empty) this.on.take(this.depotId, d.empty, s.placed.find((p) => p.id === this.depotId)?.store.find((x) => x.id === d.empty)?.n ?? 0);
    else if (this.depotId !== null && d.take) {
      const have = s.placed.find((p) => p.id === this.depotId)?.store.find((x) => x.id === d.take)?.n ?? 0;
      this.on.take(this.depotId, d.take, clickAmount(this.rules, d.take, have, times > 1));
    } else if (this.depotId !== null && d.deposit) this.on.deposit(this.depotId, d.deposit, clickAmount(this.rules, d.deposit, count(s.inventory, d.deposit), times > 1));
    b.blur(); // the keys stay the game's
  }
}
