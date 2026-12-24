/**
 * Replay card: walks the generation trace one event at a time. Step k shows
 * the grid after the first k events; the last step is the live result.
 */
import type {
  BuildingConfig,
  Phase,
} from "@iso-engine/generator/building/types.ts";
import type { EditorContext } from "../state.ts";
import type { GenerationSuccess } from "@iso-engine/generator/building/generate/generator.ts";
import { INIT_PHASE } from "@iso-engine/generator/building/generate/trace.ts";
import { byId, esc } from "../../../../libs/web/dom.ts";
import { describeEvent } from "./gridView.ts";

/** Short name of a phase, for the event line and the phase list. */
export function phaseLabel(phases: readonly Phase[], index: number): string {
  if (index === INIT_PHASE) return "INIT";
  const p = phases[index];
  if (!p) return `phase ${index + 1}`;
  if (p.kind === "grow") {
    return `${index + 1}. grow${p.target ? " " + p.target + " " + p.bias : ""}`;
  }
  return `${index + 1}. close ${p.select}`;
}

export class ReplayPanel {
  private readonly slider = byId<HTMLInputElement>("rp-slider");
  private readonly playBtn = byId<HTMLButtonElement>("rp-play");
  private readonly speedSelect = byId<HTMLSelectElement>("rp-speed");
  private readonly phaseSelect = byId<HTMLSelectElement>("rp-phase");
  private readonly infoEl = byId("rp-info");

  private result: GenerationSuccess | null = null;
  private phases: Phase[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private onChange: () => void = () => {};

  /** Events applied; equal to max on the live result. */
  get step(): number {
    return +this.slider.value;
  }

  get max(): number {
    return this.result?.trace.length ?? 0;
  }

  /** True when the final result (open cells included) should be drawn. */
  get atEnd(): boolean {
    return this.step >= this.max;
  }

  bind(ctx: EditorContext): void {
    this.onChange = ctx.redraw;
    this.slider.addEventListener("input", () => {
      this.pause();
      this.update();
    });
    byId("rp-first").addEventListener("click", () => this.goTo(0));
    byId("rp-prev").addEventListener("click", () => this.goTo(this.step - 1));
    byId("rp-next").addEventListener("click", () => this.goTo(this.step + 1));
    byId("rp-last").addEventListener("click", () => this.goTo(this.max));
    this.playBtn.addEventListener(
      "click",
      () => (this.timer === null ? this.play() : this.pause()),
    );
    this.speedSelect.addEventListener("change", () => {
      if (this.timer !== null) {
        this.pause();
        this.play();
      }
    });
    this.phaseSelect.addEventListener("change", () => {
      if (this.phaseSelect.value !== "") this.goTo(+this.phaseSelect.value + 1);
      this.phaseSelect.value = "";
    });
  }

  /** New generation: jump to the end (the live result). */
  setResult(result: GenerationSuccess | null, cfg: BuildingConfig): void {
    this.pause();
    this.result = result;
    this.phases = structuredClone(cfg.phases);
    this.slider.max = String(this.max);
    this.slider.value = String(this.max);
    this.slider.disabled = !result;
    this.renderPhaseList();
    this.showInfo();
  }

  private goTo(step: number): void {
    this.pause();
    this.slider.value = String(Math.max(0, Math.min(this.max, step)));
    this.update();
  }

  private play(): void {
    if (!this.result) return;
    if (this.atEnd) this.slider.value = "0";
    const perSecond = +this.speedSelect.value;
    // Above ~60 events/s, apply several events per tick.
    const perTick = Math.max(1, Math.round(perSecond / 60));
    const delay = Math.max(16, 1000 / perSecond);
    this.playBtn.textContent = "❚❚ pause";
    this.timer = setInterval(() => {
      this.slider.value = String(Math.min(this.max, this.step + perTick));
      this.update();
      if (this.atEnd) this.pause();
    }, delay);
  }

  private pause(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.playBtn.textContent = "▶ play";
  }

  private update(): void {
    this.showInfo();
    this.onChange();
  }

  /** "Jump to" list: the first event of each phase. */
  private renderPhaseList(): void {
    const starts = new Map<number, number>();
    this.result?.trace.forEach((e, i) => {
      const phase = e.kind === "clean" ? Infinity : e.phase;
      if (!starts.has(phase)) starts.set(phase, i);
    });
    const opts = [...starts].map(([phase, i]) => {
      const name = phase === Infinity
        ? "CLEAN"
        : phaseLabel(this.phases, phase);
      return `<option value="${i}">${esc(name)} (event ${i + 1})</option>`;
    });
    this.phaseSelect.innerHTML = `<option value="">jump to phase…</option>` +
      opts.join("");
  }

  private showInfo(): void {
    if (!this.result) {
      this.infoEl.textContent = "No trace (generation failed).";
      return;
    }
    const k = this.step;
    const head = `event ${k} / ${this.max}`;
    if (k === 0) {
      this.infoEl.textContent =
        `${head}: before the start tile (blocked cells only)`;
      return;
    }
    const e = this.result.trace[k - 1];
    const line = describeEvent(e, (i) => phaseLabel(this.phases, i));
    this.infoEl.textContent = `${head}: ${line}${
      this.atEnd ? " (final result, open cells in red)" : ""
    }`;
  }
}
