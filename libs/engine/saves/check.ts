/** Is this content a save of its game? Iso game 2 is read by the game's own `parse`. Gives its facts. Pure. */
import { isNum, isObject } from "../core/json.ts";
import { parse } from "../game/saves/save.ts";
import type { GameState } from "../game/types.ts";
import type { Iso1Content, Iso2Content, Land, SaveContent, SaveFacts, SaveGame } from "./format.ts";

const DAY = 1440, FIRST_HOUR = 16 / 24;
const LAND_ID = /^[\p{L}\p{N}_-]{1,80}$/u;

/** The land of a state: on another planet the world has its id, the frozen home says which game it is. */
export const homeId = (s: GameState): string | undefined => (s.planet ? s.worlds?.home?.world.id : s.world.id);

/** Seconds played in all: each world of a save has its own clock (planets.ts). */
export const playedTime = (s: GameState): number => Object.values(s.worlds ?? {}).reduce((n, w) => n + w.time, s.time);

export function checkLand(land: unknown): Land {
  if (!isObject(land) || typeof land.id !== "string" || !LAND_ID.test(land.id)) throw new Error("the save names no land");
  const out: Land = { id: land.id };
  if (typeof land.map === "string") out.map = land.map;
  if (typeof land.code === "string") out.code = land.code;
  if (land.free === true) out.free = true;
  return out;
}

function iso2Facts(content: Iso2Content, land: Land): SaveFacts {
  if (!isObject(content.save)) throw new Error("no game in this save");
  const { state, problems } = parse(JSON.stringify(content.save));
  if (!state || problems.length) throw new Error(`not a sound game: ${problems[0] ?? "unreadable"}`);
  if (homeId(state) !== land.id) throw new Error(`this game belongs to another land (${homeId(state)})`);
  return {
    age: state.age,
    day: Math.floor(state.time / DAY + (state.clockStart ?? FIRST_HOUR)) + 1,
    minutes: Math.round(playedTime(state) / 60),
    buildings: state.placed.filter((p) => p.built).length,
    people: state.citizens.length,
  };
}

function iso1Facts({ chunks, potions }: Iso1Content): SaveFacts {
  const sound = Array.isArray(chunks) && Array.isArray(potions) &&
    chunks.every((c) => isObject(c) && isNum(c.cx) && isNum(c.cy) && Array.isArray(c.deltas) && c.deltas.every((d) => isObject(d) && isNum(d.x) && isNum(d.y))) &&
    potions.every((p) => isObject(p) && typeof p.id === "string");
  if (!sound) throw new Error("not a saved world of Iso game");
  return { chunks: chunks.length, tiles: chunks.reduce((n, c) => n + c.deltas.length, 0), potions: potions.length };
}

/** Throws a sentence when the content is not a save of this game on this land. */
export function saveFacts(game: SaveGame, land: Land, content: unknown): SaveFacts {
  if (!isObject(content)) throw new Error("the save has no content");
  const c = content as unknown as SaveContent;
  return game === "iso2" ? iso2Facts(c as Iso2Content, land) : iso1Facts(c as Iso1Content);
}
