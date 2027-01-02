/// <reference lib="dom" />
/** What the windows of the buildings share: is it working, the arm that picks one item, why nobody came. */
import { CAFE_WORK, shopClosed, SHOW_BREAD } from "@iso-engine/game/roads/street.ts";
import { h } from "../../dom.ts";
import { square, squares } from "../kit/goods.ts";
import { button, note, say as line, title } from "../kit/pieces.ts";
import { firesOf } from "@iso-engine/game/people/arrivals.ts";
import { flows } from "@iso-engine/game/goods/flows.ts";
import { count } from "@iso-engine/game/goods/inventory.ts";
import { nameOf } from "@iso-engine/game/rules/lookup.ts";
import type { BuildDef, GameState, Placed, Rules, Stack } from "@iso-engine/game/types.ts";
import { postsFactor } from "@iso-engine/game/research/effects.ts";
import { detailMode, keyName } from "../games/settings.ts";
import { lookOf, MOOD_COLOR } from "../messages/status.ts";
import { bedFree, shortWhy } from "../messages/repair.ts";

type Say = (code: string, vars?: Record<string, string | number>) => string;

/** Has this building a window? (a hut or a fire has nothing to show) */
export const hasWindow = (def: BuildDef | undefined): boolean => !!def && (def.role === "post" || def.role === "depot" || def.role === "relay" || def.role === "school" || !!def.workshop || !!def.shop || !!def.arm);

/** What it makes per minute when nothing stops it, by item. */
export function promised(s: GameState, rules: Rules, def: BuildDef): Stack[] {
  const w = def.workshop, ex = def.extractor;
  if (ex) return [{ id: ex.item, n: Math.round(ex.perMin * postsFactor(s, rules)) }];
  return w ? w.out.map((o) => ({ id: o.id, n: Math.round((o.n * 600) / w.seconds) / 10 })) : [];
}

const SHOP_GAIN = {
  cafe: `Ouverte : ateliers ${CAFE_WORK * 100} % plus rapides.`,
  news: "Ouvert : la recherche avance.",
  theatre: `Ouvert : ${SHOW_BREAD} pains, parfois.`,
};

/** The state of the building: a colour and a sentence. */
export function statusLine(s: GameState, rules: Rules, say: Say, p: Placed): HTMLElement {
  const def = rules.builds.find((b) => b.id === p.build), f = flows(s, rules).buildings.find((b) => b.id === p.id)!, look = lookOf(f, def, rules);
  const dot = (mood: keyof typeof MOOD_COLOR) => h("i", { class: "ui-dot", style: { "--c": MOOD_COLOR[mood] } });
  if (def?.shop) {
    // a shop says what it gives, or why it is closed
    const no = shopClosed(s, p);
    return line(no ?? SHOP_GAIN[def.shop], "", { picture: dot(no ? "wait" : "work") });
  }
  // five words here; the whole sentence of the rules when the mouse stays on it
  return line(shortWhy(rules, def, f), "", { picture: dot(f.why?.code === "switched_off" ? "wait" : look?.mood ?? "work"), title: f.why ? say(f.why.code, f.why.vars) : "" });
}

/** The items worth offering: seen in the game, or already picked. */
const seen = (s: GameState, rules: Rules, p: Placed) =>
  rules.items.filter((i) => !i.tool && ((s.stats.produced[i.id] ?? 0) > 0 || count(s.inventory, i.id) > 0 || p.conf?.only?.includes(i.id) || s.placed.some((q) => q.store.some((x) => x.id === i.id))));

/** The window of an arm: the grid of item pictures, one click and it takes that one alone (buildingClicks.ts). */
export function sorterBody(s: GameState, rules: Rules, p: Placed): HTMLElement[] {
  const picked = p.conf?.only?.[0] ?? "";
  return [
    title("Le bras prend", button({ text: "Tout", mini: true, on: !picked, data: { filter: "" } })),
    squares(seen(s, rules, p).map((i) => square({ id: i.id, title: nameOf(rules, i.id), on: i.id === picked, cls: picked && i.id !== picked ? "off" : "", data: { item: i.id, filter: i.id } }))),
    keysHint(),
  ];
}

/** How to copy these settings to another building. */
export const keysHint = () => note(`${keyName("copier")} : copier les réglages · ${keyName("coller")} : les coller · Alt : ${detailMode.stays ? "réserves, travail, rien" : "les voir"}`);

/** Why nobody came for the place asked, in five words. A free citizen who builds finishes first, then comes. */
export function whyNobody(s: GameState, rules: Rules): string {
  const free = s.citizens.filter((z) => z.job === null);
  if (free.some((z) => z.phase === "build" || z.phase === "toSite")) return "Il finit un chantier.";
  return free.length ? "Il ne peut pas venir." : bedFree(s, rules) ? !firesOf(s, rules).length ? "Aucun feu : personne ne vient." : "Un habitant arrive bientôt." : "Personne n'est libre.";
}

/** How many of an item a reserve can keep back from the carriers; a right click goes to the next. */
const KEEPS = [0, 10, 20, 50, 100];
export const nextKeep = (n: number): number => KEEPS[(KEEPS.indexOf(n) + 1) % KEEPS.length];
