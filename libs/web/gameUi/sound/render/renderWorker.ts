/// <reference lib="dom" />
/**
 * The sounds are computed here, away from the page: one answer per sound, its arrays handed over. The first ones come
 * as fast as may be, then the worker rests between two sounds, so a first launch never holds a core for long.
 */
import { type ClipName, RENDER_ORDER } from "../catalog.ts";
import type { RenderMessage, ToneMessage } from "./bank.ts";
import { clipArrays } from "./clipCache.ts";
import { type Clip, renderSound } from "./render.ts";
import { renderTone, type ToneAsk } from "../music/tones.ts";

const scope = self as unknown as { onmessage: (e: MessageEvent<Record<string, unknown>>) => void; postMessage(m: RenderMessage | ToneMessage, transfer?: Transferable[]): void };

/** Milliseconds of work before the rests, and how long a rest is for the work done. */
const AT_ONCE = 700, REST = 3;
/** The notes of a piece are waited for: no more rests after this long (ms). */
const WAITED = 5000;

const rest = (ms: number) => new Promise((r) => setTimeout(r, ms));

scope.onmessage = async ({ data }) => {
  const tones = data.tones as ToneAsk[] | undefined, start = performance.now();
  let worked = 0;
  const one = async (make: () => Clip, said: { name: ClipName } | { tone: string }) => {
    const from = performance.now();
    try {
      const clip = make(), ms = performance.now() - from;
      scope.postMessage({ ...said, clip, ms }, [...new Set(clipArrays(clip).map((d) => d.buffer))]);
    } catch (err) {
      scope.postMessage({ ...said, error: String(err) });
    }
    const ms = performance.now() - from;
    worked += ms;
    if (tones ? performance.now() - start < WAITED : worked > AT_ONCE) await rest(ms * REST);
  };
  if (tones) for (const ask of tones) await one(() => renderTone(ask), { tone: ask.key });
  else for (const name of RENDER_ORDER) if (data[name]) await one(() => renderSound(data[name]), { name });
  scope.postMessage({ done: true });
};
