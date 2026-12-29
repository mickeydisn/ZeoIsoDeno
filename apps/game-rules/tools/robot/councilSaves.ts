/**
 * The game of the council as saves the player can open, in iso-saves/iso2: one at each council, and the last step
 * reached. A game from the start (`fresh`) first removes the saves of the council before, no other.
 */
import { SaveStore } from "../../../../libs/server/saves/store.ts";
import { robotSave } from "../robot_saves.ts";

const LAST = "dernière étape";
const DIR = new URL("../../../../iso-saves", import.meta.url).pathname;

/** `site`: the name of the place, one game each; `code`: its land. */
export async function councilSaves(site: string, code: string, fresh: boolean) {
  const store = new SaveStore(DIR), prefix = `Conseil ${site} - `;
  if (fresh) for (const s of (await store.list()).saves) if (s.game === "iso2" && s.name.startsWith(prefix)) await store.remove("iso2", s.id);
  const worker = new Worker(new URL("./saveWorker.ts", import.meta.url), { type: "module" });
  worker.postMessage({ dir: DIR });
  const write = (name: string, save: string) => worker.postMessage({ input: { ...robotSave(save, code), name: prefix + name }, replace: true });
  return {
    step: (save: string) => write(LAST, save),
    council: (day: number, save: string) => (write(`jour ${day}`, save), write(LAST, save)),
    /** Waits for all of them to be written. */
    async end() {
      await new Promise((ok) => {
        worker.onmessage = ok;
        worker.postMessage({ done: true });
      });
      worker.terminate();
    },
  };
}
