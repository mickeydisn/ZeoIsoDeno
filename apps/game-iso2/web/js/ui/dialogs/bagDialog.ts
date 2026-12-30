/// <reference lib="dom" />
/**
 * "Sac": what the player carries on the left; on the right what can be made, the tools, and the player. A building
 * open beside it takes what is clicked in the bag. It shows and asks; the rules decide.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { count } from "@iso-engine/game/goods/inventory.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import { ownedTools } from "@iso-engine/game/land/terraform.ts";
import type { GameState, Recipe, Rules } from "@iso-engine/game/types.ts";
import { canMake, clickAmount, CRAFT_MANY, type Tab, TABS, tabOf, useCode } from "../../../../../../libs/web/gameUi/windows/bagLogic.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/play/screen/hudFace.ts";
import { toolLadder } from "../../../../../../libs/web/gameUi/pictures/toolLadder.ts";
import { itemPicture, missing, price, square, squares } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { button, choices, facts, note, say, stack, table, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { busy, morph } from "../shell/steady.ts";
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
    this.frames.open(ID, { title: this.say("ui_bag"), icon: "bag", size: "l", onClose: () => (this.key = "") });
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
    if (key === this.key || this.key && held) return;
    this.key = key;
    this.draw(s, frame, beside);
  }

  private draw(s: GameState, frame: Frame, beside: number | null): void {
    frame.say(`${s.inventory.slots.length} / ${s.inventory.size} places`);
    morph(frame.body, [h("div", { class: "bag" },
      stack(
        squares(s.inventory.slots.map((x) => this.square(s, x.id, x.n, beside)), { least: s.inventory.size, across: 8 }),
        this.about(s, beside),
        button({ text: this.say("ui_sort"), title: this.say("ui_sort_tip"), press: () => this.on.sort() }),
      ),
      stack(title("Fabriquer à la main"), this.pages(), h("div", { class: "ui-scroll bag-list", dataset: { part: this.page } }, this.right(s))),
    )]);
  }

  private square(s: GameState, id: string, n: number, beside: number | null): HTMLElement {
    return square({ id, title: nameOf(this.rules, id), n: n > 1 ? n : undefined, on: id === this.picked, data: { item: id }, press: (e) => {
      this.picked = id;
      if (beside !== null) this.on.deposit(beside, id, clickAmount(this.rules, id, count(s.inventory, id), e.shiftKey));
      this.again();
    } });
  }

  /** Under the bag: what the picked item is for. */
  private about(s: GameState, beside: number | null): HTMLElement {
    const id = this.picked && count(s.inventory, this.picked) ? this.picked : null;
    if (!id) return say([note(beside !== null ? "Touche un objet pour le mettre dans le bâtiment ouvert." : "Touche un objet pour voir à quoi il sert.")]);
    return say(`${nameOf(this.rules, id)} × ${count(s.inventory, id)}`, this.say(useCode(this.rules, id)), { picture: itemPicture(id) });
  }

  private pages(): HTMLElement {
    const list = [
      ...(["matter", "tools", "know"] as Tab[]).filter((t) => TABS.includes(t) && this.recipes(t).length).map((t) => ({ id: t as Page, label: this.say(`ui_tab_${t}`) })),
      { id: "ladder" as Page, label: "Améliorer" },
      { id: "self" as Page, label: this.say("ui_self") },
    ];
    return choices(list, this.page, (id) => {
      this.page = id;
      this.again();
    }, "page");
  }

  private recipes(tab: Tab): Recipe[] {
    return this.rules.recipes.filter((r) => tabOf(r, this.rules) === tab && (!r.needs || this.state!.unlocks.includes(r.needs)));
  }

  private right(s: GameState): HTMLElement {
    if (this.page === "ladder") return toolLadder(s, this.rules, (a) => this.on.act(a));
    if (this.page === "self") return this.self(s);
    return table("auto minmax(0, 1fr) auto auto auto", null, ...this.recipes(this.page).map((r) => this.recipe(s, r)));
  }

  private recipe(s: GameState, r: Recipe): HTMLElement {
    const tool = this.rules.items.find((i) => i.id === r.out.id)?.tool, owned = !!tool && s.tools.includes(r.out.id), n = canMake(s, r.in);
    const at = r.at !== "hand" ? this.rules.builds.find((b) => b.id === r.at)?.name ?? r.at : null;
    const why = owned ? "" : missing(s, this.rules, r.in);
    const make = (times: number) => button({ text: times === 1 ? "Faire" : `×${times}`, mini: true, kind: times === 1 && n ? "go" : undefined, title: `Faire ${times}`, off: n < times && (why || `Il en faut pour ${times}`), data: { craft: r.id }, press: () => this.on.craft(r.id, times) });
    return h("div", { dataset: { recipe: r.id } },
      itemPicture(r.out.id),
      h("span", {}, r.out.n > 1 ? `${r.name} × ${r.out.n}` : r.name, at ? h("small", {}, ` ${this.say("ui_at", { build: at })}`) : null),
      price(this.rules, r.in, { s }),
      owned ? h("span", { class: "ok" }, "Tu l'as") : make(1),
      owned || tool ? h("span", {}) : make(CRAFT_MANY));
  }

  private self(s: GameState): HTMLElement {
    const mine = ownedTools(s, this.rules);
    const sum = (r: Record<string, number>) => Object.values(r).reduce((n, x) => n + x, 0), minutes = Math.floor(s.time / 60);
    const line = (code: string, n: string | number): [string, string] => [this.say(code), typeof n === "number" ? n.toLocaleString("fr-FR") : n];
    return stack(
      say(this.say("ui_age_n", { n: s.age }), this.say("ui_folk", { n: s.citizens.length }), { picture: itemPicture("ui_player") }),
      mine.length ? title("Tes outils") : null,
      mine.length ? squares(mine.map((id) => square({ id, title: nameOf(this.rules, id) })), { across: "line" }) : null,
      title(this.say("ui_numbers")),
      facts([
        line("ui_n_time", minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`), line("ui_n_built", s.placed.filter((p) => p.built).length), line("ui_n_paths", Object.keys(s.paths).length),
        line("ui_n_made", sum(s.stats.produced)), line("ui_n_crafted", sum(s.stats.crafted)), line("ui_n_known", `${s.unlocks.length} / ${this.rules.unlocks.length}`),
      ]),
    );
  }

  private again(): void {
    this.key = "";
    // the press that asked for it is over
    setTimeout(() => this.state && this.render(this.state));
  }
}
