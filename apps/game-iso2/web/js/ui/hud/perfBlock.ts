/// <reference lib="dom" />
/**
 * The first line of the left column, when the player asks for it (Paramètres > Image): pictures per second, the worst one of
 * the last second, the memory. Opened, the last
 * spikes and "Copier", which gives them with the detailed figures (perfMeter.ts).
 */
import { h } from "../../../../../../libs/web/dom.ts";
import { lineOf, type PerfSample, remember, type Spike, spikesOf } from "../../play/speed/perfSpikes.ts";
import { fold, grow } from "../../../../../../libs/web/gameUi/kit/pieces.ts";
import { shown } from "../../../../../../libs/web/gameUi/games/settings.ts";
import { act, Block, type Folds, inside } from "./block.ts";

const TONE: Record<string, string> = { ok: "ok", warn: "gold", bad: "bad" };

export class PerfBlock extends Block {
  private spikes: Spike[] = [];
  private last: PerfSample | null = null;
  private detail: string[] = [];
  private copied = false;

  constructor(private folds: Folds) {
    super("perf");
  }

  /** Once a second. */
  hear(s: PerfSample, detail: string[]): void {
    this.spikes = remember(this.spikes, spikesOf(this.last, s), s.at);
    this.last = s;
    this.detail = detail;
    this.show();
  }

  /** What "Copier" puts on the clipboard. */
  report(): string {
    const s = this.last;
    if (!s) return "";
    return [lineOf(s, this.spikes).text, "Pics (2 dernières minutes) :", ...this.said(s), ...this.detail].join("\n");
  }

  private said(s: PerfSample): string[] {
    return this.spikes.length ? [...this.spikes].reverse().map((x) => `il y a ${Math.round((s.at - x.at) / 1000)} s : ${x.text} (${x.context})`) : ["aucun"];
  }

  private show(): void {
    if (!shown.perf) return this.draw(null, () => []);
    const s = this.last!, line = lineOf(s, this.spikes), open = this.folds.isOpen("perf"), lines = open ? this.said(s) : [];
    this.draw([line, lines, this.copied], () => {
      const head = fold(open, `Performance : ${line.text}, ${line.word}`, () => (this.folds.flip("perf"), this.copied = false, this.show()), grow(line.text), h("b", { class: TONE[line.tone] ?? "" }, line.word));
      if (!open) return [head];
      const copy = () => void navigator.clipboard.writeText(this.report()).then(() => (this.copied = true, this.show()));
      return [head, inside(...lines.map((t) => h("small", {}, t)), act("copy", this.copied ? "Copié" : "Copier", copy))];
    }, open);
  }
}
