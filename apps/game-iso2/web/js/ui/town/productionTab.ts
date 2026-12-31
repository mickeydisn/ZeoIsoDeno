/// <reference lib="dom" />
/** The tab "Production": every good of the town, what it makes and takes, and who does it for the good picked. */
import { h } from "../../../../../../libs/web/dom.ts";
import { buildIconUrl } from "../../../../../../libs/web/gameUi/pictures/buildIcons.ts";
import { itemPicture } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { picture } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { SEND_LABEL } from "../../../../../../libs/web/gameUi/messages/troubles.ts";
import { bareButton, button, choices, cols, note, row, say, stack, table, textField, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { dress, Keeper, num, signed, type Town, write } from "./common.ts";
import { filterGoods, type Good, type GoodFilter, goodsOf, type Place, stoppedRelays } from "./model.ts";
import type { TownTabDef } from "./tabs.ts";

const FAMILIES: [string, string][] = [["look", "Biens à voir"], ["all", "Tout"], ["post", "Récolté"], ["workshop", "Fabriqué"]];
const COLS = "calc(22 * var(--u)) minmax(0, 1.2fr) repeat(3, calc(38 * var(--u))) calc(76 * var(--u)) minmax(0, 1fr)";

interface Line {
  root: HTMLElement;
  why: HTMLElement;
  made: HTMLElement;
  used: HTMLElement;
  balance: HTMLElement;
  stock: HTMLElement;
}

export function productionTab(town: Town): TownTabDef {
  const keeper = new Keeper(), rows = new Map<string, Line>(), cycle = new Map<string, number>();
  const filter: GoodFilter = { family: "all", age: 0, search: "" };
  let selected = "";
  const search = textField({ type: "search", attrs: { placeholder: "Chercher", "aria-label": "Chercher un bien" }, oninput: () => (filter.search = search.value, draw(true)) });
  const chips = h("div", { class: "ui-row wrap" }), tools = h("div", { class: "ui-row wrap" }, search, chips);
  const relays = stack(), empty = h("p", { class: "dim", hidden: true });
  const head = table(COLS, ["", "Bien", "Fait", "Pris", "Reste", "Stock", "État"]);
  const list = h("div", { class: "ui-table ui-scroll town-goods", style: { "--cols": COLS } });
  const who = stack(), root = stack(tools, relays, head, list, empty, who);
  const pickFilter = (set: Partial<GoodFilter>) => (Object.assign(filter, set), draw(true));

  function writeRow(g: Good): void {
    let r = rows.get(g.item);
    if (!r) {
      const why = h("span", {}), made = h("span", { class: "end dim" }), used = h("span", { class: "end dim" }), balance = h("b", {}), stock = h("span", {});
      const line = bareButton({ dataset: { k: `good:${g.item}`, good: g.item, item: g.item }, onclick: () => (selected = selected === g.item ? "" : g.item, draw()) },
        itemPicture(g.item), h("span", { class: "ui-cut" }, g.name), made, used, balance, stock, why);
      rows.set(g.item, r = { root: line, why, made, used, balance, stock });
    }
    dress(r.root, g.item === selected ? "on" : "");
    write(r.made, g.made ? num(g.made) : "–");
    write(r.used, g.used ? num(g.used) : "–");
    write(r.balance, g.made || g.used ? signed(g.balance) : "–");
    dress(r.balance, `end ${g.balance > 0 ? "ok" : g.balance < 0 ? "bad" : "dim"}`);
    write(r.stock, g.cap ? `${g.held} / ${g.cap}` : String(g.stock));
    // full is a stop, not a success: another colour
    dress(r.stock, `end${g.cap && g.held >= g.cap ? " gold" : ""}`);
    r.stock.title = g.cap && g.stock > g.held ? `+${g.stock - g.held} hors réserve` : "";
    const word = g.why || (g.state === "falling" ? "Le stock baisse" : g.state === "ok" ? "Tout va bien" : "Ne bouge pas");
    write(r.why, word);
    r.why.title = word;
    dress(r.why, `${g.state === "stopped" ? "bad" : g.state === "falling" ? "gold" : "dim"}`);
  }

  /** Who makes the good picked, who uses it, and what would start it again. */
  function drawWho(g: Good | undefined): void {
    keeper.part(who, g ? [g.item, g.repair?.label, g.send, g.makers.map((p) => [p.def.id, p.ids, p.stopped, p.word]), g.users.map((p) => [p.def.id, p.ids, p.stopped, p.word])] : "", () => {
      if (!g) return [note("Choisis un bien pour voir qui le fait et qui le prend.")];
      const side = (name: string, places: Place[], none: string, key: string) => stack(title(name),
        ...(places.length ? places.map((p) => say(p.ids.length > 1 ? `${p.def.name} ×${p.ids.length}` : p.def.name, p.stopped > 1 ? `${p.stopped} arrêtés. ${p.word}` : p.word, {
          picture: picture(buildIconUrl(p.def)),
          actions: [button({ text: "Y aller", mini: true, data: { k: `${key}:${p.def.id}` }, press: () => {
            const i = cycle.get(`${key}:${p.def.id}`) ?? 0;
            cycle.set(`${key}:${p.def.id}`, i + 1);
            town.lookAt(p.ids[i % p.ids.length]);
          } })],
        })) : [note(none)]));
      return [
        h("div", { class: "town-who" }, row(
          g.send ? button({ text: SEND_LABEL, kind: "go", data: { fix: g.item, k: `fix:${g.item}` }, press: () => town.hooks.send(g.send!) })
            : g.repair ? button({ text: g.repair.label, kind: "go", data: { fix: g.item, k: `fix:${g.item}` }, press: () => town.repair(g.repair!) }) : null,
          button({ text: "Épingler à l'écran", data: { k: "pin" }, press: () => town.hooks.pin(g.item, g.name) })),
          cols(2, side(`Qui fait : ${g.name}`, g.makers, "Personne ici.", "made"), side("Qui en prend", g.users, "Aucun atelier.", "used"))),
      ];
    });
  }

  function draw(sort = false): void {
    const { state: s, rules } = town.host(), all = goodsOf(s, rules, town.hooks.say), goods = filterGoods(all, filter);
    const ages = [...new Set(all.map((g) => g.age))].sort((a, b) => a - b);
    if (filter.age && !ages.includes(filter.age)) filter.age = 0;
    const bad = all.filter((g) => g.state === "stopped" || g.state === "falling").length;
    keeper.part(chips, [filter.family, filter.age, ages, bad], () => [
      choices(FAMILIES.map(([id, label]) => ({ id: `family:${id}`, label: id === "look" && bad ? `${label} ${bad}` : label })), `family:${filter.family}`, (id) => pickFilter({ family: id.slice(7) }), "k"),
      ...(ages.length > 1 ? [choices(ages.map((a) => ({ id: `age:${a}`, label: `Âge ${a}` })), filter.age ? `age:${filter.age}` : null, (id) => pickFilter({ age: `age:${filter.age}` === id ? 0 : Number(id.slice(4)) }), "k")] : []),
      note("par minute"),
    ]);
    const stopped = stoppedRelays(s, rules, town.hooks.say);
    keeper.part(relays, stopped, () => stopped.map((r) => say(r.name, r.why, {
      actions: [button({ text: r.nobody ? SEND_LABEL : r.repair?.label ?? "Voir", mini: true, kind: r.nobody || r.repair ? "go" : undefined, data: { k: `relay:${r.id}` }, press: () => r.nobody ? town.hooks.send([r.id]) : r.repair ? town.repair(r.repair) : town.lookAt(r.id) })],
    })));
    for (const g of goods) writeRow(g);
    const wanted = goods.map((g) => rows.get(g.item)!.root), there = [...list.children] as HTMLElement[];
    const same = there.length === wanted.length && there.every((e) => wanted.includes(e));
    // a line never moves under the mouse, nor the one that has the keyboard: it is sorted again when they leave
    const active = globalThis.document.activeElement;
    const busy = !!list.matches?.(":hover") || (!!active && list.contains(active));
    if (sort || !same || (!busy && there.some((e, i) => e !== wanted[i]))) {
      const kept = !sort && busy ? [...there.filter((e) => wanted.includes(e)), ...wanted.filter((e) => !there.includes(e))] : wanted;
      const top = list.scrollTop;
      list.replaceChildren(...kept);
      list.scrollTop = sort ? 0 : top;
    }
    empty.hidden = !!goods.length;
    write(empty, all.length ? "Aucun bien ne correspond." : "Rien ne tourne encore. Pose un poste près du camp.");
    drawWho(all.find((g) => g.item === selected));
  }

  return { id: "production", label: "Production", body: () => (draw(), [root]) };
}
