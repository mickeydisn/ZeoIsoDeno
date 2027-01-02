/// <reference lib="dom" />
/** Computes the notes of a piece, or its WAV file, away from the page. */
import { mixdown, wavOf } from "../../../libs/web/gameUi/sound/music/mixdown.ts";
import type { Plan } from "../../../libs/web/gameUi/sound/music/piece.ts";
import type { Clip } from "../../../libs/web/gameUi/sound/render/render.ts";
import { renderTone, type ToneAsk, tonesFor } from "../../../libs/web/gameUi/sound/music/tones.ts";

export type Ask = { tones: ToneAsk[] } | { plan: Plan; files: Record<string, unknown>; rate: number };
export type Answer = { tone: string; clip: Clip } | { wav: Uint8Array<ArrayBuffer> } | { done: true } | { error: string };

const scope = self as unknown as { onmessage: (e: MessageEvent<Ask>) => void; postMessage(m: Answer, transfer?: Transferable[]): void };

scope.onmessage = ({ data }) => {
  try {
    if ("tones" in data) {
      for (const ask of data.tones) {
        const clip = renderTone(ask);
        scope.postMessage({ tone: ask.key, clip }, [...clip.data, ...(clip.right ?? [])].map((d) => d.buffer));
      }
    } else {
      const wav = wavOf(mixdown(data.plan, tonesFor(data.plan, data.files, data.rate), data.files, data.rate), data.rate);
      scope.postMessage({ wav }, [wav.buffer]);
    }
    scope.postMessage({ done: true });
  } catch (e) {
    scope.postMessage({ error: String(e) });
  }
};
