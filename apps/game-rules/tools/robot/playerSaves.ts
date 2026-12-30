/**
 * The saves a run of the robot leaves for the player, in iso-saves/iso2: one at the end of each age, one every
 * 7 days of the game, and one where it stops. A game from the start (`fresh`) first removes the robot's saves of an earlier run, no other.
 */
import { SaveStore } from "../../../../libs/server/saves/store.ts";
import { clockOf } from "../../../../libs/engine/game/day/clock.ts";
import type { GameState, Rules } from "../../../../libs/engine/game/types.ts";
import { robotSave } from "../robot_saves.ts";

const PREFIX = "Robot - ";
/** Days of the game between two saves. */
const EVERY = 7;
const DIR = new URL("../../../../iso-saves", import.meta.url).pathname;

export const clock = (s: GameState) => `${String(Math.floor(s.time / 3600)).padStart(2, "0")}h${String(Math.floor(s.time / 60) % 60).padStart(2, "0")}`;

export async function playerSaves(rules: Rules, fresh = true) {
  const store = new SaveStore(DIR);
  if (fresh) for (const s of (await store.list()).saves) if (s.game === "iso2" && s.name.startsWith(PREFIX)) await store.remove("iso2", s.id);
  const worker = new Worker(new URL("./saveWorker.ts", import.meta.url), { type: "module" });
  worker.postMessage({ dir: DIR });
  const dayOf = (s: GameState) => clockOf(s.time, rules.settings, s.clockStart).day;
  let due: number | undefined;
  const write = (s: GameState, save: string, lack: string, name = `âge ${s.age}, jour ${dayOf(s)}`) => {
    worker.postMessage({ input: { ...robotSave(save), name: PREFIX + name, unique: true } });
    console.log(`[${PREFIX}${name}] temps ${clock(s)}, âge ${s.age}, ${s.citizens.length} habitants, manque : ${lack || "rien"}`);
  };
  return {
    /** An age is over. */
    age(s: GameState, save: string, lack: string) {
      write(s, save, lack, `fin de l'âge ${s.age - 1}`);
    },
    step(s: GameState, save: () => string, lack: string) {
      due ??= (Math.floor(dayOf(s) / EVERY) + 1) * EVERY;
      if (dayOf(s) < due) return;
      write(s, save(), lack);
      due += EVERY;
    },
    /** The last save, then waits for all of them to be written. */
    async end(s: GameState, save: string, lack: string) {
      write(s, save, lack);
      await new Promise((ok) => {
        worker.onmessage = ok;
        worker.postMessage({ done: true });
      });
      worker.terminate();
    },
  };
}
