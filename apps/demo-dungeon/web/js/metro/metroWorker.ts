/// <reference lib="webworker" />
/**
 * The thread of « Dernier métro »: what one needs to start (the drums, the bass, the tune, the first buildings), then the rest
 * while one plays. Each is sent as soon as it is made.
 */
import type { Kits } from "../fire/stage.ts";
import { cars, type Model, townModels } from "./models.ts";
import { AGES, type Voice } from "./score.ts";
import { type Sounds, type Tone, tones } from "./tones.ts";

/** Where the kits are, an address for each age; whether there is sound, and where the sounds are. */
export interface Ask { homes: string[]; works: string[]; sound: boolean; sounds: string }
export type Told = { cars: Model[] } | { tone: Tone } | { share: number } | { town: Model[] } | { failed: string };

/** The voices one does not start without. */
const FIRST: readonly Voice[] = ["kick", "hat", "clap", "rise", "boom", "tock", "bass", "lead"];

const post = (told: Told, give: ArrayBufferLike[] = []) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(told, give as ArrayBuffer[]);
const arrays = (all: Model[]) => all.flatMap((m) => [m.position.buffer, m.color.buffer, m.index.buffer]);
/** A small server refuses some of many calls at once: one call at a time, each tried again. */
const TRIES = 5, PATIENCE = 8000;
async function get<T>(url: string, what: string): Promise<T> {
  for (let left = TRIES;; left--) {
    try {
      const got = await fetch(url, { signal: AbortSignal.timeout?.(PATIENCE) });
      if (!got.ok) throw new Error(`${what} manquent (${got.status})`);
      return await got.json() as T;
    } catch (e) {
      if (left <= 1) throw e;
      await new Promise((again) => setTimeout(again, 400));
    }
  }
}
const kits = async (url: string): Promise<Kits> => (await get<{ kits: Kits }>(url, "les dessins")).kits;

self.onmessage = async ({ data }: MessageEvent<Ask>) => {
  try {
    const own = cars();
    post({ cars: own }, arrays(own));
    // (without the sounds the game goes on, silent)
    let music: Generator<Tone> | null = null;
    if (data.sound) try { music = tones(await get<Sounds>(data.sounds, "les sons")); } catch (e) { console.warn("metro: no sound", e); }
    const plays = (tone: Tone) => post({ tone }, [tone.left.buffer, ...(tone.right ? [tone.right.buffer] : [])]);
    let share = 0;
    const [homes, works] = [await kits(data.homes[0]), await kits(data.works[0])], first = townModels(AGES[0], homes, works);
    post({ share: share = 0.1 });
    let next = music?.next();
    for (; next && !next.done && FIRST.includes(next.value.voice); next = music!.next()) plays(next.value), post({ share: share = Math.min(0.6, share + 0.02) });
    for (const town of first) {
      post({ town }, arrays(town));
      // (the rest of the music before more buildings: it is missed more)
      for (; next && !next.done; next = music!.next()) plays(next.value);
    }
    for (const [i, age] of AGES.entries()) if (i) {
      const homes = await kits(data.homes[i]), works = await kits(data.works[i]);
      for (const town of townModels(age, homes, works)) post({ town }, arrays(town));
    }
  } catch (e) {
    post({ failed: e instanceof Error ? e.message : String(e) });
  }
};
