/**
 * The arena of a linked game: on the ground of the deck it lives on (base.ts), within the fence of « Jusqu’à l’aube » (horde/fence.ts).
 * One gate for what comes in, one for what goes out, on another side; « Le Rempart » has more doors, for the monsters, across from those two. Pure.
 */
import { fence, peopleOf } from "../horde/fence.ts";
import type { Drawings } from "../fire/stage.ts";
import { groundFor, type LinkedGame } from "./base.ts";
import { ArenaGrowing, type ArenaFrom, type ArenaStage } from "./ground.ts";

/** Tiles from the way in to the way out. */
const ACROSS = 22;
/** Tiles kept about all that stands; the doors of the monsters; the ground past the fence, where they come from. */
const ROOM = 3, DOORS: Record<LinkedGame, number> = { rempart: 3, foundry: 0, foyers: 0 }, PAST: Record<LinkedGame, number> = { rempart: 5, foundry: 1, foyers: 1 };

/** An arena that will be played in that game. */
export function growingFor(game: LinkedGame | undefined, save: ArenaFrom): ArenaGrowing {
  const on = game && groundFor(game, save.decks);
  return new ArenaGrowing(on ? { ...save, site: on.site, floor: on.floor, lead: on.deck } : save);
}
/** It as it is played: laid twice, as the ground must reach past a fence that is only known once all stands. `laid` hears of each time, before its fence. */
export function walled(game: LinkedGame, arena: ArenaGrowing, draw: Drawings, laid?: (stage: ArenaStage) => void): ArenaStage {
  const people = peopleOf(groundFor(game, arena.decks)?.deck ?? arena.decks[0]), wider = { room: ROOM, across: ACROSS, doors: DOORS[game], facing: game === "rempart" }, far = PAST[game], beyond = new Map<string, [number, number]>();
  const first = arena.stage(draw, true);
  laid?.(first);
  const inside = fence(first, people, arena.seed, wider), had = new Set<string>();
  for (let i = 0; i < inside.length; i += 2) had.add(`${inside[i]},${inside[i + 1]}`);
  for (let i = 0; i < inside.length; i += 2) {
    const x = inside[i], y = inside[i + 1];
    // (only along the edge: the rest has its ground already)
    const edge = !had.has(`${x + 1},${y}`) || !had.has(`${x - 1},${y}`) || !had.has(`${x},${y + 1}`) || !had.has(`${x},${y - 1}`);
    for (const dx of edge ? [-far, 0, far] : [0]) for (const dy of edge ? [-far, 0, far] : [0]) beyond.set(`${x + dx},${y + dy}`, [x + dx, y + dy]);
  }
  const stage = arena.stage(draw, true, [...beyond.values()]);
  laid?.(stage);
  fence(stage, people, arena.seed, wider);
  return stage;
}
