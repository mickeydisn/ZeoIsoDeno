/** The worlds saved on the server (data/*.db), through the GET routes of libs/server/world/worldFiles.ts. */
import { fetchJson } from "../../../../libs/web/http.ts";
import type { TileDelta, WorldInfo, WorldState } from "@iso-engine/world/types.ts";
import type { MapFiles } from "@iso-engine/generator/map/types.ts";

const API = "./api";
/** Side of one request, in chunks. */
const BLOCK = 16, CHUNK = 32;

export interface ServerState {
  worlds: WorldInfo[];
  configs: Record<string, Partial<MapFiles>>;
}

export const readServerState = (): Promise<ServerState> => fetchJson(`${API}/state`, { cache: "no-store" });

export const readServerWorld = (name: string): Promise<WorldState> =>
  fetchJson(`${API}/worlds/${encodeURIComponent(name)}`, { cache: "no-store" });

export async function readServerTiles(world: WorldState): Promise<TileDelta[]> {
  const blocks = new Set(world.chunks.map((c) => `${Math.floor(c.cx / BLOCK)},${Math.floor(c.cy / BLOCK)}`));
  const out: TileDelta[] = [];
  for (const block of blocks) {
    const [bx, by] = block.split(",").map(Number), side = BLOCK * CHUNK;
    const q = new URLSearchParams({ x0: String(bx * side), y0: String(by * side), x1: String((bx + 1) * side), y1: String((by + 1) * side), cs: String(CHUNK) });
    const url = `${API}/worlds/${encodeURIComponent(world.info.name)}/deltas?${q}`;
    for (const d of (await fetchJson<{ deltas: TileDelta[] }>(url, { cache: "no-store" })).deltas) out.push(d);
  }
  return out;
}
