/// <reference lib="dom" />
/** The part of a building's window for the machines: lines of extrasInfo.ts, upgrade and reconversion. */
import { itemPicture } from "../kit/goods.ts";
import { button, note, say as line } from "../kit/pieces.ts";
import { say } from "@iso-engine/game/rules.ts";
import { catchable, haulOf, headsOf, herdFactor, PAIR } from "@iso-engine/game/work/herds.ts";
import { centerOf } from "@iso-engine/game/roads/graph.ts";
import { launchMissing, launchNeeds, padRoom } from "@iso-engine/game/goals/ending.ts";
import { count } from "@iso-engine/game/goods/inventory.ts";
import type { Action, GameState, Placed, Rules, Stack } from "@iso-engine/game/types.ts";
import { isViaduct } from "./viaductText.ts";
import { extrasLines } from "./extrasInfo.ts";
import { wordOf } from "@iso-engine/game/rules/lookup.ts";

/** What a building says of itself beyond its work: its power, what it holds, the launch pad. */
export function buildingExtras(s: GameState, rules: Rules, p: Placed, act: (a: Action) => void): HTMLElement[] {
  const given = p.gear ? rules.items.find((i) => i.id === p.gear)?.name : undefined;
  return [...padRows(s, rules, p, act), ...[...extrasLines(s, rules, p), ...(given ? [`Outil du poste : ${given}`] : [])].map((t) => note(t))];
}

/** What the bag holds that the launch pad still waits for. */
export const padGoods = (s: GameState, rules: Rules, p: Placed): Stack[] =>
  launchNeeds(rules).map((c) => ({ id: c.id, n: Math.min(count(s.inventory, c.id), padRoom(rules, p, c.id)) })).filter((c) => c.n > 0);

/** The launch pad: what it holds of its cargo, the buttons that load it from the bag, and the start. */
function padRows(s: GameState, rules: Rules, p: Placed, act: (a: Action) => void): HTMLElement[] {
  if (!p.built || rules.builds.find((b) => b.id === p.build)?.role !== "launchpad") return [];
  if (s.ended) return [note("La capsule est partie. La vie du village continue.")];
  if (s.launch) return [note("Décollage !")];
  const goods = padGoods(s, rules, p), ready = !launchMissing(s, rules).length;
  const small = (text: string, data: Record<string, string>, press: () => void, off = false) => button({ text, mini: true, data, off: off && "la cargaison n'est pas complète", press });
  return [
    ...launchNeeds(rules).map((c) => {
      const have = Math.min(c.n, p.store.find((x) => x.id === c.id)?.n ?? 0), bag = goods.find((g) => g.id === c.id);
      return line(`${have >= c.n ? "✔" : "■"} ${wordOf(rules, c.id)} : ${have} / ${c.n}`, "", {
        picture: itemPicture(c.id), actions: [bag ? small(`Déposer ${bag.n}`, { load: c.id }, () => act({ type: "deposit", id: p.id, item: c.id, n: bag.n })) : null],
      });
    }),
    ...(goods.length > 1 ? [small("Tout déposer", { load: "all" }, () => goods.forEach((g) => act({ type: "deposit", id: p.id, item: g.id, n: g.n })))] : []),
    button({ text: "Lancer la capsule", kind: "go", data: { launch: "1" }, off: !ready && "la cargaison n'est pas complète", press: () => act({ type: "launch" }) }),
  ];
}

/** A pen or a stable: its beasts, what they change, and the two ways to get a pair. A relay: what a stable gives it. */
export function beastRows(s: GameState, rules: Rules, p: Placed, act: (a: Action) => void): HTMLElement[] {
  const def = rules.builds.find((b) => b.id === p.build);
  const pc = (n: number) => `${Math.round(n * 100)} %`;
  if (def?.role === "relay") {
    const haul = haulOf(s, rules, p.id);
    return haul.load > 1 || haul.speed > 1 ? [note(`Attelage : charge +${pc(haul.load - 1)}, vitesse +${pc(haul.speed - 1)}`)] : [];
  }
  const herd = def?.herd;
  if (!herd || !p.built) return [];
  const n = headsOf(p, herd), rows: HTMLElement[] = [note(`${herd.name} : ${n} / ${herd.max}`)];
  if (def.haul) rows.push(note(`Porteurs à ${def.haul.radius} cases : charge +${pc(def.haul.load)}, vitesse +${pc(def.haul.speed)}${n < PAIR ? " (il faut deux bêtes)" : ""}`));
  else if (n < PAIR) rows.push(note(say(rules, "no_beasts")));
  else rows.push(note(`Allure de l'enclos : ${pc(herdFactor(def, p))}`));
  if (n + PAIR > herd.max) return rows;
  const price = herd.buy.map((c) => `${c.n} ${wordOf(rules, c.id)}`).join(", ");
  const wild = catchable(s, herd, centerOf(p)).length;
  const get = (how: "catch" | "buy", text: string) => button({ text, mini: true, data: { change: how }, press: () => act({ type: "stock", id: p.id, how }) });
  if (wild >= PAIR) rows.push(get("catch", "Attraper deux bêtes (gratuit)"));
  rows.push(get("buy", `Acheter deux bêtes (${price})`));
  return rows;
}

/** A building with something to show here, even without a post or a store. */
export const hasExtras = (rules: Rules, build: string): boolean => {
  const d = rules.builds.find((b) => b.id === build);
  return !!d && !!(isViaduct(rules, build) || d.power || d.pole || d.light || d.robots || d.upgrades || d.reconvert || d.extractor || d.levels || d.herd || d.role === "relay" || d.role === "launchpad");
};
