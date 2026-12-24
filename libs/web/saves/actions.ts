/** What the panel does beyond gameSaves(): the list of both games, the copy to files, delete, import. */
import { homeId } from "../../engine/saves/check.ts";
import type { SaveFile, SaveMeta } from "../../engine/saves/format.ts";
import type { GameState } from "@iso-engine/game/types.ts";
import { readIso1 } from "./browserIso1.ts";
import { iso2Lands, landOfId, readIso2 } from "./browserIso2.ts";
import { backup, type BrowserSave } from "./flow.ts";
import { browserContext, type SavesContext } from "./gameSaves.ts";
import { iso1Worlds } from "./idbIso1.ts";
import { type Row, rowsOf } from "./rows.ts";

export interface PanelContext extends SavesContext {
  /** The worlds of Iso game this browser holds. */
  worlds(): Promise<string[]>;
}

export const panelContext = (): PanelContext => ({ ...browserContext(), worlds: () => iso1Worlds() });

export interface Listing {
  rows: Row[];
  broken: string[];
  problems: string[];
}

async function browserSaves(c: PanelContext, problems: string[]): Promise<BrowserSave[]> {
  const out = iso2Lands(c.iso2).flatMap((land) => readIso2(c.iso2, land) ?? []);
  for (const world of await c.worlds()) {
    try {
      const save = await readIso1(c.iso1, world);
      if (save) out.push(save);
    } catch (e) {
      problems.push(`Iso game world "${world}" could not be read: ${(e as Error).message}`);
    }
  }
  return out;
}

/**
 * The list. When the panel is opened (`copy`), the worlds of Iso game go to their auto files, and so do the
 * games of Iso game 2 that have one and changed since. A deleted file stays deleted.
 */
export async function listing(c: PanelContext, copy = false): Promise<Listing> {
  await c.client.list(); // with no server, nothing else is read
  const problems: string[] = [], browser = await browserSaves(c, problems);
  if (copy) {
    for (const save of browser) {
      if (save.game === "iso2" && !c.links.get(save.key)) continue;
      try {
        await backup(c.client, c.links, save);
      } catch (e) {
        problems.push(`"${save.name}" was not copied: ${(e as Error).message}`);
      }
    }
  }
  const { saves, broken } = await c.client.list();
  return { rows: rowsOf(saves, browser, c.links.all()), broken, problems };
}

/** "Save to the project": browser games go to their auto files. Gives a sentence for each one that could not. */
export async function saveToProject(c: PanelContext, list: BrowserSave[]): Promise<string[]> {
  const failed: string[] = [];
  for (const save of list) {
    try {
      await backup(c.client, c.links, save, true);
    } catch (e) {
      failed.push(`"${save.name}" was not saved: ${(e as Error).message}`);
    }
  }
  return failed;
}

export async function removeSave(c: PanelContext, file: SaveMeta): Promise<void> {
  // first: a game page open elsewhere must not write it back
  c.links.off(file.id);
  await c.client.remove(file.game, file.id);
}

/** A file from disk, as a named save: a save file of the project, or a game exported by the menu of Iso game 2. */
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
    return await c.client.create(file.game, { kind: "named", unique: true, name: file.name || bare, land: file.land, content: file.content });
  }
  const id = data?.world && data.version ? homeId(data as unknown as GameState) : undefined;
  if (id) return await c.client.create("iso2", { kind: "named", unique: true, name: bare, land: landOfId(id), content: { save: data } });
  throw new Error("This file is not a saved game.");
}
