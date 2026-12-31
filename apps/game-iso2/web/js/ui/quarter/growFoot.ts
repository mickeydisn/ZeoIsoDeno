/// <reference lib="dom" />
/**
 * The fixed foot of the window of a composed building: what is about to be taken down, then the unit of now with its
 * pieces and seconds, and those to come.
 */
import { counted } from "../../../../../../libs/engine/game/growing/free.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { growMissing, growQueue, heldOf } from "@iso-engine/game/growing/pay.ts";
import { count } from "@iso-engine/game/goods/inventory.ts";
import { nameOf, unlockOf } from "@iso-engine/game/rules/lookup.ts";
import { orderWhy } from "@iso-engine/game/work/workshops.ts";
import { inQuarter, quarterSays } from "@iso-engine/game/quarters/open.ts";
import { say } from "@iso-engine/game/rules.ts";
import type { Stack } from "@iso-engine/game/types.ts";
import { bedsText } from "../../../../../../libs/web/gameUi/messages/dwellerText.ts";
import type { GrowChoice } from "../../play/growing/growChoice.ts";
import { itemPicture, price } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { apart, bar, button, cap, note, row } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import type { GrowView } from "./growView.ts";

/** Why nothing comes (workshops.ts, `orderWhy`). */
const NOTHING: Record<string, string> = {
  no_depot_built: "Bâtis une réserve.",
  no_path_reserve: "Aucun sentier ne relie la cour à une réserve.",
  no_relay: "Il faut un relais de porteurs.",
  no_porter: "Aucun porteur ne travaille au relais.",
  no_path_relay: "Aucun sentier ne relie la cour au relais.",
  not_stocked: "Aucune réserve reliée n'a ce qui manque.",
};

const plural = (n: number, one: string, more = `${one}s`): string => `${n} ${n > 1 ? more : one}`;
const small = (what: string, text: string, said = text, kind?: "go" | "no") => button({ text, mini: true, kind, title: said, attrs: { "aria-label": said }, data: { do: what } });
const status = (...list: HTMLElement[]) => {
  const el = apart(...list);
  el.setAttribute("role", "status");
  return el;
};

/** What was chosen to take down: the seconds left to take it back, what goes with it, what comes back. */
export function cutLines(v: GrowView, choice: GrowChoice | null): HTMLElement[] {
  const pending = v.p.grow!.cut;
  const view = choice?.id === v.p.id ? choice.view() : null, left = choice?.id === v.p.id ? choice.left() : null;
  const name = (kind: string) => v.g.kinds.find((k) => k.id === kind)?.name ?? kind;
  if (view && left !== null && view.loss) {
    const { loss, state } = view;
    const what = loss.kinds.map((k) => `${name(k.kind)}${k.n > 1 ? ` ×${k.n}` : ""}`).join(", ");
    const lost = [
      ...loss.bedsOf.map((b) => bedsText(b.kind, b.n)),
      loss.capacity ? `${loss.capacity} places de stock` : "",
      ...loss.closes.map((k) => `${name(k)} ferme`),
      loss.workers ? plural(loss.workers, "travailleur libéré", "travailleurs libérés") : "",
      loss.moving ? `${plural(loss.moving, "habitant")} à loger ailleurs` : "",
    ].filter(Boolean);
    const stacks = (text: string, list: Stack[]) => list.length ? [price(v.rules, list, { text })] : [];
    const no = state === "refused" ? say(v.rules, loss.why!.code, loss.why!.vars) : state === "no_shape" ? say(v.rules, "grow_cut_shape", {}) : "";
    return [
      status(h("b", {}, no ? `Démolir ${what} : impossible` : left ? `Démolition de ${what} dans ${left} s` : `Démolition de ${what}…`), small("unpick", "Annuler", "Annuler", "go")),
      ...(no ? [note(no, "bad")] : [...(lost.length ? [note(`Perdu : ${lost.join(", ")}`)] : []), ...stacks("Rendu :", loss.back), ...stacks("À ranger ailleurs :", loss.goods)]),
    ];
  }
  if (!pending) return [];
  const text = pending.wait ? say(v.rules, pending.wait.code, pending.wait.vars) : pending.after ? "Démolition après l'étape en cours." : "Démolition…";
  return [apart(note(text), pending.asked ? null : small("undemolish", "Garder", "Garder", "go"))];
}

/** The reason said, with the composed building to use when the player has one. */
function nothing(v: GrowView, code: string): string {
  const solo = code === "no_depot_built" ? "woodpile" : code === "no_relay" ? "relay" : null;
  const q = solo ? inQuarter(v.s, v.rules, solo) : null;
  if (!q) return NOTHING[code];
  const does = quarterSays(q);
  return `${cap(does)}.`;
}

/** The queue; empty: nothing is ordered. */
export function foot(v: GrowView): HTMLElement[] {
  if (!v.units.length) {
    if (v.starting) return [note("Les premiers bâtiments se montent…")];
    // what is left waits for researches: they are named
    const full = counted(v.g, v.p.grow!.done) >= v.room.max;
    const shut = v.room.next.length || full ? [] : v.g.kinds.filter((k) => k.unlock && !v.final.has(k.id) && v.room.kinds.find((x) => x.id === k.id)?.locked);
    if (v.ui.tab !== "amelioration" || v.ui.mode !== "build") return [];
    if (shut.length) return [note(`Pour l'agrandir encore, il faut une recherche : ${[...new Set(shut.map((k) => unlockOf(v.rules, k.unlock!)?.name ?? k.unlock!))].join(", ")}.`)];
    return full && v.room.max < v.g.max ? [note("Plus de place : améliore le bâtiment pour l'agrandir.")] : [];
  }
  const { p, units } = v, queue = growQueue(v.rules, p), [now] = queue, o = p.grow!.order!, held = heldOf(o) !== undefined;
  const name = (kind: string) => v.g.kinds.find((k) => k.id === kind)?.name ?? kind, missing = growMissing(v.rules, p, p.input);
  // the unit of now: what it has of its price, then its seconds
  const due = now.cost.map((c) => {
    const here = count(v.s.inventory, c.id), still = c.n - c.has;
    return row(itemPicture(c.id), bar(c.has / c.n, nameOf(v.rules, c.id)), h("small", { class: still ? "bad" : "ok" }, `${c.has} / ${c.n}`),
      still && here ? small(`bring:${c.id}`, "donner", `Donner ${nameOf(v.rules, c.id)} du sac`, "go") : null);
  });
  // those to come, as ordered; the one that grows is not taken out
  const chips = units.flatMap((u, i) => {
    const n = i ? u.n : u.n - 1;
    if (!n) return [];
    const text = `${name(u.kind)}${n > 1 ? ` ×${n}` : ""}`;
    return [small(`less:${i}`, `${text} ×`, `Retirer : ${text}`)];
  });
  const why = missing.length ? orderWhy(v.s, v.rules, p) : null, left = Math.ceil(now.seconds - now.since), rest = queue.slice(1).flatMap((q) => q.state === "waits" ? q.cost : []);
  const later = [...new Set(rest.map((c) => c.id))].map((id) => ({ id, n: rest.filter((c) => c.id === id).reduce((n, c) => n + c.n - c.has, 0) })).filter((c) => c.n > 0);
  return [
    h("div", { class: "ui-row wrap" }, h("b", {}, name(now.kind)), ...due, held ? null : small("less:0", "×", `Retirer : ${name(now.kind)}`)),
    row(bar(now.seconds ? now.since / now.seconds : 0, "Travaux"), h("small", {}, `${left} s`)),
    note(held ? "Ce bâtiment se construit, puis le suivant." : now.cost.every((c) => c.has >= c.n) ? "Tout est là." : why ? nothing(v, why.code) : "Les porteurs l'apportent."),
    h("div", { class: "ui-row wrap" }, h("span", {}, "Ensuite"), ...(chips.length ? chips : [h("small", {}, "rien d'autre")]), later.length ? price(v.rules, later, { text: "il manque" }) : null,
      !held || chips.length ? small("cancel", "Tout annuler", "Tout annuler", "no") : null),
  ];
}
