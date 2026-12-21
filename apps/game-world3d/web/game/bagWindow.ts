/// <reference lib="dom" />
/**
 * La grande fenêtre du sac (touche E, loin d'un chantier) : deux moitiés.
 * À gauche, le sac (cases, quantités, survol = nom et à quoi ça sert) et, si une réserve est ouverte,
 * son contenu à côté. À droite, la fabrication rangée en onglets (Outils, Matières, Savoir).
 * Elle montre et demande : les actions partent par `on`, c'est le moteur qui décide.
 * Les textes viennent des règles. Tout est écrit à 14 pixels au moins.
 */
import { h } from "../../../../libs/web/dom.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { researchStatus } from "@iso-engine/game/state.ts";
import type { GameState, Recipe, Rules } from "@iso-engine/game/types.ts";
import { clickAmount, type Tab, TABS, tabOf, useCode } from "./bagLogic.ts";
import { colorOf, iconUrl } from "./icons.ts";

type Say = (code: string, vars?: Record<string, string | number>) => string;

export interface BagHandlers {
  craft(recipe: string, n: number): void;
  research(id: string): void;
  take(id: number, item: string, n: number): void;
  deposit(id: number, item: string, n: number): void;
  sort(): void;
  newGame(): void;
}

/** Le nombre de fabrications lancées par Maj + clic. */
export const CRAFT_MANY = 5;

export class BagWindow {
  readonly root = h("div", { class: "jeu-bag", hidden: true });
  private left = h("div", { class: "half left" });
  private right = h("div", { class: "half right" });
  private info = h("div", { class: "info-box" });
  private tab: Tab = "tools";
  private depotId: number | null = null;
  private confirming = false;
  private key = "";
  private state: GameState | null = null;

  constructor(private rules: Rules, private say: Say, private on: BagHandlers) {
    this.root.append(this.left, this.right);
    this.root.addEventListener("click", (e) => this.click(e as MouseEvent));
    this.root.addEventListener("mouseover", (e) => this.hover(e.target as HTMLElement));
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  /** Ouvre la fenêtre ; avec `depot`, le contenu de cette réserve s'affiche à côté du sac. */
  open(depot: number | null = null): void {
    this.depotId = depot;
    this.root.hidden = false;
    this.key = "";
    this.tellDefault();
    if (this.state) this.render(this.state);
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  close(): void {
    this.root.hidden = true;
    this.depotId = null;
    this.confirming = false;
  }

  /** Redessine ce qui a changé (presque rien si rien n'a changé). */
  render(s: GameState): void {
    this.state = s;
    if (!this.isOpen) return;
    const depot = this.depotId === null ? null : s.placed.find((p) => p.id === this.depotId) ?? null;
    if (this.depotId !== null && !depot) return this.close(); // la réserve a été reprise
    const key = JSON.stringify([s.inventory, s.tools, s.queue.map((j) => j.recipe), s.research, s.unlocks, depot?.store, this.tab, this.confirming]);
    if (key === this.key) return;
    this.key = key;
    this.drawLeft(s, depot?.store ?? null);
    this.drawRight(s);
  }

  // ---------- à gauche : le sac et la réserve ----------

  private cell(item: string, n: number | null, data: Record<string, string> = {}): HTMLElement {
    return h("button", { type: "button", class: "cell", dataset: { item, ...data }, style: { "--c": colorOf(item) } },
      h("i", { style: { "background-image": `url(${iconUrl(item)})` } }), n !== null && n > 1 ? h("b", {}, n) : null);
  }

  private drawLeft(s: GameState, store: { id: string; n: number }[] | null): void {
    const say = this.say, def = this.depotId === null ? null : this.rules.builds.find((b) => b.id === s.placed.find((p) => p.id === this.depotId)?.build);
    const slots = Array.from({ length: s.inventory.size }, (_, i) => s.inventory.slots[i]);
    const act = store ? "deposit" : "";
    const bag = h("div", { class: "col" },
      h("div", { class: "head" }, h("h2", {}, say("ui_bag")), h("span", { class: "small" }, say("ui_bag_count", { n: s.inventory.slots.length, size: s.inventory.size })),
        h("button", { type: "button", dataset: { sort: "1" }, title: say("ui_sort_tip") }, say("ui_sort"))),
      h("div", { class: "grid" }, ...slots.map((st) => st ? this.cell(st.id, st.n, act ? { [act]: st.id } : {}) : h("div", { class: "cell empty" }))),
      s.tools.length ? h("div", { class: "tools" }, h("span", { class: "small" }, say("ui_tools")), ...s.tools.map((t) => this.cell(t, null))) : null,
    );
    const kids: (HTMLElement | null)[] = [bag];
    if (store && def) {
      kids.push(h("div", { class: "col depot" },
        h("div", { class: "head" }, h("h2", {}, `${def.name} : ${store.reduce((n, x) => n + x.n, 0)} / ${def.capacity ?? 0}`)),
        store.length
          ? h("div", { class: "grid" }, ...store.map((x) => this.cell(x.id, x.n, { take: x.id })))
          : h("em", {}, say("ui_empty")),
        h("p", { class: "small" }, say("ui_depot_hint"))));
    }
    this.left.replaceChildren(h("div", { class: "cols" }, ...kids), this.info, this.confirming
      ? h("div", { class: "confirm" }, h("p", {}, say("ui_confirm")), h("button", { type: "button", class: "danger", dataset: { yes: "1" } }, say("ui_yes")), h("button", { type: "button", dataset: { no: "1" } }, say("ui_no")))
      : h("div", { class: "foot" }, h("button", { type: "button", dataset: { ask: "1" } }, say("ui_new_game"))));
  }

  private tellDefault(): void {
    this.info.textContent = this.say("ui_bag_hint");
  }

  /** Le survol d'une case : le nom de l'objet et à quoi il sert. */
  private hover(t: HTMLElement): void {
    const c = t.closest<HTMLElement>("[data-item]");
    if (!c?.dataset.item) return;
    this.info.replaceChildren(h("b", {}, nameOf(this.rules, c.dataset.item)), h("span", {}, this.say(useCode(this.rules, c.dataset.item))));
  }

  // ---------- à droite : la fabrication ----------

  private drawRight(s: GameState): void {
    const say = this.say;
    const recipes = this.rules.recipes.filter((r) => tabOf(r, this.rules) === this.tab);
    const row = (r: Recipe) => {
      const owned = this.rules.items.find((i) => i.id === r.out.id)?.tool && s.tools.includes(r.out.id);
      const table = r.at !== "hand" ? this.rules.builds.find((b) => b.id === r.at)?.name ?? r.at : null;
      return h("div", { class: `recipe${owned ? " done" : ""}` },
        this.cell(r.out.id, r.out.n),
        h("div", { class: "text" }, h("b", {}, r.name),
          h("div", { class: "cost" }, ...this.cost(s, r.in)), table ? h("small", {}, say("ui_at", { build: table })) : null),
        h("button", { type: "button", dataset: { craft: r.id }, disabled: !!owned }, say("ui_make")));
    };
    const research = this.tab === "know" ? this.rules.unlocks.map((u) => {
      const known = s.unlocks.includes(u.id), run = s.research?.unlock === u.id ? researchStatus(s, this.rules) : null;
      return h("div", { class: `recipe research${known ? " done" : ""}` },
        h("div", { class: "text" }, h("b", {}, u.name), h("small", {}, u.text),
          h("div", { class: "cost" }, ...(run ? [run.waiting ? say(run.waiting.code, run.waiting.vars) : `${run.fed} / ${run.need}`] : known ? [] : this.cost(s, u.cost)))),
        h("button", { type: "button", dataset: { research: u.id }, disabled: known || !!s.research }, say(known ? "ui_known" : "ui_start")));
    }) : [];
    const job = (j: GameState["queue"][number]) => this.rules.recipes.find((r) => r.id === j.recipe)?.name ?? j.recipe;
    this.right.replaceChildren(
      h("div", { class: "head" }, h("h2", {}, say("ui_craft")), h("button", { type: "button", class: "x", dataset: { close: "1" }, attrs: { "aria-label": say("ui_close") } }, "✕")),
      h("div", { class: "tabs" }, ...TABS.map((t) => h("button", { type: "button", class: this.tab === t ? "on" : "", dataset: { tab: t } }, say(`ui_tab_${t}`)))),
      h("p", { class: "small" }, say("ui_craft_hint", { n: CRAFT_MANY })),
      ...recipes.map(row),
      ...research,
      ...(s.queue.length ? [h("p", { class: "small" }, `${say("ui_queue")} : ${s.queue.map(job).join(", ")}`)] : []),
    );
  }

  private cost(s: GameState, list: { id: string; n: number }[]): HTMLElement[] {
    return list.map((st) => {
      const have = count(s.inventory, st.id);
      return h("span", { class: have >= st.n ? "ok" : "no", title: nameOf(this.rules, st.id) }, h("i", { style: { "background-image": `url(${iconUrl(st.id)})` } }), `${have} / ${st.n}`);
    });
  }

  // ---------- les clics ----------

  private click(e: MouseEvent): void {
    const b = (e.target as HTMLElement).closest<HTMLElement>("button");
    const s = this.state;
    if (!b || !s) return;
    const d = b.dataset;
    if (d.close) this.close();
    else if (d.tab) {
      this.tab = d.tab as Tab;
      this.render(s);
    } else if (d.craft) this.on.craft(d.craft, e.shiftKey ? CRAFT_MANY : 1);
    else if (d.research) this.on.research(d.research);
    else if (d.sort) this.on.sort();
    else if (d.ask || d.no) {
      this.confirming = !!d.ask;
      this.render(s);
    } else if (d.yes) {
      this.confirming = false;
      this.on.newGame();
    } else if (this.depotId !== null && d.take) {
      const have = s.placed.find((p) => p.id === this.depotId)?.store.find((x) => x.id === d.take)?.n ?? 0;
      this.on.take(this.depotId, d.take, clickAmount(this.rules, d.take, have, e.shiftKey));
    } else if (this.depotId !== null && d.deposit) this.on.deposit(this.depotId, d.deposit, clickAmount(this.rules, d.deposit, count(s.inventory, d.deposit), e.shiftKey));
    b.blur(); // les touches restent au jeu
  }
}
