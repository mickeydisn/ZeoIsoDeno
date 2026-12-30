/** What each kind of inhabitant asks for. A lack punishes nobody: the bonus of that kind simply sleeps. Pure. */
import { tagged } from "../rules/lookup.ts";
import { type Kind } from "./cityRules.ts";
import { tileKey } from "../roads/graph.ts";
import { count } from "../goods/inventory.ts";
import { amountOf } from "../goods/piles.ts";
import { buildOf } from "../rules/lookup.ts";
import type { SeatUse } from "../types/life.ts";
import type { BuildDef, GameState, Placed, Rules } from "../types.ts";

/** Pieces of `item` in the bag and in every reserve. */
export function inReserve(s: GameState, rules: Rules, item: string): number {
  const depot = new Set(rules.builds.filter((b) => b.role === "depot").map((b) => b.id));
  return s.placed.reduce((n, p) => n + (p.built && depot.has(p.build) ? amountOf(p.store, item) : 0), count(s.inventory, item));
}

export const hasBuilt = (s: GameState, ids: string[]) => s.placed.some((p) => p.built && ids.includes(p.build));

/** Something built whose rules pass this test, a part of a composed building too. */
const hasSuch = (s: GameState, rules: Rules, test: (b: BuildDef) => boolean) => {
  const ids = rules.builds.filter(test).map((b) => b.id);
  return hasBuilt(s, ids);
};

/** People can drink, or rest, at a decoration grown inside a composed building (a court with its trees, a garden). */
const hasSeat = (s: GameState, rules: Rules, use: SeatUse) =>
  s.placed.some((p) => p.built && p.grow?.done.some((u) => u.n > 0 && buildOf(rules, p.build)?.grows?.kinds.find((k) => k.id === u.kind)?.seats?.does.includes(use)));

/** The citizens of each kind, by the piece of the home they live in (`Citizen.lives`). */
export function peopleByKind(s: GameState): Record<Kind, number> {
  const out = { villager: 0, craftsman: 0, townsman: 0 };
  for (const z of s.citizens) out[z.lives?.kind ?? "villager"]++;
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
    need(inReserve(s, rules, "bread") > 0 || hasSuch(s, rules, (b) => !!b.workshop?.out.some((o) => o.id === "bread")), "du pain");
    need(inReserve(s, rules, "cloth") > 0, "du tissu");
    need(hasBuilt(s, tagged(rules, "fountain")) || hasSeat(s, rules, "drink"), "une fontaine");
  } else {
    need((rules.settings.foods ?? []).filter((id) => inReserve(s, rules, id) > 0).length >= 3, "3 sortes de repas");
    need(hasBuilt(s, tagged(rules, "lamp")), "un réverbère");
    need(hasSuch(s, rules, (b) => !!b.school), "un lieu de savoir");
    need(hasBuilt(s, [...tagged(rules, "garden"), ...tagged(rules, "fountain")]) || hasSeat(s, rules, "rest"), "un jardin");
    const homes = new Set(s.citizens.flatMap((z) => z.lives?.kind === "townsman" ? [z.lives.home] : []));
    need(s.placed.every((p) => !homes.has(p.id) || paved(s, p)), "une rue pavée devant chez eux");
  }
  return out;
}
