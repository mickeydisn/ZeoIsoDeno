/**
 * The saved games as files: <dir>/<game>/<name>.json. A save is found by its `id`, so no name from outside
 * ever makes a path. Writes are atomic (a temporary file, then renamed), one at a time, and never write
 * over a save the writer has not seen.
 */
import { checkLand, saveFacts } from "../../engine/saves/check.ts";
import { contentHash, type Land, SAVE_FORMAT, SAVE_GAMES, type SaveContent, type SaveFile, type SaveGame, type SaveKind, type SaveMeta } from "../../engine/saves/format.ts";
import { prettyJson } from "../../engine/saves/text.ts";

export class SaveError extends Error {
  constructor(readonly status: number, message: string, readonly hash?: string, readonly id?: string) {
    super(message);
  }
}

export interface SaveInput {
  land: unknown;
  content: unknown;
  name?: unknown;
  id?: unknown;
  /** New save: "auto", else "named". */
  kind?: unknown;
  /** New named save: a number is added to a name already taken, instead of refusing it. */
  unique?: unknown;
  /** Saving again under the name of a named save: the player said yes. */
  overwrite?: unknown;
  /** Fingerprint of the file the writer knows. */
  base?: unknown;
}

const ID = /^[a-zA-Z0-9-]{8,64}$/;
const NAME_MAX = 80;

function cleanName(name: unknown): string {
  // deno-lint-ignore no-control-regex
  const text = typeof name === "string" ? name.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, NAME_MAX) : "";
  if (!text) throw new SaveError(400, "a save needs a name");
  return text;
}

/** The file name of a display name: letters, digits and dashes only. */
export function slugOf(name: string): string {
  const flat = name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  return flat.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "save";
}

interface Found {
  meta: SaveMeta;
  save: SaveFile;
  path: string;
}

export class SaveStore {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(readonly dir: string, private now: () => Date = () => new Date()) {}

  /** One change at a time: two requests never choose the same file name. */
  private alone<T>(work: () => Promise<T>): Promise<T> {
    const next = this.queue.then(work, work);
    this.queue = next.catch(() => {});
    return next;
  }

  private checkGame(game: string): SaveGame {
    if (!SAVE_GAMES.includes(game as SaveGame)) throw new SaveError(404, "no such game");
    return game as SaveGame;
  }

  private async scan(game: SaveGame): Promise<{ found: Found[]; broken: string[] }> {
    const found: Found[] = [], broken: string[] = [], names: string[] = [];
    try {
      for await (const e of Deno.readDir(`${this.dir}/${game}`)) if (e.isFile && e.name.endsWith(".json") && !e.name.startsWith(".")) names.push(e.name);
    } catch (e) {
      if (!(e instanceof Deno.errors.NotFound)) throw e;
    }
    for (const name of names.sort()) {
      const path = `${this.dir}/${game}/${name}`;
      try {
        const text = await Deno.readTextFile(path);
        const save = JSON.parse(text) as SaveFile;
        if (!ID.test(save.id) || save.game !== game || !save.content || !save.land?.id) throw new Error("not a save");
        save.kind = save.kind === "auto" ? "auto" : "named"; // in doubt, never written by itself
        const { content, ...rest } = save;
        const size = new TextEncoder().encode(text).length;
        found.push({ save, path, meta: { ...rest, hash: contentHash(content), file: `${game}/${name}`, size } });
      } catch {
        broken.push(`${game}/${name}`); // a merge conflict, a hand edit: shown, never written over
      }
    }
    return { found, broken };
  }

  async list(): Promise<{ saves: SaveMeta[]; broken: string[] }> {
    const all = await Promise.all(SAVE_GAMES.map((g) => this.scan(g)));
    return { saves: all.flatMap((a) => a.found.map((f) => f.meta)), broken: all.flatMap((a) => a.broken) };
  }

  private async find(game: string, id: string): Promise<Found> {
    const one = (await this.scan(this.checkGame(game))).found.find((f) => f.save.id === id);
    if (!one) throw new SaveError(404, "this save is not in the project any more");
    return one;
  }

  async read(game: string, id: string): Promise<SaveFile> {
    return (await this.find(game, id)).save;
  }

  /** Writes `save` in `path`, or, without one, in a new file named after it. Gives its line of the list. */
  private async put(save: SaveFile, path?: string): Promise<SaveMeta> {
    const folder = `${this.dir}/${save.game}`;
    await Deno.mkdir(folder, { recursive: true });
    const text = `${prettyJson(save)}\n`;
    const temp = `${folder}/.tmp-${crypto.randomUUID()}`;
    try {
      await Deno.writeTextFile(temp, text, { createNew: true });
      if (path) await Deno.rename(temp, path);
      else {
        for (let n = 1;; n++) {
          path = `${folder}/${slugOf(save.name)}${n > 1 ? `-${n}` : ""}.json`;
          try {
            await Deno.link(temp, path); // fails when the name is taken: nothing is written over
            break;
          } catch (e) {
            if (!(e instanceof Deno.errors.AlreadyExists)) throw e;
          }
        }
      }
    } finally {
      await Deno.remove(temp).catch(() => {});
    }
    const { content, ...rest } = save;
    return { ...rest, hash: contentHash(content), file: `${save.game}/${path.slice(folder.length + 1)}`, size: new TextEncoder().encode(text).length };
  }

  private checked(game: SaveGame, input: SaveInput): { land: Land; content: SaveContent; facts: SaveFile["facts"] } {
    try {
      const land = checkLand(input.land);
      const facts = saveFacts(game, land, input.content);
      return { land, content: input.content as SaveContent, facts };
    } catch (e) {
      throw new SaveError(422, (e as Error).message);
    }
  }

  /** The name, free among the named saves: as it is, or with a number. */
  private freeName(found: Found[], name: string): string {
    const taken = new Set(found.filter((f) => f.save.kind === "named").map((f) => f.save.name.toLowerCase()));
    let free = name;
    for (let n = 2; taken.has(free.toLowerCase()); n++) free = `${name.slice(0, NAME_MAX - 5)} ${n}`;
    return free;
  }

  /**
   * A new save. Sent again with the same `id` (a page closed before it heard the answer) it is not made twice,
   * nor is an auto save whose content an auto file holds already. A named save with a taken name is refused
   * (409, with that save's id), unless `unique`.
   */
  create(game: string, input: SaveInput): Promise<SaveMeta> {
    return this.alone(async () => {
      const g = this.checkGame(game), { land, content, facts } = this.checked(g, input);
      const { found } = await this.scan(g), hash = contentHash(content), kind: SaveKind = input.kind === "auto" ? "auto" : "named";
      let id = typeof input.id === "string" && ID.test(input.id) ? input.id : crypto.randomUUID();
      const sameLand = (f: Found) => f.save.land.id === land.id && !!f.save.land.free === !!land.free;
      const mine = found.find((f) => f.save.id === id);
      if (mine) {
        if (mine.meta.hash === hash && sameLand(mine)) return mine.meta;
        if (mine.save.kind === "auto" && kind === "auto" && mine.meta.hash === input.base) {
          return await this.put({ ...mine.save, land, facts, content, updated: this.now().toISOString() }, mine.path);
        }
        id = crypto.randomUUID(); // that file went on its own way: it stays
      }
      let name = cleanName(input.name);
      if (kind === "auto") {
        const same = found.find((f) => f.save.kind === "auto" && f.meta.hash === hash && sameLand(f));
        if (same) return same.meta;
      } else {
        const other = found.find((f) => f.save.kind === "named" && f.save.name.toLowerCase() === name.toLowerCase());
        if (other && !input.unique) throw new SaveError(409, `a save is already named "${other.save.name}"`, other.meta.hash, other.save.id);
        name = this.freeName(found, name);
      }
      const at = this.now().toISOString();
      return await this.put({ format: SAVE_FORMAT, id, game: g, kind, name, created: at, updated: at, land, facts, content });
    });
  }

  /**
   * The file gets another content. Refused (409) when it is not the file the writer knows (`base`), and for a
   * named save without `overwrite`. An auto save stays on its land.
   */
  update(game: string, id: string, input: SaveInput): Promise<SaveMeta> {
    return this.alone(async () => {
      const g = this.checkGame(game), one = await this.find(g, id);
      const { land, content, facts } = this.checked(g, input);
      const sameLand = land.id === one.save.land.id && !!land.free === !!one.save.land.free;
      if (one.save.kind === "auto" && !sameLand) throw new SaveError(409, "this file is the save of another land", one.meta.hash);
      if (sameLand && contentHash(content) === one.meta.hash) return one.meta; // nothing changed: nothing is written
      if (one.save.kind === "named" && input.overwrite !== true) throw new SaveError(409, "a named save is only changed by saving under its name again", one.meta.hash);
      if (input.base !== one.meta.hash) throw new SaveError(409, "the file changed since it was read", one.meta.hash);
      return await this.put({ ...one.save, land, facts, content, updated: this.now().toISOString() }, one.path);
    });
  }

  rename(game: string, id: string, name: unknown): Promise<SaveMeta> {
    return this.alone(async () => {
      const one = await this.find(game, id), wanted = cleanName(name);
      const others = (await this.scan(one.save.game)).found.filter((f) => f.save.id !== id);
      const taken = one.save.kind === "named" && others.find((f) => f.save.kind === "named" && f.save.name.toLowerCase() === wanted.toLowerCase());
      if (taken) throw new SaveError(409, `a save is already named "${taken.save.name}"`, taken.meta.hash, taken.save.id);
      const save = { ...one.save, name: wanted };
      const current = one.path.slice(one.path.lastIndexOf("/") + 1);
      if (new RegExp(`^${slugOf(save.name)}(-\\d+)?\\.json$`).test(current)) return await this.put(save, one.path);
      const meta = await this.put(save); // the new file is there before the old one goes
      await Deno.remove(one.path);
      return meta;
    });
  }

  duplicate(game: string, id: string, name?: unknown): Promise<SaveMeta> {
    return this.alone(async () => {
      const { save } = await this.find(game, id), at = this.now().toISOString();
      const copy = this.freeName((await this.scan(save.game)).found, cleanName(name ?? `${save.name} (copy)`));
      return await this.put({ ...save, id: crypto.randomUUID(), kind: "named", name: copy, created: at, updated: at });
    });
  }

  remove(game: string, id: string): Promise<void> {
    return this.alone(async () => await Deno.remove((await this.find(game, id)).path));
  }
}
