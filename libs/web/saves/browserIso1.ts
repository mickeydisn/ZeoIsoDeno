/** A world of Iso game as the game shows it: what the browser's database holds (idbIso1.ts), nothing else. */
import type { Iso1Content } from "../../engine/saves/format.ts";
import type { BrowserSave } from "./flow.ts";
import { type Iso1Rows, readRows, writeRows } from "./idbIso1.ts";

export interface Iso1Source {
  rows(world: string): Promise<Iso1Rows>;
  write(world: string, rows: Iso1Rows): Promise<void>;
  now(): number;
}

export const iso1Source = (): Iso1Source => ({ rows: readRows, write: writeRows, now: () => Date.now() });

type Delta = Record<string, unknown> & { x: number; y: number };

const NAMES: Record<string, string> = { default: "Main world", iso2: "Iso 2 creation world" };

/** The world's content, or null when this browser holds nothing of it. */
export async function readIso1(src: Iso1Source, world: string): Promise<BrowserSave | null> {
  const rows = await src.rows(world);
  if (!rows.chunks.length && !rows.potions.length) return null;
  const byChunk = new Map<string, Delta[]>();
  for (const d of rows.deltas) {
    const list = byChunk.get(d.chunkId) ?? [];
    list.push(d.data as Delta);
    byChunk.set(d.chunkId, list);
  }
  const chunks: Iso1Content["chunks"] = [...byChunk].map(([id, deltas]) => {
    const [cx, cy] = id.split("_").map(Number);
    return { cx, cy, deltas: [...deltas].sort((a, b) => a.y - b.y || a.x - b.x) };
  }).sort((a, b) => a.cy - b.cy || a.cx - b.cx);
  const potions = [...rows.potions].sort((a, b) => String(a.id).localeCompare(String(b.id)));
  return { key: `iso1:${world}`, game: "iso1", land: { id: world }, content: { chunks, potions }, name: NAMES[world] ?? world };
}

/** The world of the browser becomes the file's one, in one transaction. The caller has put it on file first. */
export async function writeIso1(src: Iso1Source, world: string, content: Iso1Content): Promise<void> {
  const timestamp = src.now();
  await src.write(world, {
    chunks: content.chunks.map(({ cx, cy }) => ({ id: `${cx}_${cy}`, cx, cy, timestamp })),
    deltas: content.chunks.flatMap(({ cx, cy, deltas }) => deltas.map((data) => ({ chunkId: `${cx}_${cy}`, cx, cy, x: data.x as number, y: data.y as number, data, timestamp }))),
    potions: content.potions,
  });
}
