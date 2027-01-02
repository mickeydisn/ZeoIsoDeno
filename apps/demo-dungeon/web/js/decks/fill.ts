/** Which pieces of the decks are dealt, and a whole arena thrown at once. Pure: the same seed or `rng` gives the same. */
import type { Drawings } from "../fire/stage.ts";
import { subRng } from "@iso-engine/asset/voxelEnv/params.ts";
import { DECKS } from "./decks.ts";
import type { ArenaGrowing } from "./ground.ts";
import { groundOf, type Need, needsOf } from "./needs.ts";
import { type ArenaBlock, type ArenaSize, BLOCKS_MOST, type DeckId, type DeckPiece, type DeckTier, SIZES_AT, WAYS } from "./types.ts";

/** Never more kinds than this in an arena, nor than so many of one deck. */
export const KINDS_MOST = 18, PER_DECK = 6;
const RANK: Record<DeckTier, number> = { shut: 1, bronze: 1, silver: 2, gold: 3 };

function rngOf(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffled<T>(list: readonly T[], rng: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The kinds of 3 or 4 decks, each at its tier: what it cannot do without first, the rest by the seed.
 * `half` (a surprise): each deck brings half of its building and decor kinds, round up, at least one, drawn by the seed; its needs and landmark stay. */
export function deal(decks: readonly DeckId[], tiers: Partial<Record<DeckId, DeckTier>>, seed: number, half = false): string[] {
  const each = Math.min(PER_DECK, Math.floor(KINDS_MOST / decks.length)), rng = rngOf(seed), out = new Set<string>();
  for (const [slot, id] of decks.entries()) {
    const { pieces, needs } = DECKS[id], allowed = pieces.filter((p) => ({ bronze: 1, silver: 2, gold: 3 })[p.tier] <= RANK[tiers[id] ?? "bronze"]);
    if (half) {
      // (half of its pieces, round up, at least one: its needs first, then the rest drawn by the seed and the slot, so the same deck twice brings other halves)
      const most = Math.max(1, Math.ceil(allowed.length / 2)), first = [...new Set(needs)], draw = subRng(seed, `half ${slot} ${id}`);
      const drawn = shuffled(allowed, draw).map((p: DeckPiece) => p.target).filter((t) => !first.includes(t));
      for (const t of [...first, ...drawn].slice(0, Math.max(most, first.length))) out.add(t);
      continue;
    }
    let had = 0;
    for (const t of [...needs, ...shuffled(allowed, rng).map((p: DeckPiece) => p.target)]) {
      if (had >= each || out.has(t)) continue;
      out.add(t), had++;
    }
  }
  return [...out];
}

/** Blocks of a whole arena thrown at once, a few more or less. */
export const THROWN: Record<ArenaSize, number> = { small: 14, medium: 25, large: 38 };
/** The same for a surprise: about a tenth fewer blocks on medium, and a bit more on large, so its town is smaller. */
export const THROWN_SURPRISE: Record<ArenaSize, number> = { small: 14, medium: 22, large: 33 };
/** The blocks a thrown arena aims at: a surprise has its own, smaller, figures. */
export const goalOf = (size: ArenaSize, surprise: boolean): number => (surprise ? THROWN_SURPRISE : THROWN)[size];
/** Times it begins again. */
const TURNS = 6;

/** One step larger than an arena of so many buildings: that many blocks. */
export const moreThan = (blocks: number, surprise = false): number => {
  const goal = surprise ? THROWN_SURPRISE : THROWN;
  return blocks < SIZES_AT.small ? goal.small : blocks < SIZES_AT.medium ? goal.medium : blocks < SIZES_AT.large ? goal.large : BLOCKS_MOST;
};

/** An arena of that size (or of so many blocks), coherent and of `cap` blocks at most, over what stands already: `arena` holds it at the end. Where none is found, the nearest to it: the player ends it by hand. `grew` hears of each block laid. */
export function fill(arena: ArenaGrowing, rng: () => number, draw: Drawings, size: ArenaSize | number = "small", cap = BLOCKS_MOST, far?: (share: number) => void, grew?: () => void): ArenaBlock[] {
  const stood = arena.blocks.length, kept = [...arena.blocks], goal = typeof size === "number" ? size : THROWN[size], had = new Set(kept.map((b) => b.target)), before = kept.filter((b) => !WAYS.includes(b.target)).length;
  const all = [...arena.dealt.values()], pick = <T>(l: readonly T[]) => l[Math.floor(rng() * l.length)];
  const about = (x: number, y: number): [number, number] => [Math.round(x + (rng() - 0.5) * 8), Math.round(y + (rng() - 0.5) * 8)];
  let best: { blocks: ArenaBlock[]; ok: number } = { blocks: [], ok: -1 };
  // how far it stands, 0 to 1, never back
  let said = 0, from = 0, to = 0.85;
  const say = (share: number) => { const s = from + (to - from) * share; if (s > said) far?.(said = s); };
  for (let turn = 0; turn < TURNS; turn++) {
    // (begun again, it has a part of what is left)
    from = said, to = turn ? said + (1 - said) / 2 : 0.85;
    while (arena.blocks.length > stood) arena.undo();
    const most = Math.min(cap, goal + 6) + stood - before, many = Math.max(0, Math.min(cap, goal + Math.floor(rng() * 4) - (turn > 2 ? 3 : 0)) - before);
    const first = arena.decks.flatMap((d) => DECKS[d].needs).filter((t) => arena.dealt.has(t) && !had.has(t)), rest = shuffled(all.map((d) => d.target).filter((t) => !first.includes(t) && !had.has(t)), rng);
    // each deck has its share: in turn, one of its kinds
    const own = arena.decks.map((deck) => all.filter((d) => d.deck === deck && !d.roles.includes("landmark"))).filter((l) => l.length), list = [...first, ...rest];
    for (let i = 0; list.length < many; i++) list.push(pick(own[i % own.length]).target);
    for (const [i, target] of list.slice(0, many).entries()) arena.add({ target, at: null }), grew?.(), say(0.95 * (i + 1) / many);
    let needs: Need[] = needsOf(groundOf(arena.stage(draw), arena.decks));
    say(0.96);
    for (let tries = 0; tries < 10 && !needs.every((n) => n.ok) && !needs.some((n) => n.over) && arena.blocks.length < most; tries++) {
      const { wants, at } = pick(needs.filter((n) => !n.ok)), able = all.filter((d) => d.does.some((e) => e.id === wants));
      arena.add({ target: pick(able.length ? able : all).target, at: at ? about(at.x, at.y) : null });
      grew?.();
      needs = needsOf(groundOf(arena.stage(draw), arena.decks)), say(0.96 + 0.004 * (tries + 1));
    }
    if (needs.every((n) => n.ok)) return [...arena.blocks];
    const ok = needs.filter((n) => n.ok).length;
    if (ok > best.ok) best = { blocks: [...arena.blocks], ok };
  }
  arena.grow(best.blocks);
  return [...arena.blocks];
}
