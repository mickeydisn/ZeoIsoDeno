/// <reference lib="dom" />
/**
 * The improvement of a quarter (rules with `levels`): three gauges, its trades, a filter, the blocks to build and
 * those closed for now with one reason each, then its plans.
 */
import { growCost, merged, unitsOf } from "@iso-engine/game/growing.ts";
import { lotOf, planLeft, plansOpen } from "@iso-engine/game/quarterPlans.ts";
import type { GrowKind } from "@iso-engine/game/growTypes.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { growKindPicture } from "../../../../../../libs/web/gameUi/buildPictures.ts";
import { gainLines, kindGains, type Line } from "../../../../../../libs/web/gameUi/build/gains.ts";
import { icon } from "../icons.ts";
import { prices } from "./cards.ts";
import { CHECKING, type GrowView } from "./growView.ts";
import { branches, closedReason, FILTERS, filterOf, lotFits, meters, size, type Why, zones } from "./quarterModel.ts";

const ON_TEXT: Record<string, string> = { speed: "de vitesse", yield: "de production", carry: "de charge", capacity: "de capacité", food: "de nourriture mangée", walk: "de marche", work: "de travail", research: "de recherche", harvest: "de récolte", workshops: "aux ateliers" };

/** What one block brings, in short lines. */
function lines(v: GrowView, k: GrowKind): Line[] {
  const out: Line[] = [];
  if (k.role === "court" && k.places) out.push({ text: `+ ${k.places} places` });
  for (const b of k.bonus ?? []) out.push({ text: b.on === "food" ? `− ${b.n} % ${ON_TEXT[b.on]}` : `+ ${b.n} % ${ON_TEXT[b.on]}` });
  if (k.bonus?.some((b) => b.for?.includes("main"))) out.push({ text: "Pour la branche la plus grande" });
  if (k.role === "decor") out.push({ text: "+ 1 décor" });
  if (k.opens === "branch") out.push({ text: "Ouvre une 2e branche" });
  if (!k.role && !k.way) {
    const all = kindGains(v, v.def, k, v.room.kinds.find((x) => x.id === k.id)!.count);
    // how far it goes always shows: that is what one more is for
    out.push(...gainLines([...all.filter((g) => g.key !== "reach").slice(0, 2), ...all.filter((g) => g.key === "reach")]));
    if (k.near === "ore") out.push({ text: "Sur un gisement" });
    out.push({ text: "Prend 1 place" });
  }
  else if (k.role === "rest" || k.way) out.push(...gainLines(kindGains(v, v.def, k, 0)).filter((l) => !l.text.endsWith("Décor")).slice(0, 2));
  return out;
}

function card(v: GrowView, k: GrowKind, why: Why | null): HTMLElement {
  const at = v.room.kinds.find((x) => x.id === k.id)!, url = growKindPicture(v.def, k.target);
  const ground = why ? undefined : v.blocked.get(k.id), checking = !why && !ground && !!v.fits && !v.fits.has(k.id) && !v.starting;
  const shut = why ?? (ground ? { text: ground } : checking ? { text: CHECKING } : null);
  const n = shut ? 1 : lotFits(v, k, v.ui.lot);
  const cost = growCost(v.g, [{ kind: k.id, n }], merged(unitsOf([...v.p.grow!.done, ...v.units])), v.p.grow!.price);
  const press = why?.level ? () => (v.ui.mode = "level", v.redraw()) : undefined;
  const clickable = !!why?.study || !!press || !shut && !v.starting;
  const data: Record<string, string> = why?.study ? { study: why.study, kind: k.id } : shut ? { kind: k.id } : { do: `add:${k.id}`, kind: k.id, n: String(n) };
  return h("button", {
    type: "button", class: `i2-q-card${shut ? " shut" : ""}${ground ? " blocked" : ""}`, title: shut?.text ?? k.text ?? k.name, disabled: !clickable,
    dataset: data, ...(press ? { onclick: press } : {}),
  },
    h("span", { class: "pic" }, url ? h("i", { style: { "background-image": `url(${url})` } }) : icon("build"), at.count ? h("em", {}, String(at.count)) : null),
    h("b", {}, k.name),
    h("span", { class: "lines" }, ...(why && why.text !== "Plus de place : ajoute une cour" ? [] : lines(v, k).map((l) => h("small", { class: l.down ? "bad" : /^[+−]/.test(l.text) ? "good" : "" }, l.text)))),
    h("span", { class: "cost" }, shut ? h("small", {}, shut.text) : prices(v.rules, cost, v.s), !shut && n > 1 ? h("small", {}, `× ${n}`) : null));
}

export function quarterTop(v: GrowView): HTMLElement[] {
  const b = branches(v), at = size(v), lands = zones(v);
  return [
    h("p", { class: "i2-q-size" }, `Âge ${v.s.age} · ${at.n} bloc${at.n > 1 ? "s" : ""} sur ${at.max}`),
    h("div", { class: "i2-q-meters" }, ...meters(v).map((m) => h("div", {},
      h("span", { class: "head" }, h("span", {}, m.label), h("b", {}, m.value)),
      h("span", { class: "pips" }, ...m.pips.map((c) => h("i", { class: c }))),
      h("small", {}, m.note)))),
    ...(b ? [h("div", { class: "i2-q-branches" }, h("span", {}, "Métiers du quartier"), ...b.tags.map((t) => h("span", { class: "tag" }, t)),
      b.free ? h("span", { class: "tag free" }, "Libre") : null, h("small", {}, b.note))] : []),
    ...(lands.length ? [h("div", { class: "i2-q-zones" }, h("span", {}, "Zones sur la carte"),
      ...lands.map((z) => h("span", { class: "row", dataset: { zone: z.kind } }, h("i", { style: { background: z.color } }), h("b", {}, z.name), h("small", {}, z.text))))] : []),
  ];
}

function filterBar(v: GrowView): HTMLElement {
  const most = lotOf(v.s, v.rules);
  const button = (on: boolean, text: string, key: Record<string, string>, press: () => void) =>
    h("button", { type: "button", class: on ? "on" : "", dataset: key, attrs: { "aria-pressed": String(on) }, onclick: () => (press(), v.redraw()) }, text);
  return h("div", { class: "i2-q-filter" },
    ...FILTERS.map(([id, label]) => button(v.ui.filter === id, label, { kinds: id }, () => (v.ui.filter = id))),
    most > 1 ? h("span", { class: "lot" }, h("small", {}, "D’un geste"), ...Array.from({ length: most }, (_, i) => button(v.ui.lot === i + 1, String(i + 1), { lot: String(i + 1) }, () => (v.ui.lot = i + 1)))) : null);
}

/** Keeping the blocks of a quarter, giving them to another, and what is left to do. */
function plans(v: GrowView): HTMLElement[] {
  const { s, rules, p, g } = v;
  if (!g.family || !plansOpen(s, rules)) return [];
  const mine = (s.plans ?? []).filter((x) => x.family === g.family);
  const name = (kind: string) => g.kinds.find((k) => k.id === kind)?.name ?? kind;
  const button = (text: string, key: string, press: () => void, off = false) => h("button", { type: "button", class: "i2-q-small", dataset: { plan: key }, disabled: off, onclick: press }, text);
  return [h("div", { class: "i2-q-plans" },
    h("h3", {}, "Plans de quartier"),
    button("Enregistrer ce quartier comme plan", "save", () => v.on.act({ type: "planSave", id: p.id, name: `${v.def.name} ${mine.length + 1}` }), !p.grow!.done.length && !v.units.length),
    ...mine.map((plan) => {
      const on = p.plan === plan.id, left = on ? planLeft(rules, p, plan) : [];
      const todo = [...new Set(left)].map((k) => `${name(k)}${left.filter((x) => x === k).length > 1 ? ` ×${left.filter((x) => x === k).length}` : ""}`);
      return h("div", { class: `row${on ? " on" : ""}` },
        h("span", {}, h("b", {}, plan.name), h("small", {}, on ? todo.length ? `Reste à faire : ${todo.join(", ")}` : "Terminé" : `${plan.blocks.length} blocs`)),
        on ? button("Retirer", `off:${plan.id}`, () => v.on.act({ type: "planUse", id: p.id, plan: null }))
          : button("Donner", `use:${plan.id}`, () => v.on.act({ type: "planUse", id: p.id, plan: plan.id })),
        button("Oublier", `drop:${plan.id}`, () => v.on.act({ type: "planDrop", plan: plan.id })));
    }))];
}

export function quarterBuild(v: GrowView): HTMLElement[] {
  // a monument has its own tab
  const kinds = v.g.kinds.filter((k) => k.role !== "monument" && !v.final.has(k.id) && (!v.ui.filter || filterOf(k) === v.ui.filter))
    // the pieces of path last: the blocks are what is looked for
    .toSorted((a, b) => Number(!!a.way) - Number(!!b.way));
  const why = new Map(kinds.map((k) => [k.id, closedReason(v, k)]));
  // a full quarter or no place left: the block stays among those to build, greyed
  const here = (k: GrowKind) => {
    const code = v.room.kinds.find((x) => x.id === k.id)!.why;
    return !code || code === "places" || code === "full";
  };
  const list = (title: string, some: GrowKind[]) => [h("h3", {}, title), some.length ? h("div", { class: "i2-q-cards" }, ...some.map((k) => card(v, k, why.get(k.id)!))) : h("small", {}, "Aucun")];
  return [filterBar(v), ...list("À construire", kinds.filter(here)), ...list("Fermés pour l’instant", kinds.filter((k) => !here(k))), ...plans(v)];
}

