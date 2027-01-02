/**
 * The money of « La Fonderie »: what things made and delivered bring, what the pieces of the tracks cost. What one has is all
 * that was earned less the tracks that stand: a piece taken down is paid back in full. Pure.
 */
import { groundOf } from "./ground.ts";
import { type Make, type Piece, type Plant, STEP, type Want } from "./types.ts";

export const START = 800;
/** A thing made; an order served (and so much more for each one after). */
export const MADE = 10, SERVED = 200, MORE = 75;
export const COST: Record<Make, number> = {
  belt: 4, slide: 15, drop: 25, dive: 50, hill: 20, twist: 60, lift: 20, elevator: 20, brake: 10, launch: 30, jump: 40, loop: 60, bigloop: 110, wash: 30, join: 40, unwrap: 30, pack: 30, paint: 35, stamp: 35, ribbon: 35,
};
/** One more for each level it stands over the ground: its legs. */
export const costOf = (p: Plant, path: readonly Piece[]): number =>
  path.reduce((n, q) => q.fixed !== undefined ? n : n + COST[q.make] * (q.up ? q.up / STEP : 1) + Math.max(0, q.h - groundOf(p, q.cell)), 0);
export const cash = (p: Plant): number => Math.floor(p.earned - p.tracks.reduce((n, t) => n + costOf(p, t.path), 0));
/** What the great work pays for a thing: more when it asks more, more when it comes excited. */
export const priceOf = (want: Want, pep: number): number =>
  Math.round(25 + 10 * [want.with, want.paint, want.stamp, want.ribbon, want.clean, want.pep].filter(Boolean).length + pep / 2);
