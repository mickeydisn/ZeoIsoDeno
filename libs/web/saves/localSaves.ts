/**
 * The saves this browser keeps under a name: an IndexedDB of their own (localRecords.ts), never a game's.
 * The same calls and answers as the project's files (client.ts), so a save can go from one to the other with
 * its id. Nothing is ever removed here but by `remove`.
 */
import { saveFacts, checkLand } from "../../engine/saves/check.ts";
import { contentHash, type Land, SAVE_FORMAT, type SaveContent, type SaveFile, type SaveGame, type SaveKind, type SaveMeta } from "../../engine/saves/format.ts";
import { cleanName, freeName, sameName } from "../../engine/saves/names.ts";
import { ApiError, type Change, type NewSave } from "./client.ts";
import { idbRecords, type Note, type Records } from "./localRecords.ts";

const FULL = "The browser's storage is full: nothing was saved. Delete saves you no longer need in Game World.";

export class LocalSaves {
  constructor(private records: Records = idbRecords(), private now: () => Date = () => new Date()) {}

  notes = () => this.records.notes();
  setNote = (key: string, note: Note | undefined) => this.records.setNote(key, note);

  async list(): Promise<{ saves: SaveMeta[]; broken: string[] }> {
    return { saves: await this.records.metas(), broken: [] };
  }

  private async meta(game: SaveGame, id: string): Promise<SaveMeta> {
    const found = (await this.records.metas()).find((s) => s.game === game && s.id === id);
    if (!found) throw new ApiError(404, "this save is not in this browser any more");
    return found;
  }

  async read(game: SaveGame, id: string): Promise<SaveFile> {
    const { hash: _h, file: _f, size: _s, ...rest } = await this.meta(game, id);
    const content = await this.records.content(id);
    if (!content) throw new ApiError(404, "this save is not in this browser any more");
    return { ...rest, content };
  }

  /** Writes a whole save, keeping its id and dates (a copy of a file of the project). */
  async put(save: SaveFile): Promise<SaveMeta> {
    const { content, ...rest } = save;
    const meta: SaveMeta = { ...rest, hash: contentHash(content), file: "", size: new TextEncoder().encode(JSON.stringify(save)).length };
    await this.write(meta, content);
    return meta;
  }

  private async write(meta: SaveMeta, content?: SaveContent): Promise<void> {
    try {
      await this.records.put(meta, content);
    } catch (e) {
      if ((e as Error)?.name === "QuotaExceededError") throw new DOMException(FULL, "QuotaExceededError");
      throw e;
    }
  }

  private checked(game: SaveGame, land: Land, content: SaveContent) {
    try {
      const sound = checkLand(land);
      return { land: sound, content, facts: saveFacts(game, sound, content) };
    } catch (e) {
      throw new ApiError(422, (e as Error).message);
    }
  }

  private async names(game: SaveGame, but = ""): Promise<SaveMeta[]> {
    return (await this.records.metas()).filter((s) => s.game === game && s.kind === "named" && s.id !== but);
  }

  private needName(name: unknown): string {
    const text = cleanName(name);
    if (!text) throw new ApiError(400, "a save needs a name");
    return text;
  }

  /** A taken name is refused (409, with that save's id), unless `unique`: then it gets a number. */
  async create(game: SaveGame, input: NewSave): Promise<SaveMeta> {
    const made = this.checked(game, input.land, input.content), kind: SaveKind = input.kind;
    let name = this.needName(input.name);
    const others = await this.names(game);
    const other = others.find((s) => sameName(s.name, name));
    if (other && !input.unique) throw new ApiError(409, `a save is already named "${other.name}"`, other.hash, other.id);
    name = freeName(others.map((s) => s.name), name);
    const at = this.now().toISOString();
    return await this.put({ format: SAVE_FORMAT, id: crypto.randomUUID(), game, kind, name, created: at, updated: at, ...made });
  }

  /** Another content, only with `overwrite` and the fingerprint of what is replaced. */
  async update(game: SaveGame, id: string, change: Change): Promise<SaveMeta> {
    const old = await this.read(game, id), hash = (await this.meta(game, id)).hash;
    const made = this.checked(game, change.land, change.content);
    if (contentHash(made.content) === hash && made.land.id === old.land.id) return await this.meta(game, id);
    if (!change.overwrite) throw new ApiError(409, "a named save is only changed by saving under its name again", hash);
    if (change.base !== hash) throw new ApiError(409, "the save changed since it was read", hash);
    return await this.put({ ...old, ...made, updated: this.now().toISOString() });
  }

  async rename(game: SaveGame, id: string, name: string): Promise<SaveMeta> {
    const meta = await this.meta(game, id), wanted = this.needName(name);
    const taken = (await this.names(game, id)).find((s) => sameName(s.name, wanted));
    if (taken) throw new ApiError(409, `a save is already named "${taken.name}"`, taken.hash, taken.id);
    const next = { ...meta, name: wanted };
    await this.write(next);
    return next;
  }

  async duplicate(game: SaveGame, id: string, name?: string): Promise<SaveMeta> {
    const save = await this.read(game, id), at = this.now().toISOString();
    const copy = freeName((await this.names(game)).map((s) => s.name), this.needName(name ?? `${save.name} (copy)`));
    return await this.put({ ...save, id: crypto.randomUUID(), kind: "named", name: copy, created: at, updated: at });
  }

  async remove(game: SaveGame, id: string): Promise<void> {
    await this.meta(game, id);
    await this.records.remove(id);
  }
}
