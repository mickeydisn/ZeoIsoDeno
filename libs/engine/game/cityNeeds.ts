/** What each kind of inhabitant asks for. A lack punishes nobody: the bonus of that kind simply sleeps. Pure. */
import { FOUNTAINS, type Kind, KIND_OF_HOME, LAMPS, PARKS } from "./cityRules.ts";
import { tileKey } from "./graph.ts";
import { count } from "./inventory.ts";
import { amountOf } from "./walking.ts";
import type { GameState, Placed, Rules } from "./types.ts";

/** Pieces of `item` in the bag and in every reserve. */
export function inReserve(s: GameState, rules: Rules, item: string): number {
  const depot = new Set(rules.builds.filter((b) => b.role === "depot").map((b) => b.id));
  return s.placed.reduce((n, p) => n + (p.built && depot.has(p.build) ? amountOf(p.store, item) : 0), count(s.inventory, item));
}

export const hasBuilt = (s: GameState, ids: string[]) => s.placed.some((p) => p.built && ids.includes(p.build));

export const kindOfHome = (build: string): Kind => KIND_OF_HOME[build] ?? "villager";

/** The citizens of each kind, by the home they live in. */
export function peopleByKind(s: GameState): Record<Kind, number> {
  const homes = new Map(s.placed.map((p) => [p.id, kindOfHome(p.build)]));
  const out = { villager: 0, craftsman: 0, townsman: 0 };
  for (const z of s.citizens) out[homes.get(z.home) ?? "villager"]++;
  return out;
}

/** A paved path runs along one side of the home. */
export const paved = (s: GameState, p: Placed) =>
  p.cells.some((k) => [[0, 1], [1, 0], [0, -1], [-1, 0]].some(([dx, dy]) => {
    const t = s.paths[tileKey(k.x + dx, k.y + dy)];
    return t === "stone" || t === "flagstone" || t === "asphalt";
  }));

/** What a kind lacks now, in the player's words (empty: content). */
export function lacks(s: GameState, rules: Rules, kind: Kind): string[] {
  const out: string[] = [];
  const need = (ok: boolean, word: string) => ok || out.push(word);
  if (kind === "villager") {
    need((s.needs?.food ?? 1) >= 1, "à manger");
    need((s.needs?.warmth ?? 1) >= 1, "du chaud");
    need((s.needs?.sleep ?? 1) >= 1, "une maison près du travail");
  } else if (kind === "craftsman") {
    need(inReserve(s, rules, "bread") > 0 || hasBuilt(s, ["bakery"]), "du pain");
    need(inReserve(s, rules, "cloth") > 0, "du tissu");
    need(hasBuilt(s, FOUNTAINS), "une fontaine");
  } else {
    need((rules.settings.foods ?? []).filter((id) => inReserve(s, rules, id) > 0).length >= 3, "3 sortes de repas");
    need(hasBuilt(s, LAMPS), "un réverbère");
    need(hasBuilt(s, ["school"]), "une école");
    need(hasBuilt(s, PARKS), "un jardin");
    need(s.placed.filter((p) => p.built && kindOfHome(p.build) === "townsman").every((p) => paved(s, p)), "une rue pavée");
  }
  return out;
}
