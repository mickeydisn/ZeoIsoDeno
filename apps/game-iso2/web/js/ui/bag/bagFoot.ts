/** The foot of a building's tab that receives goods: what it holds apart, « Ton sac », and the buttons that move it all. */
import { buildOf } from "@iso-engine/game/rules/lookup.ts";
import { count } from "@iso-engine/game/goods/inventory.ts";
import { button } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { FAR, fillMoves, idsOf, tooFar } from "../../../../../../libs/web/gameUi/windows/moveGoods.ts";
import { bagRow, farNote, inside } from "../../../../../../libs/web/gameUi/windows/moveRow.ts";
import type { Tab } from "../parts/tabs.ts";
import type { Win } from "../parts/win.ts";

/** The tabs that receive goods; « reserve » has its own foot (quarter/inventoryTab.ts). */
const RECEIVE = ["travail", "recherche", "capsule", "infos", "ateliers", "habitants"];

export interface Foot {
  why?(item: string): string;
  /** A storage: « Tout ranger ici ». */
  store?: boolean;
  give?(): void;
}

/** « Remplir » (what the recipes need) and « Tout prendre » (the products), when there is something to move. */
function workButtons(v: Win): HTMLElement[] {
  const { s, rules, p, on } = v;
  const works = idsOf(s, p.id).map((id) => s.placed.find((q) => q.id === id)!).filter((q) => q.built && buildOf(rules, q.build)?.workshop);
  const fill = new Map<string, number>();
  for (const q of works) for (const item of fillMoves(s, rules, q.id)) if (!fill.has(item)) fill.set(item, q.id);
  const done = works.flatMap((q) => q.store.filter((x) => x.n > 0).map((x) => ({ of: q.id, item: x.id, n: x.n })));
  const far = tooFar(s, rules, p.id) && FAR;
  return [
    ...(fill.size ? [button({ text: "Remplir", mini: true, kind: "go", title: "Mettre ce que les recettes demandent", off: far, data: { do: "fill" }, press: () => fill.forEach((id, item) => on.deposit(id, item, count(s.inventory, item))) })] : []),
    ...(done.length ? [button({ text: "Tout prendre", mini: true, title: "Prendre tout ce qui a été fait", off: far, data: { do: "takeall" }, press: () => done.forEach((x) => on.take(x.of, x.item, x.n)) })] : []),
  ];
}

export function bagFoot(v: Win, o: Foot = {}): HTMLElement[] {
  const { s, rules, p, ui } = v, open = ui.open.includes("sac");
  const flip = () => {
    ui.open = open ? ui.open.filter((k) => k !== "sac") : [...ui.open, "sac"];
    v.redraw();
  };
  let buttons = o.store || !p.built ? [] : workButtons(v);
  if (o.store) {
    const fit = [...new Set(s.inventory.slots.map((x) => x.id))].filter((id) => !o.why?.(id));
    const off = tooFar(s, rules, p.id) ? FAR : !fit.length && "rien à ranger";
    buttons = [button({ text: "Tout ranger ici", mini: true, kind: "go", off, press: () => fit.forEach((id) => v.on.deposit(p.id, id, count(s.inventory, id))) })];
  }
  return [...inside(s, rules, p.id), ...bagRow(s, rules, p.id, { open, flip, why: o.why, give: o.give, buttons })];
}

/** Every tab that receives goods says if the player is too far, and ends with its foot. */
export const withBag = (v: Win, tabs: Tab[]): Tab[] => {
  const far = () => farNote(v.s, v.rules, v.p, () => v.on.goTo(v.p.id));
  return tabs.map((t) => {
    if (t.id === "reserve") return { ...t, body: () => [...far(), ...t.body()] };
    if (!RECEIVE.includes(t.id)) return t;
    return { ...t, body: () => [...far(), ...t.body(), ...bagFoot(v)] };
  });
};
