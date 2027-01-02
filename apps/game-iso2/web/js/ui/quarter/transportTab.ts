/// <reference lib="dom" />
/** Who carries: the porters of a storage, the transporter of a mine or a harvest quarter (transport.ts). */
import { priorityOf } from "@iso-engine/game/conf.ts";
import { carriersReach } from "@iso-engine/game/goods/storeFlow.ts";
import { relayWords } from "../../../../../../libs/web/gameUi/research/text.ts";
import { transportOf } from "@iso-engine/game/carriers/transport.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import type { GrowKind } from "@iso-engine/game/growing/types.ts";
import { h } from "../../../../../../libs/web/dom.ts";
import { buildPicture } from "../../../../../../libs/web/gameUi/pictures/buildPictures.ts";
import { price, square, squares } from "../../../../../../libs/web/gameUi/kit/goods.ts";
import { icon, picture } from "../../../../../../libs/web/gameUi/kit/icons.ts";
import { choices, facts, note, title } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { tile, tiles } from "../../../../../../libs/web/gameUi/kit/tile.ts";
import { closedWhy, type GrowView } from "./growView.ts";
import type { Win } from "../parts/win.ts";
import { PRIORITY_MARKS, PRIORITY_WORDS } from "./workControls.ts";

/** The pieces of this quarter that bring a transporter. */
const carterKinds = (v: GrowView): GrowKind[] => v.g.kinds.filter((k) => !!v.rules.builds.find((b) => b.id === k.gives?.work?.build)?.carry);

/** The tab is there once the age of the block is reached. */
export const hasTransport = (v: GrowView): boolean =>
  carterKinds(v).some((k) => v.rules.builds.find((b) => b.id === k.gives!.work!.build)!.age <= v.s.age);

/** The building to order, or the research that opens it. */
function offer(v: GrowView, k: GrowKind): HTMLElement {
  const at = v.room.kinds.find((x) => x.id === k.id)!, work = v.rules.builds.find((b) => b.id === k.gives!.work!.build)!;
  const why = at.locked ? closedWhy(v.rules, v.g, v.room, k.id) : v.blocked.get(k.id) ?? (at.can ? "" : closedWhy(v.rules, v.g, v.room, k.id) || "Plus de place");
  const shown = { name: k.name, picture: picture(buildPicture(work, v.s.age)), note: "Un transporteur, à pied deux fois plus vite" };
  // the click of these two is read by the window
  if (at.locked) return tile({ ...shown, shut: why, data: { study: k.unlock!, kind: k.id }, press: () => {} });
  return tile({ ...shown, why, cost: price(v.rules, k.cost, { s: v.s }), disabled: !!why || v.starting, data: { do: `add:${k.id}`, kind: k.id } });
}

export function transportTab(v: GrowView): HTMLElement[] {
  const { seats, waiting } = transportOf(v.s, v.rules, v.p), kinds = carterKinds(v);
  const ordered = v.units.some((u) => kinds.some((k) => k.id === u.kind));
  const boxes = seats.map((c) => {
    return h("div", { class: "ui-stack", dataset: { carter: String(c.part.id) } },
      title("Transporteur", h("span", { class: c.who ? "ok" : "dim", title: c.who?.name ?? "Place libre" }, icon("person"))),
      facts([
        ["Qui", c.who ? c.who.name : "Place libre : il faut un habitant sans travail"],
        ["Réserve", c.depot ? `${v.rules.builds.find((b) => b.id === c.depot!.build)!.name}, ${c.tiles} cases` : "Aucune : trace un chemin"],
        ["Vitesse", `×${Math.round(c.speed * 10) / 10} (bonus ×${c.bonus.speed})`],
        ["Charge", `${c.load} pièces (porteur ${c.base}${c.bonus.load === 1 ? "" : `, bonus ×${c.bonus.load}`})`],
      ]));
  });
  const items = [...new Set(waiting.map((w) => w.item))];
  return [
    ...boxes,
    ...(seats.length ? [] : [note(ordered ? "Le bâtiment est en chantier." : "Personne ne transporte : les ouvriers portent eux-mêmes.")]),
    h("h3", {}, "À porter"),
    items.length ? squares(items.map((id) => {
      const n = waiting.filter((w) => w.item === id).reduce((a, w) => a + w.n, 0);
      return square({ id, n, title: `${nameOf(v.rules, id)} : ${n}` });
    })) : note("Rien n'attend."),
    ...(kinds.length ? [h("h3", {}, seats.length ? "Un transporteur de plus" : "À construire"), tiles(kinds.map((k) => offer(v, k)))] : []),
  ];
}

const FLOW = {
  normal: ["Laisser faire", "Ils ne déplacent rien exprès entre vos réserves."],
  in: ["Remplir ici", "Ils apportent ici ce que vos autres réserves ont."],
  out: ["Vider d'ici", "Ils emportent ce qui est ici vers vos autres réserves."],
} as const;

// the clicks of these two are read by the window (buildingClicks.ts, `data-set`)
const set = (name: string, list: [id: string, label: string][], now: string): HTMLElement[] =>
  [h("h3", {}, name), choices(list.map(([id, label]) => ({ id, label })), now, () => {}, "set")];

/** "Passe avant les autres ?", for a storage or a workshop. */
export const rankChoice = (first: number): HTMLElement[] =>
  set("Passe avant les autres ?", PRIORITY_WORDS.map((label, n) => [`priority:${n}`, `${PRIORITY_MARKS[n]} ${label}`]), `priority:${first}`);

/** The tab of transport of a storage: what its carriers do, those who carry (`rows`), and its turn. */
export function carriersPart(v: Win, rows: HTMLElement[] = []): HTMLElement[] {
  const { s, rules, p } = v, flow = p.conf?.flow ?? "normal";
  return [
    ...set("Les porteurs", (["normal", "in", "out"] as const).map((f) => [`flow:${f}`, FLOW[f][0]]), `flow:${flow}`),
    note(FLOW[flow][1]),
    ...(carriersReach(s, rules, p) ? [] : [note(`Aucun porteur ne passe ici : ${relayWords(s, rules) ?? "bâtis un relais de porteurs"}.`, "warn")]),
    ...rows,
    ...rankChoice(priorityOf(p)),
  ];
}
