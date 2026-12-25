/// <reference lib="dom" />
/** The fixed foot of the window of a growing building: the order, what it costs and lacks, its growth. */
import { h } from "../../../../../../libs/web/dom.ts";
import { growCost, growMissing, growSeconds } from "@iso-engine/game/growing.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { nameOf } from "@iso-engine/game/rules.ts";
import { orderWhy } from "@iso-engine/game/workshops.ts";
import { fullNow } from "./growRows.ts";
import { type GrowView, item } from "./growView.ts";

/** Why nothing comes (workshops.ts, `orderWhy`). */
const NOTHING: Record<string, string> = {
  no_depot_built: "Bâtis une réserve.",
  no_path_reserve: "Aucun sentier ne relie la cour à une réserve.",
  no_relay: "Il faut un relais de porteurs.",
  no_porter: "Aucun porteur ne travaille au relais.",
  no_path_relay: "Aucun sentier ne relie la cour au relais.",
  not_stocked: "Aucune réserve reliée n'a ce qui manque.",
};

export function foot(v: GrowView): HTMLElement[] {
  const hint = (text: string) => h("p", { class: "i2-grow-hint" }, text);
  if (!v.units.length) {
    if (v.starting) return [hint("Les premières pièces se montent…")];
    if (v.final.size === v.g.kinds.length) return [hint("Agrandi au maximum")];
    return [hint(fullNow(v) ? "Plus de place : améliore le bâtiment pour l'agrandir." : "Les + agrandissent le bâtiment.")];
  }
  const { p, g, units, busy } = v, o = p.grow!.order!, missing = growMissing(v.rules, p, p.input);
  const chips = units.map((u, i) => {
    const name = `${g.kinds.find((k) => k.id === u.kind)?.name ?? u.kind}${u.n > 1 ? ` ×${u.n}` : ""}`;
    return h("button", { type: "button", class: "i2-grow-chip", disabled: busy, title: "Retirer un", attrs: { "aria-label": `Retirer : ${name}` }, dataset: { do: `less:${i}` } }, busy ? name : `${name} ×`);
  });
  const cost = growCost(g, units, p.grow!.done).map((c) => {
    const still = missing.find((x) => x.id === c.id)?.n ?? 0, here = count(v.s.inventory, c.id);
    return h("span", { class: `i2-grow-due ${still ? "no" : "ok"}` }, item(v.rules, c.id, "small"), `${c.n - still} / ${c.n}`,
      ...(still && here && !busy ? [h("button", { type: "button", class: "i2-grow-give", title: `Donner ${nameOf(v.rules, c.id)} du sac`, attrs: { "aria-label": `Donner ${nameOf(v.rules, c.id)} du sac` }, dataset: { do: `bring:${c.id}` } }, "donner")] : []));
  });
  const seconds = growSeconds(g, units), part = o.since !== undefined && seconds ? Math.min(1, o.since / seconds) : 0;
  const why = missing.length ? orderWhy(v.s, v.rules, p) : null;
  return [
    h("div", { class: "i2-grow-line" }, h("span", {}, "À construire"), ...chips),
    h("div", { class: "i2-grow-line" }, ...cost, ...(busy ? [] : [h("button", { type: "button", class: "i2-grow-cancel", dataset: { do: "cancel" } }, "Tout annuler")])),
    busy
      ? h("div", { class: "i2-grow-bar", attrs: { role: "progressbar", "aria-label": "Travaux" } }, h("i", { style: { width: `${part * 100}%` } }))
      : hint(missing.length ? `${why ? NOTHING[why.code] : "Les porteurs l'apportent."} ${seconds} s de travaux.` : "Tout est là."),
    ...(busy ? [hint("Ça pousse !")] : []),
  ];
}
