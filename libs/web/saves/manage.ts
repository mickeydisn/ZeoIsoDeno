/** Rename, duplicate, delete, download and import a row. A delete only removes the side clicked. */
import { homeId } from "../../engine/saves/check.ts";
import { contentHash, SAVE_FORMAT, type SaveFile, type SaveMeta } from "../../engine/saves/format.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import { freeStore } from "../gameUi/games/freePlay.ts";
import { games } from "../gameUi/games/games.ts";
import { autoKey } from "../gameUi/games/saves.ts";
import { ISO2_MAP, landOfId } from "./browserIso2.ts";
import { type Entry, labelKey, type PanelContext } from "./entries.ts";
import type { SavesContext } from "./gameSaves.ts";

export async function rename(c: PanelContext, e: Entry, name: string): Promise<void> {
  const id = e.local?.id ?? e.file?.id;
  if (e.kind === "play" || e.kind === "auto") {
    // the game's own keys are not touched: the name is a label of this page
    if (e.kind === "play" && e.file) await c.client.rename(e.game, e.file.id, name);
    const key = labelKey(e);
    await c.saves.setNote(key, { ...(await c.saves.notes())[key], label: name });
    return;
  }
  // the browser first: a taken name there stops everything; a refusal of the server puts it back
  const local = e.local;
  if (local) await c.saves.rename(e.game, local.id, name);
  try {
    if (e.file) await c.client.rename(e.game, id!, name);
  } catch (error) {
    if (local) await c.saves.rename(e.game, local.id, local.name);
    throw error;
  }
}

export async function duplicate(c: PanelContext, e: Entry): Promise<string> {
  if (e.kind === "named") return (await c.saves.duplicate(e.game, e.local!.id)).name;
  if (e.kind === "file") return (await c.client.duplicate(e.game, e.file!.id)).name;
  const { land, content } = await e.content!();
  return (await c.saves.create(e.game, { kind: "named", unique: true, name: `${e.name} (copy)`, land, content })).name;
}

/** Iso game has no way of its own to delete a world, so its game in progress is not deleted here. */
export const canDelete = (e: Entry): boolean => e.kind === "named" || e.kind === "file" || e.kind === "auto" || (e.kind === "play" && e.game === "iso2" && !!e.land?.code);

/** What the confirmation says. */
export function deleteWords(e: Entry): string[] {
  if (e.kind === "file") {
    return [`The file iso-saves/${e.file!.file} is removed. If it was committed, Git can bring it back.`, e.local ? "The copy in this browser stays." : "This browser holds no copy of it."];
  }
  const copy = e.file ? (e.sync === "synced" ? "A copy stays on the server." : "An older copy stays on the server.") : "There is no other copy on the server: it cannot be brought back.";
  if (e.kind === "play") return ["This is the game in progress on this land. It is erased with its autosaves, as the game does it.", "Close the game in other tabs first.", copy];
  if (e.kind === "auto") return ["This autosave of the game is erased from the browser.", copy];
  return ["This save is removed from the browser.", copy];
}

/** `client` is only used for a file row: the game's own list gives none. */
export async function remove(c: SavesContext & { client?: PanelContext["client"] }, e: Entry): Promise<void> {
  if (!canDelete(e)) throw new Error("This one cannot be deleted here.");
  if (e.kind === "file") return void await c.client!.remove(e.game, e.file!.id);
  if (e.kind === "named") {
    await c.saves.remove(e.game, e.local!.id);
    return await c.saves.setNote(e.key, undefined);
  }
  const land = e.land!, store = land.free ? freeStore(c.iso2) : c.iso2;
  if (e.kind === "play") {
    games(store, ISO2_MAP, land.code!).erase(land.code!);
  } else {
    store.removeItem(autoKey(land.id, e.slot!));
    store.removeItem(`${autoKey(land.id, e.slot!)}-date`);
  }
  await c.saves.setNote(labelKey(e), undefined);
}

/** The row as a save file, the form import reads. */
export async function asFile(c: PanelContext, e: Entry): Promise<SaveFile> {
  if (e.kind === "named") return await c.saves.read(e.game, e.local!.id);
  if (e.kind === "file") return await c.client.read(e.game, e.file!.id);
  const { land, content } = await e.content!(), at = new Date(e.date ?? Date.now()).toISOString();
  return { format: SAVE_FORMAT, id: crypto.randomUUID(), game: e.game, kind: "named", name: e.name, created: at, updated: at, land, facts: e.facts ?? {}, content };
}

export const fileNameOf = (name: string) => `${name.replace(/[^\p{L}\p{N}_-]+/gu, "-").replace(/^-+|-+$/g, "") || "save"}.json`;

/** A file from disk, as a named save: a save file, or a game exported by the menu of Iso game 2. */
export async function importSave(c: PanelContext, text: string, fileName: string): Promise<SaveMeta> {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("This file is not JSON.");
  }
  const bare = fileName.replace(/\.json$/i, "");
  if (data?.content && data.land && (data.game === "iso1" || data.game === "iso2")) {
    const file = data as unknown as SaveFile;
    const same = (await c.saves.list()).saves.find((s) => s.game === file.game && s.hash === contentHash(file.content) && s.land.id === file.land.id);
    if (same) throw new Error(`This browser has it already, as "${same.name}".`);
    return await c.saves.create(file.game, { kind: "named", unique: true, name: file.name || bare, land: file.land, content: file.content });
  }
  const id = data?.world && data.version ? homeId(data as unknown as GameState) : undefined;
  if (id) return await c.saves.create("iso2", { kind: "named", unique: true, name: bare, land: landOfId(id), content: { save: data } });
  throw new Error("This file is not a saved game.");
}
