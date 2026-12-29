/// <reference lib="dom" />
/** With `?stats` in the address: the longest stops of the last seconds and what they were made of, to read on a phone. */
import type { SceneStats } from "@iso-game/protocol/sceneMessages.ts";
import { h } from "../../../../libs/web/dom.ts";

/** Ms of a stop one feels, the lines kept, and the seconds they stay. */
const FELT = 60, LINES = 5, STAY = 30;

/** What a second held of stops; null: nothing one feels. `page`: the longest wait of the page itself, ms. Pure. */
export function stopLine(s: SceneStats, page: number): { ms: number; text: string } | null {
  const slow = s.slow?.all ?? 0, late = s.late ?? 0, heard = s.heard ?? 0, ms = Math.max(slow, late, heard, page);
  if (ms < FELT) return null;
  const parts = s.slow ? `sol ${s.slow.ground}, bâtiments ${s.slow.sprites}, autres ${s.slow.items + s.slow.marks + s.slow.night}, fin ${s.slow.end}` : "";
  return { ms, text: `${Math.round(ms)} ms | attente ${late} | dessin ${slow} (${parts}) | ordres ${heard} | page ${Math.round(page)}` };
}

export class Meter {
  private box = h("pre", { class: "meter" });
  private lines: { at: number; ms: number; text: string }[] = [];
  private page = 0;

  constructor(host: HTMLElement) {
    host.append(this.box);
    let last = performance.now();
    const beat = (now: number) => (this.page = Math.max(this.page, now - last), last = now, requestAnimationFrame(beat));
    requestAnimationFrame(beat);
  }

  hear(s: SceneStats): void {
    const now = performance.now(), line = stopLine(s, this.page);
    this.page = 0;
    if (line) this.lines.push({ at: now, ...line });
    this.lines = this.lines.filter((l) => now - l.at < STAY * 1000).sort((a, b) => b.ms - a.ms).slice(0, LINES);
    this.box.textContent = [`${s.fps} images/s | sol ${s.groundMB} Mo, images ${s.sheetMB} Mo, écran ${s.screenMB} Mo`, ...this.lines.map((l) => l.text)].join("\n");
  }
}
