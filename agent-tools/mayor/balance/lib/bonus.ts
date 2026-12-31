/**
 * What the people sent to a village add to its exchanges: as the engine does today (trade/deals.ts, `amounts`), and as proposed.
 * Imported by ranks.ts, tradeGains.ts and propose/villages.ts; prints nothing.
 */
import { CRAFT_MORE, TRADE_SOONER, VILLAGE_STEPS } from "../../../../libs/engine/game/towns/settlers.ts";
import { STORE_STACK } from "../../../../libs/engine/game/goods/stacks.ts";
import type { ExchangeDef } from "../../../../libs/engine/game/types/world.ts";

export type Regle = "moteur" | "propose";
export interface Etat { taille: 1 | 2 | 3; rang: number; choix?: "trade" | "craft" }
/** Proposed: one tenth more of the goods for each rank, one tenth for the crafts. */
export const PAR_RANG = 0.1, METIERS = 0.1, RANGS = VILLAGE_STEPS.length;
/** Every state of a village; a choice is only made from rank 1. */
export const ETATS: Etat[] = ([1, 2, 3] as const).flatMap((taille) => Array.from({ length: RANGS + 1 }, (_, rang) => rang).flatMap((rang) => (rang ? [undefined, "trade", "craft"] as const : [undefined]).map((choix) => ({ taille, rang, choix }))));
export const facteur = (r: Regle, e: Etat): number => r === "moteur" ? Math.max(1, e.rang) * (e.choix === "craft" ? CRAFT_MORE : 1) : 1 + PAR_RANG * e.rang + (e.choix === "craft" ? METIERS : 0);
/** The most the proposed rule adds, on the goods of a trip and on those of an age (the shorter trips of "Commerce"). */
export const PLUS = 1 + PAR_RANG * RANGS + METIERS, VOLUME = Math.max(PLUS, (1 + PAR_RANG * RANGS) / TRADE_SOONER);
export const trajetDe = (secondes: number, e: Etat): number => secondes * (e.choix === "trade" ? TRADE_SOONER : 1);

/** One trip of merchants. Proposed: rounded down, so that a small deal never doubles. */
export function voyage(r: Regle, x: ExchangeDef, e: Etat): { paye: number; recoit: number } {
  const n = x.give.n * e.taille * facteur(r, e);
  return { paye: x.want.n * e.taille, recoit: r === "moteur" ? Math.ceil(n) : Math.floor(n + 1e-9) };
}
/** Trains swap whole exchanges of size 1, as many as a stack has room for. Today each is rounded up; proposed: the total is rounded down. */
export function quai(r: Regle, x: ExchangeDef, e: Etat): { paye: number; recoit: number } {
  const un = r === "moteur" ? Math.ceil(x.give.n * facteur(r, e)) : x.give.n * facteur(r, e), fois = Math.floor(STORE_STACK / un + 1e-9);
  return { paye: fois * x.want.n, recoit: Math.floor(fois * un + 1e-9) };
}
