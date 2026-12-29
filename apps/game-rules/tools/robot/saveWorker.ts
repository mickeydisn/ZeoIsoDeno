/** Writes the robot's saves on its own thread: the game is one long synchronous run, so they are on disk as it goes. */
import { SaveStore } from "../../../../libs/server/saves/store.ts";

const worker = self as unknown as { onmessage: (e: MessageEvent) => void; postMessage(m: unknown): void };
let store: SaveStore, queue = Promise.resolve();

worker.onmessage = ({ data }) => {
  if (data.dir) store = new SaveStore(data.dir);
  else {
    queue = queue.then(async () => {
      if (data.done) return worker.postMessage("done");
      // `replace`: in the place of the one of this name
      const old = data.replace && (await store.list()).saves.find((s) => s.game === "iso2" && s.name === data.input.name);
      if (old) await store.update("iso2", old.id, { ...data.input, overwrite: true, base: old.hash });
      else await store.create("iso2", data.input);
    }).catch((e) => console.error(`save not written: ${e.message}`));
  }
};
