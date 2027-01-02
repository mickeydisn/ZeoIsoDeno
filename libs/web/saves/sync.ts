/**
 * A save between the browser and the project's files, under one id. A side is only written over when it did not
 * change since both were the same; otherwise the player is asked.
 */
import { contentHash, type SaveFile, type SaveMeta } from "../../engine/saves/format.ts";
import { freeName } from "../../engine/saves/names.ts";
import type { Entry, PanelContext } from "./entries.ts";
import { otherGame } from "./flow.ts";

/** "mine": the side the action writes from; "both": keep both; null: nothing is done. */
export type Choice = "mine" | "both" | null;
export type Ask = (title: string, lines: string[], mine: string, both: string) => Promise<Choice>;

const ON_SERVER = "It is in iso-saves/ and goes to Git with the next commit.";

/** A browser row goes to the server. */
export async function toServer(c: PanelContext, e: Entry, ask: Ask): Promise<string> {
  const { land, content } = await e.content!(), hash = contentHash(content), game = e.game;
  const { saves } = await c.client.list(), note = (await c.saves.notes())[e.key] ?? {};
  const linked = e.kind === "named" ? e.local!.id : e.kind === "play" ? note.id : undefined;
  let file = saves.find((s) => s.game === game && s.id === linked);
  const done = async (meta: SaveMeta) => {
    if (e.kind !== "auto") await c.saves.setNote(e.key, { ...note, ...e.kind === "play" ? { id: meta.id } : {}, sent: meta.hash, time: e.time });
    return `"${meta.name}" is on the server. ${ON_SERVER}`;
  };
  const make = async (id: string) => done(await c.client.create(game, { id, kind: "named", unique: true, name: e.name, land, content }));
  if (e.kind === "auto") return e.sync === "synced" ? "It is on the server already." : await make(crypto.randomUUID());
  if (!file) return await make(linked ?? crypto.randomUUID());
  if (file.hash === hash) return await done(file);
  const another = e.kind === "play" && otherGame(e.time, note.time);
  if (note.sent !== file.hash || another) {
    const why = another ? "This game is not the one last sent: it went back in time." : "The server copy changed too since they were last the same.";
    const choice = await ask(`Two versions of "${file.name}"`, [why, "Which is kept on the server?"], "Replace the server's", "Keep both");
    if (!choice) return "";
    if (choice === "both") {
      if (e.kind === "named") {
        const copy = await c.saves.duplicate(game, e.local!.id);
        return await toServer(c, { ...e, key: `save:${copy.id}`, name: copy.name, local: copy }, ask);
      }
      file = undefined;
      return await make(crypto.randomUUID());
    }
  }
  return await done(await c.client.update(game, file.id, { land, content, base: file.hash, overwrite: true }));
}

/** A file of the project comes to the browser (after a `git pull`), as a named save with its id. */
export async function toBrowser(c: PanelContext, e: Entry, ask: Ask): Promise<SaveMeta | null> {
  const file: SaveFile = await c.client.read(e.game, e.file!.id), hash = contentHash(file.content);
  const { saves } = await c.saves.list(), local = saves.find((s) => s.game === e.game && s.id === file.id);
  const note = (await c.saves.notes())[`save:${file.id}`] ?? {};
  const others = saves.filter((s) => s.game === e.game && s.id !== file.id).map((s) => s.name);
  const put = async (save: SaveFile) => {
    const meta = await c.saves.put({ ...save, kind: "named", name: freeName(others, save.name) });
    if (meta.id === file.id) await c.saves.setNote(`save:${file.id}`, { ...note, sent: hash });
    return meta;
  };
  if (!local) return await put(file);
  if (local.hash === hash) return local;
  if (note.sent !== local.hash) {
    const choice = await ask(`Two versions of "${local.name}"`, ["The save of this browser changed too since they were last the same.", "Which is kept in this browser?"], "Replace the browser's", "Keep both");
    if (!choice) return null;
    if (choice === "both") {
      others.push(local.name);
      return await put({ ...file, id: crypto.randomUUID() });
    }
  }
  return await put(file);
}
