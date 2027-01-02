/// <reference lib="dom" />
/**
 * The improvement of a quarter (rules with `levels`): its three measures in one line, then the blocks to build and
 * those closed for now with one reason each.
 */
import { bonusHeld } from "@iso-engine/game/quarters/bonus.ts";
import { growCost, merged, unitsOf } from "@iso-engine/game/growing/lookup.ts";
import { lotOf } from "@iso-engine/game/quarters/plans.ts";
import type { GrowKind } from "@iso-engine/game/growing/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { gainLines, kindGains, type Line } from "../../../../../../libs/web/gameUi/build/gains.ts";
import { price } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { bar, choices, row } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { tile } from "../../../../../../libs/web/gameUi/kit/tile.ts";
import { CHECKING, type GrowView } from "./growView.ts";
import { buildGroups, kindArt } from "./buildGroups.ts";
import { BONUS_WORDS } from "@iso-engine/game/quarters/texts.ts";
import { closedReason, FILTERS, filterOf, lotFits, meters, type Why } from "./quarterModel.ts";

/** The places of a court and the bonuses of a block: what it brings, or (`gone`) what is lost when it is taken down. */
export function bonusLines(k: GrowKind, gone = false): Line[] {
  const out: Line[] = [], mark = gone ? { down: true } : {};
  if (k.role === "court" && k.places) out.push({ text: `${gone ? "−" : "+"} ${k.places} bâtiments permis`, ...mark });
  for (const b of k.bonus ?? []) {
    const up = (b.on !== "food") !== gone;
    out.push({ text: `${up ? "+" : "−"} ${b.n} % ${BONUS_WORDS[b.on].of}`, ...(gone ? mark : {}) });
  }
  return out;
}

/** What one block brings, in short lines. */
function lines(v: GrowView, k: GrowKind): Line[] {
  // the bonuses count once for each kind: a block of a kind the town or the quarter already holds adds none
  const held = bonusHeld(v.s, v.rules, v.p, k.id), out: Line[] = bonusLines(held ? { ...k, bonus: undefined } : k);
  if (!held && k.bonus?.some((b) => b.for?.includes("main"))) out.push({ text: "Pour la plus grande famille de métiers" });
  if (k.role === "decor") out.push({ text: "+ 1 décor" });
  if (k.opens === "branch") out.push({ text: "Ouvre une 2e famille de métiers" });
  if (!k.role && !k.way) {
    const all = kindGains(v, v.def, k, v.room.kinds.find((x) => x.id === k.id)!.count);
    // two lines on a card: what it makes, and how far it goes (that is what one more is for)
    const reach = all.filter((g) => g.key === "reach"), others = all.filter((g) => g.key !== "reach");
    out.push(...gainLines(reach.length && others.length > 1 ? [others[1], reach[0]] : [...others, ...reach].slice(0, 2)));
    if (k.near === "ore") out.push({ text: "Sur un gisement" });
  }
  else if (k.role === "rest" || k.role === "bonus" || k.way) out.push(...gainLines(kindGains(v, v.def, k, 0)).filter((l) => !l.text.endsWith("Décor")).slice(0, 2));
  return out;
}

function card(v: GrowView, k: GrowKind, why: Why | null): HTMLElement {
  const at = v.room.kinds.find((x) => x.id === k.id)!;
  const ground = why ? undefined : v.blocked.get(k.id), checking = !why && !ground && !!v.fits && !v.fits.has(k.id) && !v.starting;
  // a quarter with no place left still says what the block gives
  const places = why?.text === "Plus de place : ajoute une cour", shut = why && !places ? why.text : "";
  const held = ground ?? (checking ? CHECKING : places ? why!.text : "");
  const n = why || held ? 1 : lotFits(v, k, v.ui.lot);
  const cost = growCost(v.g, [{ kind: k.id, n }], merged(unitsOf([...v.p.grow!.done, ...v.units])), v.p.grow!.price);
  const press = why?.level ? () => (v.ui.mode = "level", v.redraw()) : why?.study ? () => {} : undefined;
  const clickable = !!press || !why && !held && !v.starting;
  const data: Record<string, string> = why?.study ? { study: why.study, kind: k.id } : why || held ? { kind: k.id } : { do: `add:${k.id}`, kind: k.id, n: String(n) };
  const all = lines(v, k), more = all.slice(2).map((l) => l.text);
  return tile({
    name: n > 1 ? `${k.name} × ${n}` : k.name, picture: kindArt(v, k),
    mark: at.count ? String(at.count) : undefined, title: [why?.text ?? ground ?? k.text ?? k.name, ...more].join("\n"), gains: all.slice(0, 2), shut, why: held,
    cost: why || held ? null : price(v.rules, cost, { s: v.s }), cls: ground ? "blocked" : "", disabled: !clickable, data, press,
  });
}

/** The three measures in one line: a small bar each, the details on hover. */
export function measures(v: GrowView): HTMLElement {
  const line = h("div", { class: "bw-meters", dataset: { group: "meters" } }, ...meters(v).map((m) =>
    h("div", { title: m.note }, h("small", {}, m.label), h("b", {}, m.value), bar(m.pips.filter(Boolean).length / m.pips.length))));
  return line;
}

/** Filters come only with more cards than this to choose from. */
const MANY = 8;

function filterBar(v: GrowView): HTMLElement {
  return choices(FILTERS.map(([id, label]) => ({ id, label })), v.ui.filter, (id) => (v.ui.filter = id, v.redraw()), "kinds");
}

function lotPick(v: GrowView): HTMLElement | null {
  const most = lotOf(v.s, v.rules);
  const lots = Array.from({ length: most }, (_, i) => ({ id: String(i + 1), label: String(i + 1) }));
  return most > 1 ? row(h("small", {}, "Combien à la fois"), choices(lots, String(v.ui.lot), (id) => (v.ui.lot = Number(id), v.redraw()), "lot")) : null;
}

/** The most useful first: a court when the quarter runs out of room, then a new trade, more of one, its comfort. */
function usefulness(v: GrowView, k: GrowKind): number {
  if (k.way) return 6;
  const slots = v.room.quarter!.places, stands = v.room.kinds.find((x) => x.id === k.id)!.count > 0;
  if (k.role === "court") return slots.used >= slots.max - 1 ? 0 : 5;
  if (!k.role) return stands ? 2 : 1;
  return k.role === "bonus" || k.role === "key" ? stands ? 4 : 3 : 4;
}

export function quarterBuild(v: GrowView): HTMLElement[] {
  // a monument has its own tab
  const kinds = v.g.kinds.filter((k) => k.role !== "monument" && !k.free && !v.final.has(k.id)).toSorted((a, b) => usefulness(v, a) - usefulness(v, b));
  const cards = kinds.map((k) => {
    const why = closedReason(v, k);
    return { k, card: card(v, k, why), why: why?.text ?? v.blocked.get(k.id) ?? "" };
  });
  const many = cards.filter((c) => !c.why).length > MANY;
  return buildGroups(v, cards.filter((c) => !many || !v.ui.filter || filterOf(c.k) === v.ui.filter), { lot: lotPick(v), filters: many ? filterBar(v) : null });
}
