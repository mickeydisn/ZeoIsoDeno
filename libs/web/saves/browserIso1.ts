/**
 * A world of Iso game as the game shows it: the browser's database (idbIso1.ts), and, chunk by chunk, the
 * server's when it is newer or the browser has nothing (cachedPersistence.ts, syncChunks.ts).
 */
import type { MapChunksReply, MapDeltasReply } from "../../engine/world/api.ts";
import { contentHash, type Iso1Content } from "../../engine/saves/format.ts";
import { SavesClient, SavesUnavailable } from "./client.ts";
import type { BrowserSave } from "./flow.ts";
import { type Iso1Rows, readRows, writeRows } from "./idbIso1.ts";

export interface Iso1Source {
  rows(world: string): Promise<Iso1Rows>;
  write(world: string, rows: Iso1Rows): Promise<void>;
  send: typeof fetch;
  /** The server's map of the world becomes these chunks, all or none; false when it has no such world. */
  replaceServer(world: string, chunks: Iso1Content["chunks"], at: number): Promise<boolean>;
  now(): number;
}

export const iso1Source = (client = new SavesClient()): Iso1Source => ({
  rows: readRows,
  write: writeRows,
  send: (...a) => fetch(...a),
  replaceServer: (world, chunks, at) => client.replaceWorld(world, chunks, at),
  now: () => Date.now(),
});

type Delta = Record<string, unknown> & { x: number; y: number };

/** When each chunk was saved on the server; none for a world the server does not have. */
async function serverTimes(src: Iso1Source, world: string): Promise<Map<string, { cx: number; cy: number; updated: number }>> {
  const res = await src.send(`/api/map/chunks?world=${encodeURIComponent(world)}`, { cache: "no-store" });
  if (res.status === 404) return new Map();
  if (!res.ok) throw new Error(`the server's map could not be read (${res.status})`);
  const { chunks } = await res.json() as MapChunksReply;
  return new Map(chunks.map((c) => [`${c.cx}_${c.cy}`, c]));
}

async function serverDeltas(src: Iso1Source, world: string, cx: number, cy: number): Promise<Delta[]> {
  const res = await src.send(`/api/map/deltas?cx=${cx}&cy=${cy}&world=${encodeURIComponent(world)}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`a chunk of the server's map could not be read (${res.status})`);
  const { deltas } = await res.json() as MapDeltasReply;
  return (deltas as unknown as { x: number; y: number; data: unknown }[])
    .filter((r) => r.data && typeof r.data === "object")
    .map((r) => ({ x: r.x, y: r.y, ...r.data as object }));
}

const order = (a: { cx: number; cy: number }, b: { cx: number; cy: number }) => a.cy - b.cy || a.cx - b.cx;

/** The world's content, or null when neither this browser nor the server holds anything of it. */
export async function readIso1(src: Iso1Source, world: string): Promise<BrowserSave | null> {
  const rows = await src.rows(world);
  const local = new Map<string, Delta[]>();
  for (const d of rows.deltas) {
    const list = local.get(d.chunkId) ?? [];
    list.push(d.data as Delta);
    local.set(d.chunkId, list);
  }
  const localAt = new Map(rows.chunks.map((c) => [c.id, c.timestamp]));
  const remote = await serverTimes(src, world);
  if (!rows.chunks.length && !rows.potions.length && !remote.size) return null;
  const chunks: Iso1Content["chunks"] = [];
  for (const id of new Set([...local.keys(), ...remote.keys()])) {
    const [cx, cy] = id.split("_").map(Number), there = remote.get(id);
    let deltas = local.get(id) ?? [];
    if (there && (!deltas.length || there.updated > (localAt.get(id) ?? 0))) {
      const newer = await serverDeltas(src, world, cx, cy);
      if (newer.length) deltas = newer;
    }
    if (deltas.length) chunks.push({ cx, cy, deltas: [...deltas].sort((a, b) => a.y - b.y || a.x - b.x) });
  }
  const potions = [...rows.potions].sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const name = world === "default" ? "Main world" : world;
  return { key: `iso1:${world}`, game: "iso1", land: { id: world }, content: { chunks: chunks.sort(order), potions }, name };
}

/** The server's chunks alone, when they hold tiles the content does not: null otherwise. */
export async function serverOnly(src: Iso1Source, world: string, content: Iso1Content): Promise<Iso1Content | null> {
  const held = new Set(content.chunks.flatMap((c) => c.deltas.map(contentHash)));
  const chunks: Iso1Content["chunks"] = [];
  for (const { cx, cy } of (await serverTimes(src, world)).values()) {
    const deltas = (await serverDeltas(src, world, cx, cy)).sort((a, b) => a.y - b.y || a.x - b.x);
    if (deltas.length) chunks.push({ cx, cy, deltas });
  }
  const more = chunks.some((c) => c.deltas.some((d) => !held.has(contentHash(d))));
  return more ? { chunks: chunks.sort(order), potions: content.potions } : null;
}

/**
 * The world of the browser, and of the server, becomes the file's one. The caller has put both on file first.
 * Each side changes in one transaction; when the server's fails, the browser's rows are put back.
 */
export async function writeIso1(src: Iso1Source, world: string, content: Iso1Content): Promise<void> {
  const at = src.now(), before = await src.rows(world);
  const kept = new Set(content.chunks.map((c) => `${c.cx}_${c.cy}`));
  // the chunks built since the file stay as emptied ones, newer than what another page may hold
  const extra = [...new Set([...before.chunks.map((c) => c.id), ...(await serverTimes(src, world)).keys()])]
    .filter((id) => !kept.has(id))
    .map((id) => ({ cx: Number(id.split("_")[0]), cy: Number(id.split("_")[1]), deltas: [] as Record<string, unknown>[] }));
  const all = [...content.chunks, ...extra];
  await src.write(world, {
    chunks: all.map(({ cx, cy }) => ({ id: `${cx}_${cy}`, cx, cy, timestamp: at })),
    deltas: all.flatMap(({ cx, cy, deltas }) => deltas.map((data) => ({ chunkId: `${cx}_${cy}`, cx, cy, x: data.x as number, y: data.y as number, data, timestamp: at }))),
    potions: content.potions,
  });
  try {
    await src.replaceServer(world, all, at);
  } catch (e) {
    // a site without the server (a published game) has no server map to change
    if (e instanceof SavesUnavailable && (e.status === 404 || e.status === 405)) return;
    await src.write(world, before);
    throw e;
  }
}
