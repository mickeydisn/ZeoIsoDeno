/**
 * The rendered sounds of the page. Each is computed once in the life of its recipe, in a worker (renderWorker.ts), most
 * used first, then kept in the browser (clipCache.ts): the next launch reads them and starts no worker. Until a sound
 * is there the player keeps its short bip. Nothing here blocks the page: each answer only files an array.
 */
import { type ClipName, RENDER_ORDER } from "../catalog.ts";
import { browserClips, clipBytes, clipKey, type ClipStore } from "./clipCache.ts";
import type { Clip } from "./render.ts";
import type { ToneAsk } from "../music/tones.ts";

export interface RenderStats {
  /** Time in the worker, all sounds and the longest one, in milliseconds. */
  total: number;
  longest: number;
  bytes: number;
  sounds: number;
  /** Those read from the browser, not computed. */
  kept: number;
  /** Workers computing now. */
  workers: number;
  done: boolean;
}

export type RenderMessage = { name: ClipName; clip: Clip; ms: number } | { done: true } | { name: ClipName; error: string };
/** The answers to `{ tones }`: the notes of a piece of music. */
export type ToneMessage = { tone: string; clip: Clip; ms: number } | { tone: string; error: string } | { done: true };

export class SoundBank {
  private clips = new Map<ClipName, Clip>();
  private asked = false;
  /** The sound files as the server has them, the instruments and the pieces of music with them. */
  files: Record<string, unknown> = {};
  private worker: (() => Worker) | null = null;
  /** The notes are computed one piece after the other. */
  private tail: Promise<unknown> = Promise.resolve();
  readonly stats: RenderStats = { total: 0, longest: 0, bytes: 0, sounds: 0, kept: 0, workers: 0, done: false };

  constructor(private store: ClipStore = browserClips()) {}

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
    this.spent(m.ms);
    this.stats.bytes += clipBytes(m.clip);
    this.stats.sounds++;
  }
  private spent(ms: number): void {
    this.stats.total += ms;
    this.stats.longest = Math.max(this.stats.longest, ms);
  }

  /** Asks `url` for the sound files, reads those rendered before and has `worker` render the others; once per page. */
  async load(url: string, worker: () => Worker): Promise<void> {
    if (this.asked) return;
    this.asked = true;
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}: ${res.status}`);
      const { configs } = await res.json() as { configs: Record<string, unknown> };
      this.worker = worker;
      this.files = configs;
      const missing: Record<string, unknown> = {}, keys = new Map<string, string>();
      for (const name of RENDER_ORDER) {
        if (!configs[name]) continue;
        const key = clipKey(configs[name]), clip = await this.read(key);
        if (clip) this.take({ name, clip, ms: 0 }), this.stats.kept++;
        else missing[name] = configs[name], keys.set(name, key);
      }
      if (!keys.size) return this.take({ done: true });
      await this.render<RenderMessage>(missing, (m) => {
        this.take(m);
        if ("clip" in m) this.keep(keys.get(m.name)!, m.clip);
      });
    } catch (e) {
      console.warn("Sounds not rendered, the bips stay:", e);
    }
  }

  /** The notes a piece of music asks for, by their key: those kept in the browser, and the others computed now. */
  tones(asks: readonly ToneAsk[]): Promise<Map<string, Clip>> {
    const next = this.tail.then(() => this.makeTones(asks));
    this.tail = next.catch(() => {});
    return next;
  }
  private async makeTones(asks: readonly ToneAsk[]): Promise<Map<string, Clip>> {
    const out = new Map<string, Clip>(), missing: ToneAsk[] = [], keys = new Map(asks.map((a) => [a.key, clipKey(a)]));
    await Promise.all(asks.map(async (a) => {
      const clip = await this.read(keys.get(a.key)!);
      if (clip) out.set(a.key, clip);
      else missing.push(a);
    }));
    if (!missing.length) return out;
    await this.render<ToneMessage>({ tones: missing }, (m) => {
      if ("done" in m) return;
      if ("error" in m) return console.warn(`Note "${m.tone}" not rendered:`, m.error);
      out.set(m.tone, m.clip);
      this.spent(m.ms);
      this.keep(keys.get(m.tone)!, m.clip);
    });
    return out;
  }

  /** One worker for this work; it goes when the work is done. */
  private render<M extends RenderMessage | ToneMessage>(work: unknown, answer: (m: M) => void): Promise<void> {
    if (!this.worker) return Promise.reject(new Error("no worker to render sounds"));
    const w = this.worker();
    this.stats.workers++;
    return new Promise<void>((resolve, reject) => {
      w.onmessage = (e: MessageEvent<M>) => {
        answer(e.data);
        if ("done" in e.data) resolve();
      };
      w.onerror = (e) => reject(new Error(e.message));
      w.postMessage(work);
    }).finally(() => (this.stats.workers--, w.terminate()));
  }

  private read(key: string): Promise<Clip | undefined> {
    return this.store.get(key).catch((e) => void console.warn("Kept sound not read:", e));
  }
  private keep(key: string, clip: Clip): void {
    this.store.put(key, clip).catch((e) => console.warn("Sound not kept:", e));
  }
}
