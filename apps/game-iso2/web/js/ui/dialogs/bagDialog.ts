/// <reference lib="dom" />
/**
 * "Sac": what the player carries on the left; on the right what can be made, the tools, and the player. A building
 * open beside it takes what is clicked in the bag. It shows and asks; the rules decide.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { ownedTools } from "@iso-engine/game/terraform.ts";
import type { GameState, Recipe, Rules } from "@iso-engine/game/types.ts";
import { clickAmount, type Tab, TABS, tabOf, useCode } from "../../../../../../libs/web/gameUi/bagLogic.ts";
import { canMake, CRAFT_MANY } from "../../../../../../libs/web/gameUi/bagWindow.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/hud.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import { toolLadder } from "../../../../../../libs/web/gameUi/toolLadder.ts";
import { icon, picture } from "../icons.ts";
import { missing, price } from "../strips/card.ts";
import { busy } from "../shell/steady.ts";
import type { Say } from "../types.ts";
import type { Frame, Frames } from "../windows/frames.ts";

type Page = Tab | "ladder" | "self";
const ID = "bag";

export class BagDialog {
  private page: Page = "matter";
  /** The item whose name and use are said under the bag. */
  private picked: string | null = null;
  private key = "";
  private state: GameState | null = null;

  /** `beside`: the building whose dialog is open, or null. */
  constructor(private frames: Frames, private rules: Rules, private say: Say, private on: HudHandlers, private beside: () => number | null) {}

  get isOpen(): boolean {
    return this.frames.has(ID);
  }

  open(page?: Page): void {
    if (page) this.page = page;
    const frame = this.frames.open(ID, { title: this.say("ui_bag"), icon: "bag", width: 724, height: 470, onClose: () => (this.key = "") });
    frame.body.classList.add("i2-bag");
    this.key = "";
    if (this.state) this.render(this.state);
  }
  close(): void {
    this.frames.close(ID);
  }

  render(s: GameState): void {
    this.state = s;
    const frame = this.frames.get(ID);
    if (!frame) return;
    const beside = this.beside(), key = JSON.stringify([s.inventory, s.tools, s.age, s.unlocks.length, this.page, this.picked, beside, s.placed.length, this.page === "self" ? Math.floor(s.time / 5) : 0]);
    const held = busy(frame.root);
    if (key === this.key || frame.root.querySelector("button:active") || this.key && held) return;
    this.key = key;
    this.draw(s, frame, beside);
  }

  private draw(s: GameState, frame: Frame, beside: number | null): void {
    const tops = [...frame.body.querySelectorAll(".i2-scroll")].map((e) => e.scrollTop);
    const full = s.inventory.slots.length;
    frame.extra.replaceChildren(h("span", { class: "i2-chip" }, `${full} / ${s.inventory.size}`), h("button", { type: "button", class: "i2-btn small", attrs: { title: this.say("ui_sort_tip") }, onclick: () => this.on.sort() }, this.say("ui_sort")));
    frame.body.replaceChildren(
      h("div", { class: "i2-pane" }, h("div", { class: "i2-scroll" }, h("div", { class: "i2-grid" }, ...Array.from({ length: s.inventory.size }, (_, i) => this.square(s, i, beside)))), this.about(s, beside)),
      h("div", { class: "i2-pane" }, this.pages(), h("div", { class: "i2-scroll" }, ...this.right(s))),
    );
    frame.body.querySelectorAll(".i2-scroll").forEach((e, i) => (e.scrollTop = tops[i] ?? 0));
  }

  private square(s: GameState, i: number, beside: number | null): HTMLElement {
    const stack = s.inventory.slots[i];
    if (!stack) return h("span", { class: "i2-square empty" });
    return h("button", { type: "button", class: `i2-square${stack.id === this.picked ? " on" : ""}`, dataset: { item: stack.id }, attrs: { title: nameOf(this.rules, stack.id) }, onclick: (e: MouseEvent) => {
      this.picked = stack.id;
      if (beside !== null) this.on.deposit(beside, stack.id, clickAmount(this.rules, stack.id, count(s.inventory, stack.id), e.shiftKey));
      this.again();
    } }, picture(iconUrl(stack.id)), stack.n > 1 ? h("b", {}, stack.n) : null);
  }

  /** The line under the bag: what the picked item is for. */
  private about(s: GameState, beside: number | null): HTMLElement {
    const id = this.picked && count(s.inventory, this.picked) ? this.picked : null;
    if (!id) return h("p", { class: "i2-about" }, beside !== null ? "Touche un objet pour le mettre dans le bâtiment ouvert." : "Touche un objet pour voir à quoi il sert.");
    return h("p", { class: "i2-about" }, picture(iconUrl(id)), h("span", {}, h("b", {}, `${nameOf(this.rules, id)} × ${count(s.inventory, id)}`), this.say(useCode(this.rules, id))));
  }

  private pages(): HTMLElement {
    const page = (id: Page, text: string) => h("button", { type: "button", class: this.page === id ? "on" : "", dataset: { page: id }, onclick: () => {
      this.page = id;
      this.again();
    } }, text);
    return h("div", { class: "i2-pages" }, ...(["matter", "tools", "know"] as Tab[]).filter((t) => TABS.includes(t) && this.recipes(t).length).map((t) => page(t, this.say(`ui_tab_${t}`))), page("ladder", "Améliorer"), page("self", this.say("ui_self")));
  }

  private recipes(tab: Tab): Recipe[] {
    return this.rules.recipes.filter((r) => tabOf(r, this.rules) === tab && (!r.needs || this.state!.unlocks.includes(r.needs)));
  }

  private right(s: GameState): HTMLElement[] {
    if (this.page === "ladder") {
      const box = h("div", { class: "iso-skin i2-ladder" }, toolLadder(s, this.rules, (a) => this.on.act(a)));
      return [box];
    }
    if (this.page === "self") return this.self(s);
    return [h("div", { class: "i2-recipes" }, ...this.recipes(this.page).map((r) => this.recipe(s, r)))];
  }

  private recipe(s: GameState, r: Recipe): HTMLElement {
    const owned = !!this.rules.items.find((i) => i.id === r.out.id)?.tool && s.tools.includes(r.out.id), n = canMake(s, r.in);
    const table = r.at !== "hand" ? this.rules.builds.find((b) => b.id === r.at)?.name ?? r.at : null;
    const why = owned ? "" : missing(s, this.rules, r.in);
    const make = (times: number) => h("button", { type: "button", class: `i2-btn small${times === 1 ? " primary" : ""}`, dataset: { craft: r.id }, disabled: n < times, attrs: { title: n < times ? why || `Il en faut pour ${times}` : `Faire ${times}` }, onclick: () => this.on.craft(r.id, times) }, times === 1 ? "Faire" : `×${times}`);
    return h("div", { class: `i2-recipe${owned ? " owned" : n ? "" : " short"}`, dataset: { recipe: r.id } },
      picture(iconUrl(r.out.id)),
      h("div", { class: "i2-recipe-text" }, h("b", {}, r.out.n > 1 ? `${r.name} × ${r.out.n}` : r.name), price(s, this.rules, r.in), table ? h("small", {}, this.say("ui_at", { build: table })) : null),
      owned ? h("span", { class: "i2-have" }, icon("check"), "Tu l'as") : h("div", { class: "i2-recipe-do" }, make(1), this.rules.items.find((i) => i.id === r.out.id)?.tool ? null : make(CRAFT_MANY)));
  }

  private self(s: GameState): HTMLElement[] {
    const mine = ownedTools(s, this.rules);
    const sum = (r: Record<string, number>) => Object.values(r).reduce((n, x) => n + x, 0), minutes = Math.floor(s.time / 60);
    const row = (code: string, n: string | number) => h("div", { class: "i2-stat" }, h("span", {}, this.say(code)), h("b", {}, typeof n === "number" ? n.toLocaleString("fr-FR") : n));
    return [
      h("div", { class: "i2-self" }, picture(iconUrl("ui_player")), h("div", {}, h("b", {}, this.say("ui_age_n", { n: s.age })), h("small", {}, this.say("ui_folk", { n: s.citizens.length })))),
      ...(mine.length ? [h("h3", {}, "Tes outils"), h("div", { class: "i2-grid" }, ...mine.map((id) => h("span", { class: "i2-square", attrs: { title: nameOf(this.rules, id) } }, picture(iconUrl(id)))))] : []),
      h("h3", {}, this.say("ui_numbers")),
      row("ui_n_time", minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`), row("ui_n_built", s.placed.filter((p) => p.built).length), row("ui_n_paths", Object.keys(s.paths).length),
      row("ui_n_made", sum(s.stats.produced)), row("ui_n_crafted", sum(s.stats.crafted)), row("ui_n_known", `${s.unlocks.length} / ${this.rules.unlocks.length}`),
    ];
  }

  private again(): void {
    this.key = "";
    // the press that asked for it is over
    setTimeout(() => this.state && this.render(this.state));
  }
}
