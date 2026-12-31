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
import { canMake, CRAFT_MANY, type Tab, TABS, tabOf, useCode } from "../../../../../../libs/web/gameUi/windows/bagLogic.ts";
import type { HudHandlers } from "../../../../../../libs/web/gameUi/play/screen/hudFace.ts";
import { found } from "../../../../../../libs/web/gameUi/research/mapOver.ts";
import { toolLadder } from "../../../../../../libs/web/gameUi/pictures/toolLadder.ts";
import { HINT, itemPicture, missing, price, square, squares } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { destination, idsOf, tooFar } from "../../../../../../libs/web/gameUi/windows/moveGoods.ts";
import { button, choices, facts, fold, note, say, stack, table, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { busy, morph } from "../shell/steady.ts";
import type { Say } from "../types.ts";
import type { Frame, Frames } from "../shell/frames.ts";

type Page = Tab | "ladder" | "self";
const ID = "bag";
/** The words for a place where things are made; a place not listed is said by its name. */
const AT: Record<string, string> = { hand: "À la main", slab: "Sur une pierre plate", hearth: "Au foyer" };

export class BagDialog {
  private page: Page = "matter";
  /** The item whose name and use are said under the bag. */
  private picked: string | null = null;
  private key = "";
  private state: GameState | null = null;
  /** The folds the player opened, "page:place". */
  private unfolded = new Set<string>();

  /** `beside`: the building whose dialog is open, or null. */
  constructor(private frames: Frames, private rules: Rules, private say: Say, private on: HudHandlers, private beside: () => number | null) {}

  get isOpen(): boolean {
    return this.frames.has(ID);
  }

  open(page?: Page): void {
    if (page) {
      this.page = page;
      // sent here for something: nothing of the page is folded
      if (page !== "ladder" && page !== "self") for (const r of this.rules.recipes) if (tabOf(r, this.rules) === page) this.unfolded.add(`${page}:${r.at}`);
    }
    this.frames.open(ID, { title: "Ton sac", icon: "bag", size: "l", onClose: () => (this.key = "") });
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
    const beside = this.beside(), key = JSON.stringify([s.inventory, s.tools, s.age, s.unlocks.length, this.page, this.picked, beside, s.placed.length, this.page === "self" ? Math.floor(s.time / 5) : 0, beside === null ? 0 : [tooFar(s, this.rules, beside), Math.floor(s.time / 3)]]);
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
      stack(this.pages(), h("div", { class: "ui-scroll bag-list", dataset: { part: this.page } }, this.right(s))),
    )]);
  }

  private square(s: GameState, id: string, n: number, beside: number | null): HTMLElement {
    // what the building beside does not take is dimmed before the click, with the reason
    const why = beside === null ? "" : destination(s, this.rules, idsOf(s, beside), id).why;
    // the move itself is made for every square of the windows (windows/moveGoods.ts)
    return square({ id, title: why ? `${nameOf(this.rules, id)}\n${why}` : nameOf(this.rules, id), cls: why ? "off" : undefined, n: n > 1 ? n : undefined, on: id === this.picked, move: "bag", hint: beside === null ? "Glisse-le sur un bâtiment pour l'y mettre" : why ? "" : HINT, data: { item: id }, press: () => {
      this.picked = id;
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
      ...(["matter", "tools", "know"] as Tab[]).filter((t) => TABS.includes(t) && this.recipes(t).length).map((t) => ({ id: t as Page, label: t === "know" ? "Fioles" : this.say(`ui_tab_${t}`) })),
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
    return this.places(s, this.page);
  }

  /** The recipes by place, by hand first. What needs nothing built or is held is shown; the rest is folded. */
  private places(s: GameState, page: Tab): HTMLElement {
    const list = this.recipes(page), at = [...new Set(list.map((r) => r.at))].sort((a, b) => Number(b === "hand") - Number(a === "hand"));
    const rows = (of: Recipe[]) => table("auto minmax(0, 1fr) auto auto auto", null, ...of.map((r) => this.recipe(s, r)));
    return stack(...at.flatMap((place) => {
      const here = list.filter((r) => r.at === place);
      // by hand is always in sight: the first thing asked of a new player is there
      const shown = here.filter((r) => !s.tools.includes(r.out.id) && (place === "hand" || canMake(s, r.in) > 0));
      const rest = here.filter((r) => !shown.includes(r)), id = `${page}:${place}`, open = this.unfolded.has(id);
      const name = AT[place] ?? this.rules.builds.find((b) => b.id === place)?.name ?? place;
      const flip = () => {
        if (!this.unfolded.delete(id)) this.unfolded.add(id);
        this.again();
      };
      return [
        title(name),
        shown.length ? rows(shown) : null,
        rest.length ? fold(open, `${name} : le reste, ${rest.length}`, flip, h("span", { class: "ui-grow dim" }, `Le reste · ${rest.length}`)) : null,
        open && rest.length ? rows(rest) : null,
      ].filter((x) => !!x);
    }));
  }

  private recipe(s: GameState, r: Recipe): HTMLElement {
    const tool = this.rules.items.find((i) => i.id === r.out.id)?.tool, owned = !!tool && s.tools.includes(r.out.id), n = canMake(s, r.in);
    const why = owned ? "" : missing(s, this.rules, r.in);
    const make = (times: number) => {
      // Shift on « Faire »: all the bag pays for; a tool is made once
      const all = times === 1 && !tool;
      return button({ text: times === 1 ? "Faire" : `×${times}`, mini: true, kind: times === 1 && n ? "go" : undefined, title: all ? "Faire 1 · Maj : le plus possible" : `Faire ${times}`, off: n < times && (why || `Il en faut pour ${times}`), data: times === 1 ? { craft: r.id } : { craft: r.id, many: "1" }, press: (e) => this.on.craft(r.id, all && e.shiftKey ? n : times) });
    };
    return h("div", { dataset: { recipe: r.id } },
      itemPicture(r.out.id),
      h("span", {}, r.out.n > 1 ? `${r.name} × ${r.out.n}` : r.name),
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
        line("ui_n_made", sum(s.stats.produced)), line("ui_n_crafted", sum(s.stats.crafted)), line("ui_n_known", found(this.rules, s).join(" / ")),
      ]),
    );
  }

  private again(): void {
    this.key = "";
    // the press that asked for it is over
    setTimeout(() => this.state && this.render(this.state));
  }
}
