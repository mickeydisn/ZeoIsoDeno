/// <reference lib="webworker" />
/** Grows an arena in this thread, block after block as they are asked for, and draws the pictures of its cards meanwhile. */
import type { Drawings, Kits } from "../fire/stage.ts";
import type { Book } from "../haul/book.ts";
import { type Packed, packArena, type Stood } from "../pack.ts";
import { fill, goalOf, moreThan } from "./fill.ts";
import type { LinkedGame } from "./base.ts";
import type { ArenaGrowing } from "./ground.ts";
import { growingFor, walled } from "./walled.ts";
import { balanceOf, type Need, needsOf, type Shine, shineOf } from "./needs.ts";
import { type Shot, shotOf } from "./shots.ts";
import { type ArenaBlock, type ArenaSave, type ArenaSize, mostOf } from "./types.ts";

/** What it is asked: an arena to open, with the addresses of the kits of its decks (api/deck/<id>.json); then to change it. */
export type ArenaAsk = { open: { save: Pick<ArenaSave, "seed" | "relief" | "decks" | "pieces" | "blocks" | "size" | "most" | "site">; from: string[]; played?: boolean; whole?: boolean | "roofs"; /** Thrown as large as a built one, not as a surprise. */ full?: boolean; /** The linked game it is played in: its ground and its fence are those of that game. */ game?: LinkedGame } } | { add: ArenaBlock } | { undo: true } | { fill: true };
/** What it tells: the arena as it stands, its ticks, shine and blocks; how far the block asked for stands; a picture; no room. */
export type ArenaTold = { packed: Packed } | { needs: Need[] } | { shine: Shine } | { balance: ReturnType<typeof balanceOf> } | { blocks: ArenaBlock[] } | { far: number } | { built: number } | { shot: Shot; id: string } | { refused: string[] } | { book: Book };

/** Faces under this are not seen from where one looks at an arena; those of a picture may be finer. */
const TINY = 0.0015, FINE = 0.0006, SHOT = 184;
/** A played one is sent as it grows: the bare ground, then some steps of it, and it whole is step STEPS. */
const STEPS = 6;

const tell = (t: ArenaTold, move: Transferable[] = []) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(t, move);
let arena: ArenaGrowing, draw: Drawings, was: { stood: Stood; step: number } | undefined, turn = 0, cap = mostOf();
/** A surprise (thrown from its size): its blocks are fewer. */
let surprise = false;
/** Blocks that stood before each change: one step back takes a whole throw away. */
let steps: number[] = [];
/** It is played, not built. */
let played = false;
/** Played in 3D: packed seen from all sides. */
let whole: boolean | "roofs" = false;
let linked: LinkedGame | undefined;

/** The mesh of what stands, what moves with it. */
const send = (p: Packed, step: number, wanted: number) => tell({ packed: { ...p, grows: { step, wanted } } }, [p.position.buffer, p.color.buffer, p.tile.buffer, p.index.buffer, p.grid.level.buffer, p.grid.solid.buffer]);
/** Tells of a played arena on its way to `goal` blocks: at once, then each time it has some more (never fewer: one begun again says nothing). */
function watched(goal: number): () => void {
  const every = Math.max(3, Math.ceil(goal / (STEPS - 1)));
  let next = 0;
  const grew = () => {
    const step = was ? was.step + 1 : 0, n = arena.blocks.length;
    if (!played || n < next || n >= goal || step >= STEPS) return;
    next = n + every;
    const { packed: p, stood } = packArena(arena.stage(draw, true), arena.seed, "medium", arena.decks, was?.stood, whole);
    was = { stood, step }, send(p, step, STEPS);
  };
  grew();
  return grew;
}
function show(): void {
  const step = played ? STEPS : was ? was.step + 1 : 0, { packed: p, stood } = packArena(linked ? walled(linked, arena, draw) : arena.stage(draw, played), arena.seed, "medium", arena.decks, was?.stood, whole);
  was = { stood, step };
  // (its ticks, shine and balance are only shown where one builds; a played one has its shine in what is packed)
  if (!played) tell({ needs: needsOf({ grid: p.grid, start: p.start, arena: p.arena! }) }), tell({ shine: shineOf({ grid: p.grid, arena: p.arena! }) }), tell({ balance: balanceOf({ arena: p.arena! }) });
  tell({ blocks: [...arena.blocks] });
  send(p, step, step);
}
function thrown(size: ArenaSize | number): void {
  let s = arena.seed + ++turn * 7919;
  const goal = typeof size === "number" ? Math.min(cap, size) : goalOf(size, surprise);
  fill(arena, () => (s = (s * 48271) % 2147483647) / 2147483647, draw, goal, cap, played ? (built) => tell({ built }) : undefined, played ? watched(goal) : undefined);
}
async function open({ save, from, played: plays, whole: all, full, game }: Extract<ArenaAsk, { open: unknown }>["open"]): Promise<void> {
  const packs = await Promise.all(from.map(async (address) => {
    const got = await fetch(address);
    if (!got.ok) throw new Error(`les dessins manquent (${got.status})`);
    return await got.json() as { kits: Kits; book?: Book };
  }));
  const kits: Kits = Object.assign({}, ...packs.map((p) => p.kits));
  // (the deck of the deliveries brings the recipes of the rules)
  for (const { book } of packs) if (book) tell({ book });
  was = undefined, turn = 0, played = !!plays, whole = all ?? false, cap = mostOf(save.most), steps = [], surprise = !full && save.size !== undefined, linked = game, arena = growingFor(game, save), draw = arena.drawings(kits, TINY);
  const grew = save.blocks.length ? watched(save.blocks.length) : undefined;
  for (const b of save.blocks) arena.add(b), grew?.();
  if (save.size && !save.blocks.length) thrown(save.size);
  show();
  if (played) return;
  const own = arena, fine = arena.drawings(kits, FINE);
  // one at a time: a block that is asked for goes before
  for (const { target, quarter } of own.dealt.values()) {
    await new Promise((done) => setTimeout(done));
    if (arena !== own) return;
    const shot = shotOf(quarter, target, fine, SHOT);
    if (shot) tell({ shot, id: target }, [shot.data.buffer]);
  }
}

self.onmessage = async ({ data }: MessageEvent<ArenaAsk>) => {
  try {
    if ("open" in data) return await open(data.open);
    if ("add" in data) {
      const stood = arena.blocks.length, got = arena.add(data.add);
      if (!got) return tell({ refused: [data.add.target] });
      steps.push(stood), tell({ far: got.far });
    } else if ("undo" in data) {
      const to = steps.pop() ?? arena.blocks.length - 1;
      while (arena.blocks.length > Math.max(0, to)) arena.undo();
    } else steps.push(arena.blocks.length), thrown(moreThan(arena.built, surprise));
    show();
  } catch (e) {
    // (what is thrown in an async handler never reaches `onerror` by itself)
    setTimeout(() => { throw e; });
  }
};
