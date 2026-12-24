/**
 * A world of Iso game as the game shows it: the browser's database (idbIso1.ts), and, chunk by chunk, the
 * server's when it is newer or the browser has nothing (cachedPersistence.ts, syncChunks.ts).
 */
import type { MapChunksReply, MapDeltasReply } from "../../engine/world/api.ts";
import type { Iso1Content } from "../../engine/saves/format.ts";
import type { BrowserSave } from "./flow.ts";
import { type Iso1Rows, readRows, writeRows } from "./idbIso1.ts";

export interface Iso1Source {
  rows(world: string): Promise<Iso1Rows>;
  write(world: string, rows: Iso1Rows): Promise<void>;
  send: typeof fetch;
  now(): number;
}

export const iso1Source = (): Iso1Source => ({ rows: readRows, write: writeRows, send: (...a) => fetch(...a), now: () => Date.now() });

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

/** The world's content, or null when this browser holds nothing of it. */
export async function readIso1(src: Iso1Source, world: string): Promise<BrowserSave | null> {
  const rows = await src.rows(world);
  if (!rows.chunks.length && !rows.potions.length) return null;
  const local = new Map<string, Delta[]>();
  for (const d of rows.deltas) {
    const list = local.get(d.chunkId) ?? [];
    list.push(d.data as Delta);
    local.set(d.chunkId, list);
  }
  const localAt = new Map(rows.chunks.map((c) => [c.id, c.timestamp]));
  const remote = await serverTimes(src, world);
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

/**
 * The world of the browser, and of the server, becomes the file's one. The chunks changed since the file are
 * emptied: the caller has put the browser's world on file first. Gives the chunks the server did not take.
 */
export async function writeIso1(src: Iso1Source, world: string, content: Iso1Content): Promise<number> {
  const at = src.now();
  const before = await src.rows(world), remote = await serverTimes(src, world);
  const kept = new Set(content.chunks.map((c) => `${c.cx}_${c.cy}`));
  const extra = [...new Set([...before.chunks.map((c) => c.id), ...remote.keys()])]
    .filter((id) => !kept.has(id))
    .map((id) => ({ cx: Number(id.split("_")[0]), cy: Number(id.split("_")[1]), deltas: [] as Record<string, unknown>[] }));
  const all = [...content.chunks, ...extra];
  await src.write(world, {
    chunks: all.map(({ cx, cy }) => ({ id: `${cx}_${cy}`, cx, cy, timestamp: at })),
    deltas: all.flatMap(({ cx, cy, deltas }) => deltas.map((data) => ({ chunkId: `${cx}_${cy}`, cx, cy, x: data.x as number, y: data.y as number, data, timestamp: at }))),
    potions: content.potions,
  });
  let failed = 0;
  for (const { cx, cy, deltas } of all) {
    const res = await src.send("/api/map/deltas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ world, cx, cy, deltas, replace: true, updatedAt: at }),
    });
    await res.body?.cancel();
    if (!res.ok && res.status !== 404) failed++;
  }
  return failed;
}
