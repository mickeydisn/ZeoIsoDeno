/** The browser's side of /api/saves (libs/server/saves/routes.ts). */
import { type Land, SAVE_HEADER, type Iso1Content, type SaveContent, type SaveFile, type SaveGame, type SaveKind, type SaveMeta } from "../../engine/saves/format.ts";

export class ApiError extends Error {
  constructor(readonly status: number, message: string, readonly hash?: string, readonly id?: string) {
    super(message);
  }
}

/** No saves server here (a published game, the server stopped): there are no save files to show or write. */
export class SavesUnavailable extends ApiError {
  constructor(status = 0) {
    super(status, "Save files are not available: there is no saves server here.");
  }
}

export interface NewSave {
  name: string;
  kind: SaveKind;
  land: Land;
  content: SaveContent;
  unique?: boolean;
  id?: string;
  base?: string;
}

export interface Change {
  land: Land;
  content: SaveContent;
  base: string;
  overwrite?: boolean;
}

/** A request sent while the page closes must be smaller than this to be sure to leave. */
const KEEPALIVE_MAX = 60_000;

export class SavesClient {
  constructor(private base = "", private send: typeof fetch = (...a) => fetch(...a)) {}

  private async ask<T>(method: string, path: string, body?: unknown, root = "/api/saves"): Promise<T> {
    const text = body === undefined ? undefined : JSON.stringify(body);
    let res: Response;
    try {
      res = await this.send(`${this.base}${root}${path}`, {
        method,
        cache: "no-store",
        headers: { [SAVE_HEADER]: "1", ...text ? { "Content-Type": "application/json" } : {} },
        body: text,
        keepalive: !!text && new TextEncoder().encode(text).length < KEEPALIVE_MAX,
      });
    } catch {
      throw new SavesUnavailable();
    }
    // a site without this server answers a page, or nothing: not an answer of the saves
    const answer = await res.json().catch(() => null) as { error?: string; hash?: string; id?: string } | null;
    if (!answer) throw new SavesUnavailable(res.status);
    if (!res.ok) throw new ApiError(res.status, answer.error ?? `the saves answered ${res.status}`, answer.hash, answer.id);
    return answer as T;
  }

  /** The server's map of a world of Iso game becomes these chunks, all or none. False: it has no such world. */
  async replaceWorld(world: string, chunks: Iso1Content["chunks"], updatedAt: number): Promise<boolean> {
    try {
      await this.ask("POST", `/${encodeURIComponent(world)}`, { chunks, updatedAt }, "/api/saves-world");
      return true;
    } catch (e) {
      if (e instanceof ApiError && !(e instanceof SavesUnavailable) && e.status === 404) return false;
      throw e;
    }
  }

  list = () => this.ask<{ saves: SaveMeta[]; broken: string[] }>("GET", "");
  read = (game: SaveGame, id: string) => this.ask<SaveFile>("GET", `/${game}/${id}`);
  create = (game: SaveGame, save: NewSave) => this.ask<SaveMeta>("POST", `/${game}`, save);
  update = (game: SaveGame, id: string, change: Change) => this.ask<SaveMeta>("PUT", `/${game}/${id}`, change);
  rename = (game: SaveGame, id: string, name: string) => this.ask<SaveMeta>("POST", `/${game}/${id}/rename`, { name });
  duplicate = (game: SaveGame, id: string, name?: string) => this.ask<SaveMeta>("POST", `/${game}/${id}/duplicate`, { name });
  remove = (game: SaveGame, id: string) => this.ask<unknown>("DELETE", `/${game}/${id}`);
}
