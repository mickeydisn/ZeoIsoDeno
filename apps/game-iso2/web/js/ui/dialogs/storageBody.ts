/// <reference lib="dom" />
/**
 * The inventory of a storage, in its window: the stacks given out and the pieces held, one row for each item it keeps
 * (stacks.ts) and the grid of the items known, to add one. Nothing moves on a click: a row keeps its place.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { keptOf } from "@iso-engine/game/conf.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { capacityOf } from "@iso-engine/game/levels.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { STORE_STACK, stacksTotal, stacksUsed, storeLines } from "@iso-engine/game/stacks.ts";
import type { Action, BuildDef, GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import { nextKeep } from "../../../../../../libs/web/gameUi/machine.ts";

/** The order the rows were first shown in, for each storage. */
const places = new Map<number, string[]>();

const picture = (id: string) => h("i", { class: "i2-store-pic", style: { "background-image": `url(${iconUrl(id)})` } });
const button = (cls: string, label: string, props: Record<string, unknown>, ...content: (HTMLElement | string)[]) =>
  h("button", { type: "button", class: cls, title: label, attrs: { "aria-label": label }, ...props }, ...content);

export function storageBody(s: GameState, rules: Rules, p: Placed, def: BuildDef, act: (a: Action) => void): HTMLElement {
  const stacks = p.conf?.stacks ?? {}, total = stacksTotal(def, p), used = stacksUsed(p), full = used >= total;
  const held = p.store.reduce((n, x) => n + x.n, 0), capacity = capacityOf(def, p);
  const set = (next: Record<string, number>) => act({ type: "configure", id: p.id, set: { stacks: next } });
  const change = (item: string, by: number) => {
    const { [item]: n = 0, ...others } = stacks;
    // the item keeps its place in the order of the choice
    set(n + by > 0 ? { ...stacks, [item]: n + by } : others);
  };
  const lines = storeLines(rules, p), before = places.get(p.id) ?? [];
  const order = [...before.filter((id) => lines.some((l) => l.item === id)), ...lines.map((l) => l.item).filter((id) => !before.includes(id))];
  places.set(p.id, order);
  const full_ = full ? "Toutes les piles sont données : retires-en une." : "";

  const row = (item: string) => {
    const { have, max } = lines.find((l) => l.item === item)!, n = stacks[item] ?? 0, name = nameOf(rules, item), bag = count(s.inventory, item);
    const amount = max ? `${have} / ${max}` : String(have), note = max === 0 ? "à retirer" : "";
    const keep = keptOf(p, item), kept = () => {
      const next = { ...p.conf?.keep, [item]: nextKeep(keep) };
      if (!next[item]) delete next[item];
      act({ type: "configure", id: p.id, set: { keep: next } });
    };
    return h("div", { class: `i2-store-row${max === 0 ? " out" : ""}`, dataset: { item } },
      button("i2-store-take", have ? `Prendre : ${name}` : name, { disabled: !have, dataset: { take: item } }, picture(item)),
      h("span", { class: "i2-store-name", title: note ? `${name} : ${note}` : name }, name),
      h("span", { class: "i2-store-count" }, amount),
      h("span", { class: "i2-store-bar" }, h("i", { style: { width: `${max ? Math.min(100, have / max * 100) : max === 0 && have ? 100 : 0}%` } })),
      button("i2-store-keep", `Les porteurs en laissent ${keep} : toucher pour changer`, { onclick: kept }, keep ? `garde ${keep}` : "garde"),
      button("i2-store-put", bag ? `Poser du sac : ${name} (${bag})` : `Rien dans le sac : ${name}`, { disabled: !bag || max === 0, dataset: { pour: item } }, "poser"),
      h("span", { class: "i2-store-step" },
        button("i2-store-less", n === 1 ? `Ne plus garder : ${name}` : `Une pile de moins : ${name}`, { disabled: !n, onclick: () => change(item, -1) }, "−"),
        h("b", { title: `Piles de ${STORE_STACK}` }, String(n)),
        button("i2-store-more", full_ || `Une pile de plus : ${name}`, { disabled: full, onclick: () => change(item, 1) }, "+")));
  };

  // the items known so far: made, carried, stored or already chosen
  const known = rules.items.filter((i) => !i.tool && (i.id in stacks || (s.stats.produced[i.id] ?? 0) > 0 || count(s.inventory, i.id) > 0 || s.placed.some((q) => q.store.some((x) => x.id === i.id))));
  const next = def.grows?.kinds.find((k) => k.gives?.capacity)?.gives?.capacity, more = next ? Math.floor(next / STORE_STACK) : 0;
  return h("div", { class: "i2-store" },
    h("div", { class: "i2-store-head" }, h("span", {}, `Piles ${used} / ${total}`), h("span", {}, `${held} / ${capacity} pièces`)),
    h("div", { class: "i2-store-fill", attrs: { role: "progressbar", "aria-label": "Réserve" } }, h("i", { style: { width: `${capacity ? Math.min(100, held / capacity * 100) : 0}%` } })),
    ...(more ? [h("p", { class: "i2-store-note" }, `La prochaine partie de réserve apporte +${more} pile${more > 1 ? "s" : ""}.`)] : []),
    ...order.map(row),
    h("p", { class: "i2-store-note" }, used ? full_ || "Elle ne prend que ce qui est choisi." : "Aucun choix : elle prend de tout. Touche un objet pour le choisir."),
    h("div", { class: "i2-store-add" }, ...known.map((i) => {
      const on = i.id in stacks, label = on ? `${i.name} : déjà choisi` : full_ || `Garder : ${i.name}`;
      return button(on ? "on" : "", label, { disabled: on || full, dataset: { add: i.id }, onclick: () => change(i.id, 1) }, picture(i.id));
    })));
}
