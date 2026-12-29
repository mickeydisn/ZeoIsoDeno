/// <reference lib="webworker" />
/** Grows a town in this thread, block after block as they are asked for, and draws the pictures of its cards meanwhile. */
import { drawingsOf, type Kits } from "../fire/stage.ts";
import { type Packed, packTown, type Stood, type Wanted } from "../pack.ts";
import type { TownBook } from "./book.ts";
import { type Shot, shotOf } from "./shots.ts";
import { Growing } from "./stage.ts";
import { type TownId, TOWNS } from "./towns.ts";

/** What it is asked: a town to begin, with the address of its kits; then blocks, by what the engine grows, toward a tile. */
export type TownAsk = { open: Wanted & { from: string } } | { add: string[]; toward?: [number, number] };
/** What it tells: the rules of the blocks, the town as it stands, a picture, or that some blocks found no room. */
export type TownTold = { book: TownBook } | { packed: Packed } | { shot: Shot; id: string } | { refused: string[] };

/** Faces under this are not seen from where one looks at a town, square tiles; those of a picture may be finer. */
const TINY = 0.0015, FINE = 0.0006, SHOT = 184;

const tell = (t: TownTold, move: Transferable[] = []) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(t, move);
let town: Growing, draw: ReturnType<typeof drawingsOf>, was: { stood: Stood; step: number } | undefined, size: Wanted["size"];

function show(): void {
  const step = was ? was.step + 1 : 0, { packed: p, stood } = packTown(town.id, town.stage(draw), town.seed, size, was?.stood);
  was = { stood, step };
  tell({ packed: { ...p, grows: { step, wanted: step } } }, [p.position.buffer, p.color.buffer, p.tile.buffer, p.index.buffer, p.grid.level.buffer, p.grid.solid.buffer]);
}
async function open({ from, ...w }: Wanted & { from: string }): Promise<void> {
  const id = w.id as TownId, got = await fetch(from);
  if (!got.ok) throw new Error(`les dessins ou les règles manquent (${got.status})`);
  const { kits, book } = await got.json() as { kits: Kits; book: TownBook };
  size = w.size, draw = drawingsOf(TOWNS[id].from, kits, TINY), town = new Growing(id, w.seed, w.relief);
  tell({ book }), show();
  // one at a time: a block that is asked for goes before
  const fine = drawingsOf(TOWNS[id].from, kits, FINE);
  for (const p of book.pieces) {
    await new Promise((done) => setTimeout(done));
    const shot = shotOf(id, p.target, fine, SHOT);
    if (shot) tell({ shot, id: p.id }, [shot.data.buffer]);
  }
}

self.onmessage = async ({ data }: MessageEvent<TownAsk>) => {
  try {
    if ("open" in data) return await open(data.open);
    const refused = data.add.filter((t) => !town.add(t, data.toward));
    if (refused.length) tell({ refused });
    if (refused.length < data.add.length) show();
  } catch (e) {
    // (what is thrown in an async handler never reaches `onerror` by itself)
    setTimeout(() => { throw e; });
  }
};
