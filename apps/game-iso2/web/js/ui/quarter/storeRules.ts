/// <reference lib="dom" />
/** What a storage takes: the rule of each good (keep at least, at most, stop accepting) and how its square says it. */
import { keptOf } from "@iso-engine/game/conf.ts";
import { count } from "@iso-engine/game/goods/inventory.ts";
import { itemAge } from "@iso-engine/game/sites/levels.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import { holdsAge, overAge, STORE_STACK, stacksTotal, stacksUsed, storageFor } from "@iso-engine/game/goods/stacks.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { note, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { nextKeep } from "../../../../../../libs/web/gameUi/windows/machine.ts";
import { stepper } from "../parts/stepper.ts";
import type { Win } from "../parts/win.ts";

/** Why one more stack of this item cannot be given; empty: it can. */
export function noStack(v: Win, item: string): string {
  const { rules, p, def } = v, stacks = p.conf?.stacks ?? {}, age = itemAge(rules, item);
  if (!holdsAge(rules, p, item)) return `Aucune place pour l'âge ${age} ici. Il faut : ${storageFor(rules, age, [p])}.`;
  if (stacksUsed(p) >= stacksTotal(def, p)) return "Toutes les piles sont données : retires-en une.";
  const over = overAge(rules, p, { ...stacks, [item]: (stacks[item] ?? 0) + 1 });
  return over ? `Les ${over.total} piles de l'âge ${age} sont données : retires-en une.` : "";
}

/** The setting of one good: keep at least, at most, or not at all. `more`: what else can be done with it. */
export function ruleCard(v: Win, item: string, ...more: HTMLElement[]): HTMLElement {
  const { rules, p } = v, stacks = p.conf?.stacks ?? {}, n = stacks[item] ?? 0, keep = keptOf(p, item), why = noStack(v, item);
  const give = (by: number) => {
    const { [item]: was = 0, ...others } = stacks;
    // the item keeps its place in the order of the choice
    v.on.act({ type: "configure", id: p.id, set: { stacks: was + by > 0 ? { ...stacks, [item]: was + by } : others } });
  };
  const keeping = (next: number) => {
    const all = { ...p.conf?.keep, [item]: next };
    if (!next) delete all[item];
    v.on.act({ type: "configure", id: p.id, set: { keep: all } });
  };
  // the steps of what is kept back: 0, 10, 20, 50, 100
  const below = [0, 10, 20, 50, 100].filter((k) => k < keep).pop();
  const data = (way: string) => ({ change: way });
  return h("div", { class: "ui-well ui-stack", dataset: { item } },
    title(nameOf(rules, item), h("small", {}, n ? `jusqu'à ${n * STORE_STACK} pièces` : Object.keys(stacks).length ? "refusé" : "pris, sans maximum")),
    stepper({ name: "Quantité maximum", value: n ? String(n * STORE_STACK) : Object.keys(stacks).length ? "0" : "∞", less: n ? () => give(-1) : null, more: why ? null : () => give(1), why, data }),
    stepper({ name: "Toujours en laisser", value: String(keep), less: below === undefined ? null : () => keeping(below), more: nextKeep(keep) > keep ? () => keeping(nextKeep(keep)) : null, data }),
    why ? note(why, "warn") : null,
    ...more);
}

/** The goods known so far (made, carried, stored or already chosen) that this storage could hold. */
export function knownGoods(v: Win): string[] {
  const { s, rules, p } = v, stacks = p.conf?.stacks ?? {};
  return rules.items.filter((i) => !i.tool && (i.id in stacks || holdsAge(rules, p, i.id) && ((s.stats.produced[i.id] ?? 0) > 0 || count(s.inventory, i.id) > 0 || s.placed.some((q) => q.store.some((x) => x.id === i.id))))).map((i) => i.id);
}

/** The goods the player set a rule for. */
export const ruleCount = (v: Win): number => new Set([...Object.keys(v.p.conf?.stacks ?? {}), ...Object.keys(v.p.conf?.keep ?? {})]).size;

/** How a square says its rule: the small sign, the greyed or framed look, and the words. */
export function ruleLook(v: Win, item: string): { badge: string; cls: string; said: string } {
  const { rules, p } = v, stacks = p.conf?.stacks ?? {}, chosen = Object.keys(stacks).length > 0;
  const max = (stacks[item] ?? 0) * STORE_STACK, keep = keptOf(p, item), takes = chosen ? max > 0 : holdsAge(rules, p, item);
  return {
    badge: keep ? `≥${keep}` : max ? `≤${max}` : takes ? "" : "✕",
    cls: !takes ? "off" : chosen ? "yes" : "",
    said: `${takes ? max ? `gardé jusqu'à ${max}` : "gardé" : "refusé"}${keep ? `, toujours ${keep} laissés` : ""}`,
  };
}
