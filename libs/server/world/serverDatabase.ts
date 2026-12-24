import { DB } from "https://deno.land/x/sqlite/mod.ts";
import { SERVER_DB_PATH, WORLD_DB_DIR } from "@iso-engine/world/const.ts";
import { isValidWorldName, WORLD_DEFAULT } from "@iso-engine/world/model.ts";
import { pathFrom } from "../webApp.ts";
import { exists } from "../files.ts";

export class mapServerDatabase {
  private db: DB;
  private writeLock: Promise<void> = Promise.resolve();

  constructor(dbPath = SERVER_DB_PATH) {
    this.db = new DB(dbPath);
    // WAL mode allows concurrent reads while writing, and busy_timeout
    // prevents immediate SQLITE_BUSY errors under concurrent HTTP requests.
    this.db.execute("PRAGMA journal_mode=WAL");
    this.db.execute("PRAGMA busy_timeout=5000");
    this.initSchema();
  }

  private initSchema() {
    this.db.execute(`
      CREATE TABLE IF NOT EXISTS map_deltas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        cx INTEGER,
        cy INTEGER,
        x INTEGER,
        y INTEGER,
        data TEXT,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(cx, cy, x, y)
      )
    `);

    this.db.execute(
      `CREATE INDEX IF NOT EXISTS idx_chunk ON map_deltas (cx, cy)`,
    );

    // When each chunk was last changed (ms, the editing client's clock): the
    // game compares it with its local copy when it starts.
    this.db.execute(`
      CREATE TABLE IF NOT EXISTS chunk_meta (
        cx INTEGER,
        cy INTEGER,
        updated INTEGER,
        PRIMARY KEY (cx, cy)
      )
    `);

    // A world's own settings (its map config, ...): one db file per world.
    this.db.execute(`
      CREATE TABLE IF NOT EXISTS world_meta (
        key TEXT PRIMARY KEY,
        value TEXT
      )
    `);

    this.db.execute(`
      CREATE TABLE IF NOT EXISTS potion_inventory (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL,
        potion_data TEXT NOT NULL,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
  }

  // Serialize all writes through a promise chain lock.
  // Prevents "cannot start a transaction within a transaction" when
  // concurrent HTTP requests hit saveDeltas at the same time.
  private async withLock(fn: () => void): Promise<void> {
    const prev = this.writeLock;
    let resolve!: () => void;
    this.writeLock = new Promise((r) => resolve = r);
    await prev;
    try {
      fn();
    } finally {
      resolve();
    }
  }

  /**
   * Saves a chunk's tile deltas. A delta is Tile.toDeltaJson() ({x, y, lvl?,
   * color?, ...}) or the older {x, y, data}: the row's data is the delta
   * without x, y. With replace, the chunk's other rows are removed first, so
   * the chunk holds exactly these deltas. updatedAt (ms) is when the chunk
   * was changed; it defaults to now.
   */
  public async saveDeltas(
    cx: number,
    cy: number,
    deltas: any[],
    replace = false,
    updatedAt = Date.now(),
  ) {
    await this.withLock(() => {
      this.db.execute("BEGIN");
      try {
        if (replace) {
          this.db.query(`DELETE FROM map_deltas WHERE cx = ? AND cy = ?`, [
            cx,
            cy,
          ]);
        }
        for (const delta of deltas) {
          const { x, y, data, ...rest } = delta;
          this.db.query(
            `INSERT OR REPLACE INTO map_deltas (cx, cy, x, y, data) VALUES (?, ?, ?, ?, ?)`,
            [cx, cy, x, y, JSON.stringify(data ?? rest)],
          );
        }
        this.db.query(
          `INSERT OR REPLACE INTO chunk_meta (cx, cy, updated) VALUES (?, ?, ?)`,
          [cx, cy, updatedAt],
        );
        this.db.execute("COMMIT");
      } catch (e) {
        try {
          this.db.execute("ROLLBACK");
        } catch (_) {}
        throw e;
      }
    });
  }

  /**
   * The saved map becomes exactly these chunks (a save of the world is loaded): in one transaction, so it is
   * the old map or the new one, never a mix.
   */
  public async replaceMap(chunks: { cx: number; cy: number; deltas: any[] }[], updatedAt = Date.now()) {
    await this.withLock(() => {
      this.db.execute("BEGIN");
      try {
        this.db.query(`DELETE FROM map_deltas`);
        this.db.query(`DELETE FROM chunk_meta`);
        for (const { cx, cy, deltas } of chunks) {
          for (const delta of deltas) {
            const { x, y, data, ...rest } = delta;
            this.db.query(`INSERT OR REPLACE INTO map_deltas (cx, cy, x, y, data) VALUES (?, ?, ?, ?, ?)`, [cx, cy, x, y, JSON.stringify(data ?? rest)]);
          }
          this.db.query(`INSERT OR REPLACE INTO chunk_meta (cx, cy, updated) VALUES (?, ?, ?)`, [cx, cy, updatedAt]);
        }
        this.db.execute("COMMIT");
      } catch (e) {
        try {
          this.db.execute("ROLLBACK");
        } catch (_) { /* the transaction is already gone */ }
        throw e;
      }
    });
  }

  public getDeltas(cx: number, cy: number) {
    const rows = this.db.query(
      `SELECT x, y, data FROM map_deltas WHERE cx = ? AND cy = ?`,
      [cx, cy],
    );

    return rows.map(([x, y, data]) => ({
      x: x as number,
      y: y as number,
      data: data == null ? null : JSON.parse(data as string),
    }));
  }

  /**
   * Deltas of the chunks cx0..cx1, cy0..cy1 (inclusive) whose tile is in
   * [x0, x1) × [y0, y1). `data` is null when the row holds none.
   */
  public getDeltasInRange(
    cx0: number,
    cx1: number,
    cy0: number,
    cy1: number,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
  ) {
    const rows = this.db.query(
      `SELECT x, y, data FROM map_deltas
       WHERE cx BETWEEN ? AND ? AND cy BETWEEN ? AND ?
         AND x >= ? AND x < ? AND y >= ? AND y < ?`,
      [cx0, cx1, cy0, cy1, x0, x1, y0, y1],
    );
    return rows.map(([x, y, data]) => ({
      x: x as number,
      y: y as number,
      data: data == null ? null : JSON.parse(data as string),
    }));
  }

  /**
   * When each saved chunk was last changed, in ms. Chunks saved before
   * chunk_meta existed use their newest row's timestamp (UTC, to the second).
   */
  public getChunkTimes() {
    const rows = this.db.query(
      `SELECT d.cx, d.cy, m.updated, MAX(d.timestamp) FROM map_deltas d
       LEFT JOIN chunk_meta m ON m.cx = d.cx AND m.cy = d.cy
       GROUP BY d.cx, d.cy`,
    );
    return rows.map(([cx, cy, updated, ts]) => ({
      cx: cx as number,
      cy: cy as number,
      updated: typeof updated === "number"
        ? updated
        : Date.parse(String(ts).replace(" ", "T") + "Z") || 0,
    }));
  }

  /** Every chunk with saved tiles: its tiles, and those with data. */
  public getChunkSummary() {
    const rows = this.db.query(
      `SELECT cx, cy, COUNT(*), COUNT(data) FROM map_deltas GROUP BY cx, cy ORDER BY cy, cx`,
    );
    return rows.map(([cx, cy, tiles, withData]) => ({
      cx: cx as number,
      cy: cy as number,
      tiles: tiles as number,
      withData: withData as number,
    }));
  }

  public getMeta(): Record<string, string> {
    const out: Record<string, string> = {};
    for (
      const [key, value] of this.db.query(`SELECT key, value FROM world_meta`)
    ) {
      out[key as string] = value as string;
    }
    return out;
  }

  public async setMeta(values: Record<string, string>) {
    await this.withLock(() => {
      for (const [key, value] of Object.entries(values)) {
        this.db.query(
          `INSERT OR REPLACE INTO world_meta (key, value) VALUES (?, ?)`,
          [key, value],
        );
      }
    });
  }

  public savePotion(
    username: string,
    potion: {
      id: string;
      name: string;
      icon: string;
      actions: unknown[];
      remainingUses: number;
      createdAt: number;
    },
  ) {
    this.db.query(
      `INSERT OR REPLACE INTO potion_inventory (id, username, potion_data, updated_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)`,
      [potion.id, username, JSON.stringify(potion)],
    );
  }

  public getAllPotions(username: string) {
    const rows = this.db.query(
      `SELECT id, potion_data FROM potion_inventory WHERE username = ? ORDER BY updated_at DESC`,
      [username],
    );

    return rows.map(([id, data]) => ({
      id: id as string,
      ...JSON.parse(data as string),
    }));
  }

  public deletePotion(id: string) {
    this.db.query(`DELETE FROM potion_inventory WHERE id = ?`, [id]);
  }

  public close() {
    this.db.close();
  }
}

export const serverDataBase = new mapServerDatabase();

/** Folder of the saved worlds (one <name>.db each). */
export const WORLD_DIR = pathFrom(import.meta.url, `../../../${WORLD_DB_DIR}`);

/** Db file of a world (not the default one). */
export const worldFile = (name: string) => `${WORLD_DIR}/${name}.db`;

/** Open dbs, by world name. The default world is serverDataBase. */
const opened = new Map<string, mapServerDatabase>();

/** The db of a world, opened once; null when the name is not valid or the world has no file. */
export async function worldDb(name: string): Promise<mapServerDatabase | null> {
  if (name === WORLD_DEFAULT) return serverDataBase;
  const db = opened.get(name);
  if (db) return db;
  if (!isValidWorldName(name) || !(await exists(worldFile(name)))) return null;
  const fresh = new mapServerDatabase(worldFile(name));
  opened.set(name, fresh);
  return fresh;
}

/** Makes the db file of a new world and keeps it open. */
export async function createWorldDb(name: string): Promise<mapServerDatabase> {
  await Deno.mkdir(WORLD_DIR, { recursive: true });
  const db = new mapServerDatabase(worldFile(name));
  opened.set(name, db);
  return db;
}

/** Closes a world's db (the tests, and before a delete). */
export function closeWorld(name: string): void {
  const db = opened.get(name);
  if (!db) return;
  db.close();
  opened.delete(name);
}
