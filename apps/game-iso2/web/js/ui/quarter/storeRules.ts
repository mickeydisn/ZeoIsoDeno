/// <reference lib="dom" />
/** What a storage takes: the rule of each good (take, refuse, nothing else; at most, kept back), copied to others, and how its square says it. */
import { keptOf } from "@iso-engine/game/conf.ts";
import { count } from "@iso-engine/game/goods/inventory.ts";
import { itemAge } from "@iso-engine/game/sites/levels.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import { holdsAge, overAge, STORE_STACK, stacksTotal, stacksUsed, storageFor } from "@iso-engine/game/goods/stacks.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { button, choices, note, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { clip, pasteSet } from "../../../../../../libs/web/gameUi/build/copyConf.ts";
import { keyName } from "../../../../../../libs/web/gameUi/games/settings.ts";
import { amount, tens } from "../parts/stepper.ts";
import type { BuildConf, BuildConfSet, Placed } from "@iso-engine/game/types.ts";
import type { Win } from "../parts/win.ts";

/** Why one more stack of this item cannot be given; empty: it can. */
export function noStack(v: Win, item: string): string {
  const { rules, p, def } = v, stacks = p.conf?.stacks ?? {}, age = itemAge(rules, item);
  if (!holdsAge(rules, p, item)) return `Aucune place pour l'âge ${age} ici. Il faut : ${storageFor(rules, age, [p])}.`;
  if (stacksUsed(p) >= stacksTotal(def, p)) return "Toutes les piles sont données : retires-en une.";
  const over = overAge(rules, p, { ...stacks, [item]: (stacks[item] ?? 0) + 1 });
  return over ? `Les ${over.total} piles de l'âge ${age} sont données : retires-en une.` : "";
}

/** A second click is waited for on this button. */
let armed = "";

/** A button that asks twice; `said`: what the second one says. */
function twice(v: Win, key: string, text: string, said: string, run: () => void, off: string | false = false): HTMLButtonElement {
  return button({
    text: armed === key ? said : text, mini: true, kind: armed === key ? "no" : undefined, off, data: { share: key.split(":")[0] },
    press: () => {
      const sure = armed === key;
      armed = sure ? "" : key;
      if (sure) run();
      v.redraw();
    },
  });
}

const configure = (v: Win, set: BuildConfSet, id = v.p.id) => v.on.act({ type: "configure", id, set });

/** Every good this storage could hold, those of later too: what "all the others" means. */
const holdable = (v: Win): string[] => v.rules.items.filter((i) => holdsAge(v.rules, v.p, i.id)).map((i) => i.id);

/** Takes a good that was refused: a free stack, else one from the fullest choice. */
function takeBack(v: Win, item: string): void {
  const stacks = v.p.conf?.stacks;
  if (!stacks) return;
  const next = { ...stacks, [item]: 1 };
  if (holdable(v).every((id) => id in next)) return configure(v, { stacks: null });
  if (stacksUsed(v.p) < stacksTotal(v.def, v.p)) return configure(v, { stacks: next });
  const [big, n] = Object.entries(stacks).sort((a, b) => b[1] - a[1])[0];
  configure(v, n > 1 ? { stacks: { ...next, [big]: n - 1 } } : { only: Object.keys(next) });
}

/** Stops taking a good: out of the choice, else all the others are chosen (they share the stacks). */
function refuse(v: Win, item: string): void {
  const { [item]: _, ...others } = v.p.conf?.stacks ?? {};
  configure(v, Object.keys(others).length ? { stacks: others } : { only: holdable(v).filter((id) => id !== item) });
}

/** The most (stacks of 60) and the least kept of one good. */
function numbers(v: Win, item: string): HTMLElement[] {
  const { rules, p, def } = v, stacks = p.conf?.stacks, mine = stacks?.[item] ?? 0, keep = keptOf(p, item), why = noStack(v, item);
  const free = Math.max(0, stacksTotal(def, p) - stacksUsed(p));
  const fit = (pieces: number) => {
    let k = Math.max(1, Math.min(Math.ceil(pieces / STORE_STACK), mine + free));
    while (k > mine && overAge(rules, p, { ...stacks, [item]: k })) k--;
    return Math.max(k, 1) * STORE_STACK;
  };
  const max = amount({
    key: `store:${p.id}:${item}:max`, name: "Au plus", value: stacks ? mine * STORE_STACK : null, fit, why,
    step: (n, way) => {
      if (n === null) return way > 0 && !why ? STORE_STACK : null;
      const next = fit(n + way * STORE_STACK);
      return way > 0 ? Math.max(n, next) : Math.min(n, next);
    },
    none: {
      label: "∞", title: stacks ? "Sans limite : toute la place libre" : "Sans limite",
      on: !stacks || !free && Object.keys(stacks).length === 1,
    },
    data: (way): Record<string, string> => way === "none" ? {} : { change: way },
    // the item keeps its place in the order of the choice
    send: (n) => stacks || n !== null ? configure(v, { stacks: { ...stacks, [item]: (n === null ? fit(Infinity) : n) / STORE_STACK } }) : undefined,
  });
  const kept = amount({
    key: `store:${p.id}:${item}:keep`, name: "En garder", value: keep,
    step: (n, way) => tens(n, way, 0),
    data: (way) => ({ change: way }),
    send: (n) => {
      const all = { ...p.conf?.keep, [item]: n ?? 0 };
      if (!n) delete all[item];
      configure(v, { keep: all });
    },
  });
  return [max, kept];
}

/** The same rules elsewhere. A target too small for the maxima shares its stacks between the same goods. */
function fitted(v: Win, q: Placed, from: BuildConf): BuildConfSet {
  const set = pasteSet(from, v.def)!, sum = Object.values(set.stacks ?? {}).reduce((n, x) => n + x, 0);
  if (set.stacks && sum > stacksTotal(v.def, q) && sum > stacksUsed(q)) {
    set.only = Object.keys(set.stacks);
    delete set.stacks;
  }
  return set;
}

/** Copy, paste, and "for every storage of this kind". */
export function storeShare(v: Win): HTMLElement {
  const { s, p } = v, others = s.placed.filter((q) => q.id !== p.id && q.build === p.build && q.built);
  return h("div", { class: "ui-row wrap" },
    button({ text: "Copier", mini: true, key: keyName("copier"), data: { share: "copy" }, press: () => (clip.conf = structuredClone(p.conf ?? {}), v.redraw()) }),
    button({
      text: "Coller", mini: true, key: keyName("coller"), off: !clip.conf && "copie d'abord", data: { share: "paste" },
      press: () => (configure(v, fitted(v, p, clip.conf!)), v.redraw()),
    }),
    others.length
      ? twice(v, `all:${p.id}`, `Pour toutes les réserves du même genre (${others.length})`, `Confirmer : ${others.length} autre${others.length > 1 ? "s" : ""}`,
        () => others.forEach((q) => configure(v, fitted(v, q, p.conf ?? {}), q.id)))
      : null);
}

/** The setting of one good: take it, refuse it or nothing else; then at most and kept back. `more`: what else can be done with it. */
export function ruleCard(v: Win, item: string, ...more: HTMLElement[]): HTMLElement {
  const { rules, p, def } = v, stacks = p.conf?.stacks, mine = stacks?.[item] ?? 0;
  const fits = holdsAge(rules, p, item), taken = fits && (!stacks || mine > 0), sole = taken && !!stacks && Object.keys(stacks).length === 1;
  const over = taken || !stacks ? null : overAge(rules, p, { ...stacks, [item]: 1 });
  const none = !fits ? noStack(v, item) : "", rest = holdable(v).filter((id) => id !== item);
  const rule = choices([
    { id: "take", label: "Prendre", off: none || (over ? noStack(v, item) : "") },
    { id: "refuse", label: "Refuser", off: none || taken && sole && !rest.length && "rien d'autre à prendre" },
    { id: "only", label: "Seulement ça", off: none },
  ], !taken ? "refuse" : sole ? "only" : "take", (id) => {
    if (id === "only") configure(v, { only: [item] });
    else if (id === "refuse") taken && refuse(v, item);
    else if (!taken) takeBack(v, item);
    // back from "nothing else" to everything
    else if (sole) configure(v, { stacks: null });
    v.redraw();
  }, "rule");
  rule.className += " wide";
  const share = Math.max(1, Math.floor(stacksTotal(def, p) / Math.max(1, rest.length))) * STORE_STACK;
  const back = !!keptOf(p, item) || !taken && fits || sole;
  const reset = () => {
    const { [item]: _, ...keep } = p.conf?.keep ?? {};
    if (keptOf(p, item)) configure(v, { keep });
    if (sole) configure(v, { stacks: null });
    else if (!taken && fits) takeBack(v, item);
    v.redraw();
  };
  return h("div", { class: "ui-well ui-stack", dataset: { item } },
    title(nameOf(rules, item), h("small", {}, mine ? `jusqu'à ${mine * STORE_STACK} pièces` : stacks ? "refusé" : "pris, sans maximum")),
    rule,
    // what the choice does to the other goods, said before the click
    !stacks && fits ? note(`« Refuser » partage la place entre tous les autres biens : ${share} pièces de chaque au plus.`) : null,
    ...(taken ? numbers(v, item) : []),
    none ? note(none, "warn") : null,
    ...more,
    h("div", { class: "ui-row wrap" },
      button({ text: "Remettre comme avant", mini: true, off: !back && "rien de réglé", data: { share: "reset" }, press: reset }),
      twice(v, `clear:${p.id}`, "Tout prendre", "Confirmer : effacer les règles", () => configure(v, { stacks: null, keep: null }), !stacks && !p.conf?.keep && "aucune règle")),
    storeShare(v));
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
