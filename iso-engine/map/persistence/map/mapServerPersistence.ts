import { IMapPersistence } from "../../interface.ts";
import { log } from "@engine/core/log.ts";

export class MapServerPersistence implements IMapPersistence {
  private baseUrl: string;

  constructor(baseUrl: string = "") {
    this.baseUrl = baseUrl;
  }

  /**
   * With replace, the server's rows of the chunk become exactly these deltas.
   * updatedAt (ms) is when the chunk was changed, the same time the local db
   * keeps for it.
   */
  async saveChunkDeltas(
    cx: number,
    cy: number,
    deltas: any[],
    replace = false,
    updatedAt = Date.now(),
  ): Promise<void> {
    if (deltas.length === 0) return;

    // Deltas are Tile.toDeltaJson(): { x, y, lvl?, color?, ... }. The server
    // stores everything but x, y as the row's data — do NOT re-wrap.
    const serverDeltas = deltas;
    const payload = { cx, cy, deltas: serverDeltas, replace, updatedAt };
    try {
      log.debug("[RemotePersistence] POST /api/map/deltas", {
        cx,
        cy,
        deltasCount: serverDeltas.length,
        sample: serverDeltas.slice(0, 3),
      });
    } catch {
      // ignore logging failure in constrained environments
    }

    const response = await fetch(`${this.baseUrl}/api/map/deltas`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      // Try parse JSON error body, fallback to text
      let errMsg = "Failed to save deltas to server";
      try {
        const parsed = await response.json();
        errMsg = parsed?.error || JSON.stringify(parsed) || errMsg;
      } catch {
        try {
          errMsg = await response.text();
        } catch {
          // keep fallback message
        }
      }
      throw new Error(errMsg);
    }
  }

  /** When each chunk saved on the server was last changed (ms). */
  async loadChunkTimes(): Promise<
    { cx: number; cy: number; updated: number }[]
  > {
    const response = await fetch(`${this.baseUrl}/api/map/chunks`);
    if (!response.ok) throw new Error(`GET /api/map/chunks: ${response.status}`);
    const data = await response.json();
    return data.chunks || [];
  }

  async loadChunkDeltas(cx: number, cy: number): Promise<any[]> {
    const response = await fetch(
      `${this.baseUrl}/api/map/deltas?cx=${cx}&cy=${cy}`,
    );

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || "Failed to load deltas from server");
    }

    const data = await response.json();
    return data.deltas || [];
  }
}

export const mapServerPersistence = new MapServerPersistence();
