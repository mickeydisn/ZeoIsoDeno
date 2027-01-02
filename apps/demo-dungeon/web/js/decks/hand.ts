/** The rules of screen C of « Ma belle arène »: the cards of a turn, how many blocks, when it is done. Pure, the same for the same seed. */
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import type { Need } from "./needs.ts";
import { type ArenaSave, type ArenaSize, BLOCKS_MOST, type DeckId, type Effect, SIZES_AT } from "./types.ts";

/** Blocks an arena has at least, and at most; cards of a turn; tiles off its flag a block is told about. */
export const LEAST = SIZES_AT.small, MOST = BLOCKS_MOST, CARDS = 3, OFF = 6;

/** Ticks all ticked and as many blocks as it takes. */
export const readyOf = (needs: readonly Need[], blocks: number): boolean => blocks >= LEAST && blocks <= MOST && needs.length > 0 && needs.every((n) => n.ok);

/** The cards of a turn: one answers what is lacking, if a piece can; what is not built yet comes more often. */
export function handOf(pieces: readonly { target: string; does: readonly Effect[] }[], built: readonly string[], needs: readonly Need[], seed: number): string[] {
  const rng = subRng(seed, "arena cards"), over = new Set(needs.filter((n) => n.over).map((n) => n.wants));
  let left = pieces.filter((p) => !p.does.some((e) => over.has(e.id)));
  if (left.length < CARDS) left = [...pieces];
  const hand: string[] = [];
  const draw = (from: typeof left) => {
    const heft = (t: string) => 1 / (1 + built.filter((b) => b === t).length);
    let at = rng() * from.reduce((s, p) => s + heft(p.target), 0);
    const p = from.find((p) => (at -= heft(p.target)) <= 0) ?? from.at(-1);
    if (p) hand.push(p.target), left = left.filter((o) => o !== p);
  };
  const wants = needs.filter((n) => !n.ok && !n.over && n.wants).map((n) => n.wants);
  if (wants.length) {
    const want = wants[Math.floor(rng() * wants.length)];
    draw(left.filter((p) => p.does.some((e) => e.id === want)));
  }
  while (hand.length < CARDS && left.length) draw(left);
  return hand;
}

/** "Arène 3": the first number no other one has. */
export function nameFor(all: readonly Pick<ArenaSave, "name">[]): string {
  let n = 1;
  while (all.some((a) => a.name === `Arène ${n}`)) n++;
  return `Arène ${n}`;
}
export function newArena(all: readonly Pick<ArenaSave, "name">[], decks: DeckId[], pieces: string[], seed: number, made: number, where: { relief: ArenaSave["relief"]; size: ArenaSize }): ArenaSave {
  return { v: 1, id: `${made.toString(36)}-${seed.toString(36)}`, name: nameFor(all), seed, relief: where.relief, most: where.size, decks, pieces, blocks: [], shine: 0, complete: false, best: {}, made };
}
