/**
 * The auto save of a running game: its page looks at what the browser holds now and then, copies it to its file
 * when it changed, at most every 2 minutes, and again when the page is left. It only reads the browser's saves,
 * and does nothing on a site without the saves server.
 *
 *   mountIso2Backup(store)     // the page of Iso game 2
 *   mountIso1Backup("default") // the page of Iso game
 */
import { contentHash, type Land } from "../../engine/saves/format.ts";
import { freeStore } from "../gameUi/freePlay.ts";
import type { KeyedStore } from "../gameUi/packedStore.ts";
import { saveKey } from "../gameUi/session.ts";
import { iso1Source, readIso1 } from "./browserIso1.ts";
import { iso2Key, iso2Lands, readIso2 } from "./browserIso2.ts";
import { SavesClient, SavesUnavailable } from "./client.ts";
import { backup } from "./flow.ts";
import { links, type LinkStore } from "./links.ts";

export const BACKUP_EVERY = 120_000;
const LOOK_EVERY = 10_000;
/** After a failure (the server restarts, or is away). */
const RETRY = 60_000;

export interface Backup {
  /** Sends what is due; `leaving`: without waiting for the 2 minutes. */
  look(leaving?: boolean): Promise<void>;
}

/** A site that answers 404 or 405 has no saves server at all. */
const noServer = (e: unknown) => e instanceof SavesUnavailable && (e.status === 404 || e.status === 405);

export function makeBackup(store: KeyedStore, linkStore: LinkStore, client: SavesClient, now = () => Date.now()): Backup {
  const book = links(linkStore);
  const main = (land: Land) => (land.free ? freeStore(store) : store).getItem(saveKey(land.id));
  // what was there when the page opened: it is sent only if it already has its file
  const before = new Map(iso2Lands(store).map((l) => [iso2Key(l), main(l)]));
  const seen = new Map<string, string | null>(), sentAt = new Map<string, number>(), busy = new Set<string>();
  let absent = false, quietUntil = 0;

  return {
    async look(leaving = false): Promise<void> {
      if (absent || (!leaving && now() < quietUntil)) return;
      for (const land of iso2Lands(store)) {
        const key = iso2Key(land), text = main(land), link = book.get(key);
        if (busy.has(key) || (seen.has(key) && seen.get(key) === text)) continue;
        if (!link && before.get(key) === text) continue;
        if (!leaving && now() - (sentAt.get(key) ?? -Infinity) < BACKUP_EVERY) continue;
        const save = readIso2(store, land);
        if (!save || link?.sent === contentHash(save.content)) {
          seen.set(key, text);
          continue;
        }
        busy.add(key);
        try {
          if ((await backup(client, book, save)).status === "saved") sentAt.set(key, now());
          seen.set(key, text);
        } catch (e) {
          if (noServer(e)) absent = true;
          else quietUntil = now() + RETRY;
          if (!(e instanceof SavesUnavailable)) console.warn("Saves: not copied to the project:", (e as Error).message);
          if (absent) return;
        } finally {
          busy.delete(key);
        }
      }
    },
  };
}

function run(look: (leaving?: boolean) => Promise<void>, every: number): void {
  const go = (leaving = false) => void look(leaving).catch((e) => console.warn("Saves: copy failed", e));
  setInterval(go, every);
  addEventListener("pagehide", () => go(true));
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && go(true));
}

/** The hook of the page of Iso game 2. It never throws into the game. */
export function mountIso2Backup(store: KeyedStore): void {
  try {
    const copy = makeBackup(store, localStorage, new SavesClient());
    run((leaving) => copy.look(leaving), LOOK_EVERY);
  } catch (e) {
    console.warn("Saves: no copy of the games in the project", e);
  }
}

/** The hook of the page of Iso game: its world is read whole, so only every 2 minutes. */
export function mountIso1Backup(world = "default"): void {
  const client = new SavesClient(), book = links(localStorage), source = iso1Source();
  let absent = false, busy = false;
  run(async () => {
    if (absent || busy) return;
    busy = true;
    try {
      await client.list(); // with no server, the world is not read at all
      const save = await readIso1(source, world);
      if (save) await backup(client, book, save);
    } catch (e) {
      absent = noServer(e);
    } finally {
      busy = false;
    }
  }, BACKUP_EVERY);
}
