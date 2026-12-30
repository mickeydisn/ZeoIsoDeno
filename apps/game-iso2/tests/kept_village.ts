/**
 * The kept game of day 16 (tests/fixtures/, a copy of the saved game) as a village for the tests: 22 people who have eaten, free beds, food in
 * every woodpile.
 */
import { parse } from "../../../libs/engine/game/saves/save.ts";
import type { GameState } from "../../../libs/engine/game/types.ts";

const FILE = new URL("./fixtures/partie3-valee-age-2-day-16.json", import.meta.url);
const PEOPLE = 22;

export function keptVillage(): GameState {
  const { state, problems } = parse(JSON.stringify(JSON.parse(Deno.readTextFileSync(FILE)).content.save));
  if (!state || problems.length) throw new Error(`the kept game cannot be read: ${problems.join(", ")}`);
  const home = (id: number | null) => state.placed.find((p) => p.id === id)?.build ?? "";
  // those of the age 2 houses first
  const people = [...state.citizens].sort((a, b) => Number(home(b.home) === "grow_home2") - Number(home(a.home) === "grow_home2"));
  const placed = state.placed.map((p) => p.build === "woodpile" ? { ...p, store: [{ id: "cooked_meat", n: 60 }] } : p);
  const citizens = people.slice(0, PEOPLE).map((z) => ({ ...z, day: undefined }));
  return { ...state, placed, citizens, needs: undefined };
}
