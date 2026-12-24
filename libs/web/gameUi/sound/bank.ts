/**
 * The rendered sounds of the page. They are computed once, in a worker (renderWorker.ts), most used first; until a
 * sound is there the player keeps its short bip. Nothing here blocks the page: each answer only files an array.
 */
import type { ClipName } from "./catalog.ts";
import type { Clip } from "./render.ts";

export interface RenderStats {
  /** Time in the worker, all sounds and the longest one, in milliseconds. */
  total: number;
  longest: number;
  bytes: number;
  sounds: number;
  done: boolean;
}

export type RenderMessage = { name: ClipName; clip: Clip; ms: number } | { done: true } | { name: ClipName; error: string };

export class SoundBank {
  private clips = new Map<ClipName, Clip>();
  private asked = false;
  readonly stats: RenderStats = { total: 0, longest: 0, bytes: 0, sounds: 0, done: false };

  get(name: ClipName): Clip | undefined {
    return this.clips.get(name);
  }

  take(m: RenderMessage): void {
    if ("done" in m) {
      this.stats.done = true;
      return;
    }
    if ("error" in m) return console.warn(`Sound "${m.name}" not rendered, the bip stays:`, m.error);
    this.clips.set(m.name, m.clip);
    this.stats.total += m.ms;
    this.stats.longest = Math.max(this.stats.longest, m.ms);
    this.stats.bytes += m.clip.data.reduce((n, d) => n + d.byteLength, 0);
    this.stats.sounds++;
  }

  /** Asks `url` for the sound files and has `worker` render them; once per page. */
  async load(url: string, worker: () => Worker): Promise<void> {
    if (this.asked) return;
    this.asked = true;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}: ${res.status}`);
      const { configs } = await res.json() as { configs: Record<string, unknown> };
      const w = worker();
      w.onmessage = (e: MessageEvent<RenderMessage>) => {
        this.take(e.data);
        if ("done" in e.data) w.terminate();
      };
      w.onerror = (e) => console.warn("Sounds not rendered, the bips stay:", e.message);
      w.postMessage(configs);
    } catch (e) {
      console.warn("Sounds not rendered, the bips stay:", e);
    }
  }
}
