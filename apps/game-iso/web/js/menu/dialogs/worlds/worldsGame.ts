/**
 * What the Worlds dialog asks of the running game: its saves, writing the world down before it is
 * read, loading a file (worker stopped, page reloaded) and the message kept over that reload.
 */
import { msgToWorker } from "@iso-game/protocol/index.ts";
import type { ScreenMessageHandler } from "@iso-web/js/screen/index.ts";
import type { SaveMeta } from "../../../../../../../libs/engine/saves/format.ts";
import { gameSaves, iso1Land } from "../../../../../../../libs/web/saves/gameSaves.ts";

export const WORLD = iso1Land("default");

export const saves = () => gameSaves("iso1");

export interface Game {
  worker: Worker;
  handler: ScreenMessageHandler;
}

/** What to say once the page is back. */
export interface Notice {
  ok: boolean;
  text: string;
}

const NOTICE_KEY = "zeoiso.iso1.worlds.notice";
const FLUSH_MAX = 5000;
const MANY_COPIES = 10;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The game writes a change about 1 s later: have it write now. */
export async function flushWorld(game: Game): Promise<void> {
  const done = await Promise.race([
    game.handler.sendMessageWithResponse(msgToWorker.syncNow({})).then(() => true),
    wait(FLUSH_MAX).then(() => false),
  ]);
  if (!done) throw new Error("The game did not finish writing the world. Try again in a moment.");
  await wait(300); // a write that was already running ends
}

/**
 * The world becomes the file's one. The worker holds the old world in memory and writes it on timers:
 * it is stopped first, and the page is reloaded whatever happens.
 */
export async function loadWorld(game: Game, save: SaveMeta): Promise<void> {
  await flushWorld(game);
  game.worker.terminate();
  let notice: Notice;
  try {
    const { keptAs, warning, copies = 0 } = await saves().load(save.id);
    const kept = keptAs ? ` The world you had is kept as “${keptAs.name}”.` : "";
    const many = copies >= MANY_COPIES ? ` ${copies} “Before loading” copies are kept: you can delete old ones in Game World.` : "";
    notice = { ok: !warning, text: `“${save.name}” is loaded.${kept}${many}${warning ? ` ${warning}` : ""}` };
  } catch (e) {
    notice = { ok: false, text: `“${save.name}” could not be loaded: ${(e as Error).message}` };
  }
  sessionStorage.setItem(NOTICE_KEY, JSON.stringify(notice));
  location.reload();
}

/** The message left by the last load, once. */
export function takeNotice(): Notice | null {
  const text = sessionStorage.getItem(NOTICE_KEY);
  sessionStorage.removeItem(NOTICE_KEY);
  return text ? JSON.parse(text) as Notice : null;
}
