/// <reference lib="dom" />
/**
 * The improvement of a quarter (rules with `levels`): three gauges, its trades, a filter, the blocks to build and
 * those closed for now with one reason each, then its plans.
 */
import { bonusHeld } from "@iso-engine/game/quarterBonus.ts";
import { growCost, merged, unitsOf } from "@iso-engine/game/growLookup.ts";
import { lotOf, planLeft, plansOpen } from "@iso-engine/game/quarterPlans.ts";
import type { GrowKind } from "@iso-engine/game/growTypes.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { growKindPicture } from "../../../../../../libs/web/gameUi/buildPictures.ts";
import { gainLines, kindGains, type Line } from "../../../../../../libs/web/gameUi/build/gains.ts";
import { price } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { icon } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { apart, bar, button, choices, cols, fold, grow, note, plural, row, say } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { tile, tiles } from "../../../../../../libs/web/gameUi/kit/tile.ts";
import { CHECKING, type GrowView } from "./growView.ts";
import { branches, closedReason, FILTERS, filterOf, lotFits, meters, size, type Why, zones } from "./quarterModel.ts";

const ON_TEXT: Record<string, string> = { speed: "de vitesse", yield: "de production", carry: "de charge", capacity: "de capacité", food: "de nourriture mangée", walk: "de marche", work: "de travail", research: "de recherche", harvest: "de récolte", workshops: "aux ateliers" };

/** The places of a court and the bonuses of a block: what it brings, or (`gone`) what is lost when it is taken down. */
export function bonusLines(k: GrowKind, gone = false): Line[] {
  const out: Line[] = [], mark = gone ? { down: true } : {};
  if (k.role === "court" && k.places) out.push({ text: `${gone ? "−" : "+"} ${k.places} places`, ...mark });
  for (const b of k.bonus ?? []) {
    const up = (b.on !== "food") !== gone;
    out.push({ text: `${up ? "+" : "−"} ${b.n} % ${ON_TEXT[b.on]}`, ...(gone ? mark : {}) });
  }
  return out;
}

/** What one block brings, in short lines. */
function lines(v: GrowView, k: GrowKind): Line[] {
  // the bonuses count once for each kind: a block of a kind the town or the quarter already holds adds none
  const held = bonusHeld(v.s, v.rules, v.p, k.id), out: Line[] = bonusLines(held ? { ...k, bonus: undefined } : k);
  if (!held && k.bonus?.some((b) => b.for?.includes("main"))) out.push({ text: "Pour la branche la plus grande" });
  if (k.role === "decor") out.push({ text: "+ 1 décor" });
  if (k.opens === "branch") out.push({ text: "Ouvre une 2e branche" });
  if (!k.role && !k.way) {
    const all = kindGains(v, v.def, k, v.room.kinds.find((x) => x.id === k.id)!.count);
    // how far it goes always shows: that is what one more is for
    out.push(...gainLines([...all.filter((g) => g.key !== "reach").slice(0, 2), ...all.filter((g) => g.key === "reach")]));
    if (k.near === "ore") out.push({ text: "Sur un gisement" });
    out.push({ text: "Prend 1 place" });
  }
  else if (k.role === "rest" || k.role === "bonus" || k.way) out.push(...gainLines(kindGains(v, v.def, k, 0)).filter((l) => !l.text.endsWith("Décor")).slice(0, 2));
  return out;
}

function card(v: GrowView, k: GrowKind, why: Why | null): HTMLElement {
  const at = v.room.kinds.find((x) => x.id === k.id)!, url = growKindPicture(v.def, k.target);
  const ground = why ? undefined : v.blocked.get(k.id), checking = !why && !ground && !!v.fits && !v.fits.has(k.id) && !v.starting;
  // a quarter with no place left still says what the block gives
  const places = why?.text === "Plus de place : ajoute une cour", shut = why && !places ? why.text : "";
  const held = ground ?? (checking ? CHECKING : places ? why!.text : "");
  const n = why || held ? 1 : lotFits(v, k, v.ui.lot);
  const cost = growCost(v.g, [{ kind: k.id, n }], merged(unitsOf([...v.p.grow!.done, ...v.units])), v.p.grow!.price);
  const press = why?.level ? () => (v.ui.mode = "level", v.redraw()) : why?.study ? () => {} : undefined;
  const clickable = !!press || !why && !held && !v.starting;
  const data: Record<string, string> = why?.study ? { study: why.study, kind: k.id } : why || held ? { kind: k.id } : { do: `add:${k.id}`, kind: k.id, n: String(n) };
  return tile({
    name: n > 1 ? `${k.name} × ${n}` : k.name, picture: url ? h("i", { class: "ui-pic", style: { "background-image": `url(${url})` } }) : icon("build"),
    mark: at.count ? String(at.count) : undefined, title: why?.text ?? ground ?? k.text ?? k.name, gains: lines(v, k), shut, why: held,
    cost: why || held ? null : price(v.rules, cost, { s: v.s }), cls: ground ? "blocked" : "", disabled: !clickable, data, press,
  });
}

export function quarterTop(v: GrowView): HTMLElement[] {
  const b = branches(v), at = size(v), lands = zones(v);
  const meter = (m: ReturnType<typeof meters>[number]) => h("div", { class: "ui-well" }, apart(h("span", {}, m.label), h("b", {}, m.value)),
    bar(m.pips.filter(Boolean).length / m.pips.length), h("small", {}, m.note));
  const gauges = cols(3, ...meters(v).map(meter));
  gauges.dataset.group = "meters";
  return [
    note(`Âge ${v.s.age} · ${plural(at.n, "bloc")} sur ${at.max}`),
    gauges,
    ...(b ? [say([h("b", {}, `Métiers du quartier : ${[...b.tags, ...(b.free ? ["Libre"] : [])].join(", ")}`), h("small", {}, b.note)])] : []),
    ...(lands.length ? [h("h3", {}, "Zones sur la carte"), ...lands.map((z) => {
      const line = row(h("i", { class: "ui-dot", style: { "--c": z.color } }), h("b", {}, z.name), h("small", {}, z.text));
      line.dataset.zone = z.kind;
      return line;
    })] : []),
  ];
}

function filterBar(v: GrowView): HTMLElement {
  const most = lotOf(v.s, v.rules);
  const lots = Array.from({ length: most }, (_, i) => ({ id: String(i + 1), label: String(i + 1) }));
  return h("div", { class: "ui-row apart wrap" },
    choices(FILTERS.map(([id, label]) => ({ id, label })), v.ui.filter, (id) => (v.ui.filter = id, v.redraw()), "kinds"),
    most > 1 ? row(h("small", {}, "D’un geste"), choices(lots, String(v.ui.lot), (id) => (v.ui.lot = Number(id), v.redraw()), "lot")) : null);
}

/** Keeping the blocks of a quarter, giving them to another, and what is left to do. */
function plans(v: GrowView): HTMLElement[] {
  const { s, rules, p, g } = v;
  if (!g.family || !plansOpen(s, rules)) return [];
  const mine = (s.plans ?? []).filter((x) => x.family === g.family);
  const name = (kind: string) => g.kinds.find((k) => k.id === kind)?.name ?? kind;
  const small = (text: string, key: string, press: () => void, off = false) => button({ text, mini: true, data: { plan: key }, off: off && "aucun bloc à garder", press });
  return [
    h("h3", {}, "Plans de quartier"),
    small("Enregistrer ce quartier comme plan", "save", () => v.on.act({ type: "planSave", id: p.id, name: `${v.def.name} ${mine.length + 1}` }), !p.grow!.done.length && !v.units.length),
    ...mine.map((plan) => {
      const on = p.plan === plan.id, left = on ? planLeft(rules, p, plan) : [];
      const todo = [...new Set(left)].map((k) => `${name(k)}${left.filter((x) => x === k).length > 1 ? ` ×${left.filter((x) => x === k).length}` : ""}`);
      return say([h("b", { class: on ? "gold" : "" }, plan.name), h("small", {}, on ? todo.length ? `Reste à faire : ${todo.join(", ")}` : "Terminé" : `${plan.blocks.length} blocs`)], "", {
        actions: [
          on ? small("Retirer", `off:${plan.id}`, () => v.on.act({ type: "planUse", id: p.id, plan: null }))
            : small("Donner", `use:${plan.id}`, () => v.on.act({ type: "planUse", id: p.id, plan: plan.id })),
          small("Oublier", `drop:${plan.id}`, () => v.on.act({ type: "planDrop", plan: plan.id })),
        ],
      });
    })];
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
  const list = (some: GrowKind[]) => tiles(some.map((k) => card(v, k, why.get(k.id)!)));
  const open = kinds.filter(here), shut = kinds.filter((k) => !here(k));
  const closed = list(shut), said = `${shut.length > 1 ? `${shut.length} blocs fermés` : "1 bloc fermé"}, voir pourquoi`;
  closed.hidden = !v.ui.shut;
  return [
    filterBar(v), h("h3", {}, "À construire"), open.length ? list(open) : note("Aucun"),
    ...(shut.length ? [fold(v.ui.shut, said, () => (v.ui.shut = !v.ui.shut, v.redraw()), grow(said)), closed] : []),
    ...plans(v),
  ];
}
