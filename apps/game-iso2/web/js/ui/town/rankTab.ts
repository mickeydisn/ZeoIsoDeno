/// <reference lib="dom" />
/** The tab "Rang": the ranks, what the next one asks and gives, the order of the city and the feast. */
import { h } from "../../../../../../libs/web/dom.ts";
import { picturesOf } from "../../../../../../libs/web/gameUi/build/askPictures.ts";
import { feteRows } from "../../../../../../libs/web/gameUi/build/sendPeople.ts";
import { square, squares } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { picture } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { bar, button, cols, note, row, say, stack, title, well } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { itemName, Keeper, type Town } from "./common.ts";
import { rankView } from "./model.ts";
import type { TownTabDef } from "./tabs.ts";

export function rankTab(town: Town): TownTabDef {
  const keeper = new Keeper(), root = stack();

  function order(o: NonNullable<ReturnType<typeof rankView>["order"]>): HTMLElement[] {
    const { rules } = town.host();
    const give = (yes: boolean) => () => {
      town.host().act({ type: "city", give: yes });
      town.again();
    };
    const want = itemName(rules, o.want.id), got = itemName(rules, o.give.id);
    return [
      title("La ville demande"),
      well(row(
        squares([square({ id: o.want.id, title: `${want} : ${o.have} sur ${o.want.n}`, n: `${o.have}/${o.want.n}`, cls: o.have < o.want.n ? "short" : "" })], { across: "line" }),
        h("span", { class: "dim" }, "donne"),
        squares([square({ id: o.give.id, title: `${o.give.n} ${got}`, n: o.give.n })], { across: "line" }),
        button({ text: "Donner", kind: "go", off: o.have < o.want.n && `il manque ${o.want.n - o.have} ${want}`, data: { k: "give" }, press: give(true) }),
        button({ text: "Non", data: { k: "refuse" }, press: give(false) }))),
    ];
  }

  function draw(): void {
    const { state: s, rules } = town.host(), r = rankView(s, rules), fete = feteRows(town.host());
    keeper.part(root, [r, fete.map((e) => e.textContent)], () => [
      cols(r.ladder.length, ...r.ladder.map((l, i) => h("div", { class: `ui-well town-rank${i + 1 === r.rank ? " here" : ""}` },
        h("b", { class: l.done ? "ok" : "dim" }, l.name), h("small", {}, i + 1 === r.rank ? "toi" : `âge ${l.age}`)))),
      title(r.next ? `Pour devenir ${r.next.name}` : "Ta ville est une capitale !"),
      r.next?.waitAge ? note(r.next.waitAge, "gold") : null,
      ...r.asks.map((a) => say([h("b", {}, a.ask.text), bar(a.need ? a.have / a.need : 1, a.ask.text)], "", {
        picture: row(...picturesOf(rules, a.ask).map((url) => picture(url))),
        actions: [h("b", { class: a.have >= a.need ? "ok" : "" }, a.have >= a.need ? "fait" : `${a.have} / ${a.need}`)],
      })),
      r.hint ? note(r.hint) : null,
      r.hut ? button({ text: "Poser une hutte", kind: "go", data: { k: "hut" }, press: () => town.build(r.hut!) }) : null,
      ...(r.next ? [title("Tu gagneras"), well(h("div", {}, `${r.next.gives}.`), ...r.next.gains.map((g) => h("div", { class: "dim" }, `+ ${g}`)))] : []),
      ...(r.gives ? [title("Ton rang donne"), well(`${r.gives}.`)] : []),
      ...(r.order ? order(r.order) : []),
      ...(fete.length ? [title("La fête"), ...fete] : []),
    ]);
  }

  return { id: "rang", label: "Rang", body: () => (draw(), [root]) };
}
