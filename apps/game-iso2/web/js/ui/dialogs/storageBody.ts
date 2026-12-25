/// <reference lib="dom" />
/**
 * The inventory of a storage, in its window: the stacks given out (by age of places, and its carriers) and the pieces held, one row for each item it keeps
 * (stacks.ts) and the grid of the items known, to add one. Nothing moves on a click: a row keeps its place.
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { keptOf } from "@iso-engine/game/conf.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { capacityOf } from "@iso-engine/game/levels.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { holdsAge, overAge, STORE_STACK, stackSorts, stacksTotal, stacksUsed, storeLines } from "@iso-engine/game/stacks.ts";
import type { Action, BuildDef, GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { iconUrl } from "../../../../../../libs/web/gameUi/icons.ts";
import { nextKeep } from "../../../../../../libs/web/gameUi/machine.ts";

/** The order the rows were first shown in, for each storage. */
const places = new Map<number, string[]>();

const picture = (id: string) => h("i", { class: "i2-store-pic", style: { "background-image": `url(${iconUrl(id)})` } });
const button = (cls: string, label: string, props: Record<string, unknown>, ...content: (HTMLElement | string)[]) =>
  h("button", { type: "button", class: cls, title: label, attrs: { "aria-label": label }, ...props }, ...content);

/** The carriers of the relays of a growing storage, at work / places; none: no line. */
function carriers(s: GameState, p: Placed): HTMLElement[] {
  const relays = s.placed.filter((q) => q.part?.of === p.id && q.part.porters !== undefined);
  const places = relays.reduce((n, q) => n + q.part!.porters!, 0);
  const at = relays.reduce((n, q) => n + s.citizens.filter((z) => z.job === q.id && !z.stuck).length, 0);
  // the people are set in the row of the relay, below
  return places ? [h("div", { class: "i2-store-head" }, h("span", {}, `Porteurs : ${at} / ${places}`))] : [];
}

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
  /** Why one more stack of this item cannot be given; empty: it can. */
  const no = (item: string) => {
    if (full) return "Toutes les piles sont données : retires-en une.";
    const aged = overAge(rules, p, { ...stacks, [item]: (stacks[item] ?? 0) + 1 });
    return aged ? `Plus de place pour l'âge ${aged.over + 1}` : "";
  };
  const sorts = stackSorts(rules, p);
  const heads = sorts.map((x) => x.age === Infinity ? `Piles ${x.used} / ${x.total}` : `Âge ${x.age} : ${x.used} / ${x.total} piles`);

  const row = (item: string) => {
    const { have, max } = lines.find((l) => l.item === item)!, n = stacks[item] ?? 0, name = nameOf(rules, item), bag = count(s.inventory, item);
    const why = holdsAge(rules, p, item) ? no(item) : "Elle ne prend pas cet âge.";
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
        button("i2-store-more", why || `Une pile de plus : ${name}`, { disabled: !!why, onclick: () => change(item, 1) }, "+")));
  };

  // the items known so far: made, carried, stored or already chosen
  const known = rules.items.filter((i) => !i.tool && (i.id in stacks || holdsAge(rules, p, i.id) && ((s.stats.produced[i.id] ?? 0) > 0 || count(s.inventory, i.id) > 0 || s.placed.some((q) => q.store.some((x) => x.id === i.id)))));
  const next = (def.grows?.kinds ?? []).flatMap((k) => {
    const { capacity, storeAge, work } = k.gives ?? {}, more = capacity ? Math.floor(capacity / STORE_STACK) : 0;
    if (more) return [`+${more} pile${more > 1 ? "s" : ""}${storeAge ? `, âge ${storeAge}` : ""}`];
    return work?.porters ? [`+${work.porters} porteurs`] : [];
  });
  const note = next.length ? `En grandissant : ${next.join(" ; ")}.` : "";
  return h("div", { class: "i2-store" },
    ...(heads.length > 1
      ? [...heads.map((t) => h("div", { class: "i2-store-head" }, h("span", {}, t))), h("div", { class: "i2-store-head" }, h("span", {}, `${held} / ${capacity} pièces`))]
      : [h("div", { class: "i2-store-head" }, h("span", {}, heads[0] ?? `Piles ${used} / ${total}`), h("span", {}, `${held} / ${capacity} pièces`))]),
    h("div", { class: "i2-store-fill", attrs: { role: "progressbar", "aria-label": "Réserve" } }, h("i", { style: { width: `${capacity ? Math.min(100, held / capacity * 100) : 0}%` } })),
    ...carriers(s, p),
    ...(note ? [h("p", { class: "i2-store-note" }, note)] : []),
    ...order.map(row),
    h("p", { class: "i2-store-note" }, used ? full ? no("") : "Elle ne prend que ce qui est choisi." : "Aucun choix : elle prend de tout. Touche un objet pour le choisir."),
    h("div", { class: "i2-store-add" }, ...known.map((i) => {
      const on = i.id in stacks, why = on ? "" : no(i.id), label = on ? `${i.name} : déjà choisi` : why || `Garder : ${i.name}`;
      return button(on ? "on" : "", label, { disabled: on || !!why, dataset: { add: i.id }, onclick: () => change(i.id, 1) }, picture(i.id));
    })));
}
