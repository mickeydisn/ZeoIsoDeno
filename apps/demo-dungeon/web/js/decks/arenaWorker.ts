/// <reference lib="webworker" />
/** Grows an arena in this thread, block after block as they are asked for, and draws the pictures of its cards meanwhile. */
import type { Drawings, Kits } from "../fire/stage.ts";
import type { Book } from "../haul/book.ts";
import { type Packed, packArena, type Stood } from "../pack.ts";
import { fill, goalOf, moreThan } from "./fill.ts";
import { ArenaGrowing } from "./ground.ts";
import { balanceOf, type Need, needsOf, type Shine, shineOf } from "./needs.ts";
import { type Shot, shotOf } from "./shots.ts";
import { type ArenaBlock, type ArenaSave, type ArenaSize, mostOf } from "./types.ts";

/** What it is asked: an arena to open, with the addresses of the kits of its decks (api/deck/<id>.json); then to change it. */
export type ArenaAsk = { open: { save: Pick<ArenaSave, "seed" | "relief" | "decks" | "pieces" | "blocks" | "size" | "most">; from: string[]; played?: boolean; whole?: boolean } } | { add: ArenaBlock } | { undo: true } | { fill: true };
/** What it tells: the arena as it stands, its ticks, shine and blocks; how far the block asked for stands; a picture; no room. */
export type ArenaTold = { packed: Packed } | { needs: Need[] } | { shine: Shine } | { balance: ReturnType<typeof balanceOf> } | { blocks: ArenaBlock[] } | { far: number } | { built: number } | { shot: Shot; id: string } | { refused: string[] } | { book: Book };

/** Faces under this are not seen from where one looks at an arena; those of a picture may be finer. */
const TINY = 0.0015, FINE = 0.0006, SHOT = 184;

const tell = (t: ArenaTold, move: Transferable[] = []) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(t, move);
let arena: ArenaGrowing, draw: Drawings, was: { stood: Stood; step: number } | undefined, turn = 0, cap = mostOf();
/** A surprise (thrown from its size): its blocks are fewer. */
let surprise = false;
/** Blocks that stood before each change: one step back takes a whole throw away. */
let steps: number[] = [];
/** It is played, not built. */
let played = false;
/** Played in 3D: packed seen from all sides. */
let whole = false;

function show(): void {
  const step = was ? was.step + 1 : 0, { packed: p, stood } = packArena(arena.stage(draw, played), arena.seed, "medium", arena.decks, was?.stood, whole);
  was = { stood, step };
  // (its ticks, shine and balance are only shown where one builds; a played one has its shine in what is packed)
  if (!played) tell({ needs: needsOf({ grid: p.grid, start: p.start, arena: p.arena! }) }), tell({ shine: shineOf({ grid: p.grid, arena: p.arena! }) }), tell({ balance: balanceOf({ arena: p.arena! }) });
  tell({ blocks: [...arena.blocks] });
  tell({ packed: { ...p, grows: { step, wanted: step } } }, [p.position.buffer, p.color.buffer, p.tile.buffer, p.index.buffer, p.grid.level.buffer, p.grid.solid.buffer]);
}
function thrown(size: ArenaSize | number): void {
  let s = arena.seed + ++turn * 7919;
  fill(arena, () => (s = (s * 48271) % 2147483647) / 2147483647, draw, typeof size === "number" ? Math.min(cap, size) : goalOf(size, surprise), cap, played ? (built) => tell({ built }) : undefined);
}
async function open({ save, from, played: plays, whole: all }: Extract<ArenaAsk, { open: unknown }>["open"]): Promise<void> {
  const packs = await Promise.all(from.map(async (address) => {
    const got = await fetch(address);
    if (!got.ok) throw new Error(`les dessins manquent (${got.status})`);
    return await got.json() as { kits: Kits; book?: Book };
  }));
  const kits: Kits = Object.assign({}, ...packs.map((p) => p.kits));
  // (the deck of the deliveries brings the recipes of the rules)
  for (const { book } of packs) if (book) tell({ book });
  was = undefined, turn = 0, played = !!plays, whole = !!all, cap = mostOf(save.most), steps = [], surprise = save.size !== undefined, arena = new ArenaGrowing(save).grow(save.blocks), draw = arena.drawings(kits, TINY);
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
