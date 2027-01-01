/// <reference lib="webworker" />
/**
 * The thread of « Sept âges, une nuit »: the drawings of the decks of a surprise, one at a time and each tried again; the town
 * grown on the engine (growing.ts), its next block made ahead; the pictures of the cards and the monsters, those of the next chapter made while one plays.
 */
import { FOLK } from "../beasts/catalog.ts";
import { quarterOf } from "../decks/decks.ts";
import { kitDecksOf } from "../decks/ground.ts";
import { type Shot, shotOf } from "../decks/shots.ts";
import type { ArenaSave, DeckId } from "../decks/types.ts";
import { isPlace, placeDrawings } from "../decks/places.ts";
import { type Drawings, drawingsOf, type Kits } from "../fire/stage.ts";
import { bake, type Baked } from "./bake.ts";
import { type Added, Growing, type Stands } from "./growing.ts";
import { type Plan, planOf } from "./plan.ts";

export type HordeAsk =
  /** `from`: the address of the drawings of each deck of the game; `whole`: a 3D night. */
  | { open: { seed: number; arena?: ArenaSave; from: Record<string, string>; whole: boolean } }
  /** The same surprise again, its town empty. */
  | { reset: true }
  /** The town grows by one block; `near`: where the hero stands, then each monster, x then y. */
  | { grow: { near: number[] } };
export type HordeTold =
  | { share: number }
  | { ready: { seed: number; heart: number[]; mark: string } & Stands }
  /** The block grown; null: none found room. */
  | { added: (Added & { target: string }) | null }
  /** The figures of the monsters of a chapter: hunter, breaker, thrower, each by the parts of its walk. */
  | { figures: Baked[][]; chapter: number }
  /** The picture of a piece: it may be offered. */
  | { shot: Shot; target: string }
  | { failed: string };

const tell = (t: HordeTold, move: Transferable[] = []) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(t, move);
const SHOT = 200, FINE = 0.0006;
/** A small server refuses some of many calls at once: one call at a time, each tried again. */
const TRIES = 5, PATIENCE = 12000;
const had = new Map<string, Kits>();
async function kitsAt(url: string): Promise<Kits> {
  for (let left = TRIES;; left--) {
    try {
      const got = had.get(url);
      if (got) return got;
      const answer = await fetch(url, { signal: AbortSignal.timeout?.(PATIENCE) });
      if (!answer.ok) throw new Error(`les dessins manquent (${answer.status})`);
      const { kits } = await answer.json() as { kits: Kits };
      return had.set(url, kits), kits;
    } catch (e) {
      if (left <= 1) throw e;
      await new Promise((again) => setTimeout(again, 500));
    }
  }
}

let town: Growing | undefined, plan: Plan, kits: Kits, whole = false, turn = 0, baked: number[] = [];
/** The next block, made ahead; undefined: not yet. */
let next: ReturnType<Growing["grow"]> | undefined;
let ahead: number | undefined;
const fine = new Map<string, Drawings>();
const yields = () => new Promise((done) => setTimeout(done));

function discard(): void {
  clearTimeout(ahead), next = undefined;
}
/** Once nothing else waits. */
function prepare(): void {
  clearTimeout(ahead);
  ahead = setTimeout(() => {
    try {
      if (next === undefined) next = town?.grow();
    } catch (e) {
      tell({ failed: e instanceof Error ? e.message : String(e) });
    }
  });
}
function grow(near: number[]): void {
  if (!town) return tell({ added: null });
  // (asked before it was made ahead: it is made now)
  const added = next === undefined ? town.grow() : next;
  next = undefined;
  if (added && near.length) town.lies(added.mesh, near);
  tell({ added }, added ? buffers(added) : []);
  prepare();
}
function figures(chapter: number): void {
  const { hunter, brute, caster } = FOLK[plan.chapters[chapter].folk], all = [hunter, brute, caster].map((k) => bake(k.species, "Walk"));
  tell({ figures: all, chapter }, all.flat().flatMap((f) => [f.position.buffer, f.normal.buffer, f.color.buffer, f.index.buffer]));
  baked.push(chapter);
}
function shot(deck: DeckId, target: string): void {
  const quarter = quarterOf(deck, target);
  let draw = fine.get(quarter);
  if (!draw) fine.set(quarter, draw = isPlace(quarter) ? placeDrawings(quarter, FINE) : drawingsOf(quarter, kits, FINE));
  const s = shotOf(quarter, target, draw, SHOT) ?? { w: 1, h: 1, data: new Uint8ClampedArray(4) };
  tell({ shot: s, target }, [s.data.buffer]);
}
function begin(): void {
  discard();
  town = new Growing(plan, kits, whole);
  tell({ share: 0.55 });
  const all = town.stands(() => tell({ share: 0.8 }));
  tell({ ready: { seed: plan.seed, heart: town.heart, mark: town.mark.target, ...all } }, buffers(all));
  prepare();
}
const buffers = ({ mesh: p, land }: Stands) => [p.position.buffer, p.color.buffer, p.tile.buffer, p.index.buffer, p.grid.level.buffer, land.level.buffer, land.path.buffer];

async function open(ask: Extract<HordeAsk, { open: unknown }>["open"]): Promise<void> {
  const mine = ++turn;
  discard(), town = undefined;
  plan = planOf(ask.seed, ask.arena), whole = ask.whole, baked = [], fine.clear(), kits = {};
  const decks = kitDecksOf(plan.decks);
  for (const [i, deck] of decks.entries()) {
    Object.assign(kits, await kitsAt(ask.from[deck]));
    if (mine !== turn) return;
    tell({ share: (i + 1) / decks.length * 0.4 });
  }
  // the town first, it is what one waits for; then the monsters of the first chapter; the pictures come while one plays
  begin(), figures(0);
  for (const h of plan.hearts) await yields(), mine === turn && shot(h.deck, h.target);
  for (const c of plan.chapters) {
    for (const p of c.pieces) {
      await yields();
      if (mine !== turn) return;
      shot(p.deck, p.target);
    }
  }
  for (let i = 1; i < plan.chapters.length; i++) {
    await new Promise((done) => setTimeout(done, 400));
    if (mine !== turn) return;
    figures(i);
  }
}

self.onmessage = async ({ data }: MessageEvent<HordeAsk>) => {
  try {
    if ("open" in data) return await open(data.open);
    if ("reset" in data) return begin();
    grow(data.grow.near);
  } catch (e) {
    tell({ failed: e instanceof Error ? e.message : String(e) });
  }
};
