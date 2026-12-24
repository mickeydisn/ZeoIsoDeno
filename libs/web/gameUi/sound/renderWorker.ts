/// <reference lib="dom" />
/** The sounds are computed here, away from the page: one answer per sound, its arrays handed over. */
import { RENDER_ORDER } from "./catalog.ts";
import type { RenderMessage } from "./bank.ts";
import { renderSound } from "./render.ts";

const scope = self as unknown as { onmessage: (e: MessageEvent<Record<string, unknown>>) => void; postMessage(m: RenderMessage, transfer?: Transferable[]): void };

scope.onmessage = (e) => {
  for (const name of RENDER_ORDER) {
    const file = e.data[name];
    if (!file) continue;
    const start = performance.now();
    try {
      const clip = renderSound(file);
      scope.postMessage({ name, clip, ms: performance.now() - start }, clip.data.map((d) => d.buffer));
    } catch (err) {
      scope.postMessage({ name, error: String(err) });
    }
  }
  scope.postMessage({ done: true });
};
