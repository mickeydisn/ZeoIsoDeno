/// <reference lib="dom" />
/**
 * Replay bar: buttons, slider, a timeline of the steps (one tick per step,
 * coloured by kind) and a line about the current step.
 */
import { CITY_SECTIONS } from "@iso-engine/generator/city/fields.ts";
import { byId, esc } from "../../../../libs/web/dom.ts";
import type { CityStep } from "@iso-engine/generator/city/sim/city.ts";
import type { SimResult } from "@iso-engine/generator/city/sim/run.ts";

const sectionLabel = (key: string) =>
  CITY_SECTIONS.find((s) => s.key === key)?.label ?? key;

export function describeStep(s: CityStep): string {
  if (s.kind === "none") {
    return s.section === "mainBuilding"
      ? `building ${s.loop + 1}: no place found`
      : `road step ${s.loop + 1}: no node could grow`;
  }
  const where = `(${s.from.join(", ")}) → (${s.to.join(", ")})`;
  const path = s.path ? `path ${s.path.length / 2} tiles` : "no path";
  if (s.kind === "building") {
    const b = s.building!;
    return `building ${b.id + 1} · ${
      esc(b.type)
    } · ${b.tiles} tiles · ${where} · ${
      s.path ? path : "no path (the building covers its end)"
    }`;
  }
  const label = s.kind === "connect"
    ? "Connecting road"
    : sectionLabel(s.section);
  return `road step ${s.loop + 1} · ${label} ${where} · ${path}${
    s.recentred ? " · centre moves here" : ""
  }`;
}

export class Replay {
  readonly slider = byId<HTMLInputElement>("rpSlider");
  readonly info = byId("rpInfo");
  readonly timeline = byId("rpTimeline");
  readonly playBtn = byId<HTMLButtonElement>("rpPlay");
  readonly speedSel = byId<HTMLSelectElement>("rpSpeed");
  step = 0;
  private total = 0;
  private result: SimResult | null = null;
  private timer = 0;

  constructor(private readonly onStep: (step: number) => void) {
    this.slider.addEventListener(
      "input",
      () => this.go(+this.slider.value, false),
    );
    byId("rpFirst").addEventListener("click", () => this.go(0));
    byId("rpPrev").addEventListener("click", () => this.go(this.step - 1));
    byId("rpNext").addEventListener("click", () => this.go(this.step + 1));
    byId("rpLast").addEventListener("click", () => this.go(this.total));
    this.playBtn.addEventListener("click", () => this.toggle());
    this.timeline.addEventListener("click", (ev) => {
      const t = (ev.target as Element).closest<HTMLElement>("[data-step]");
      if (t) this.go(+t.dataset.step! + 1);
    });
  }

  get playing(): boolean {
    return this.timer !== 0;
  }

  setResult(r: SimResult): void {
    this.result = r;
    this.total = r.steps.length;
    this.slider.max = String(this.total);
    this.timeline.innerHTML = r.steps.map((s, i) =>
      `<span class="tick t-${
        s.kind === "none"
          ? "none"
          : s.kind === "connect"
          ? "connectRoad"
          : s.section
      }" data-step="${i}" title="${i + 1}: ${
        describeStep(s).replace(/"/g, "&quot;")
      }"></span>`
    ).join("");
    if (!this.playing) this.go(this.total, false);
    else this.go(Math.min(this.step, this.total), false);
  }

  go(step: number, stop = true): void {
    if (stop) this.stop();
    this.step = Math.max(0, Math.min(this.total, step));
    this.slider.value = String(this.step);
    const r = this.result;
    const prev = this.timeline.querySelector(".tick.is-cur");
    prev?.classList.remove("is-cur");
    if (r && this.step > 0) {
      this.timeline.children[this.step - 1]?.classList.add("is-cur");
    }
    this.info.innerHTML = !r
      ? ""
      : this.step === 0
      ? `Step 0 / ${this.total} · the empty map`
      : `Step ${this.step} / ${this.total} · ${
        describeStep(r.steps[this.step - 1])
      }${this.step === this.total ? " · final" : ""}`;
    this.onStep(this.step);
  }

  toggle(): void {
    if (this.playing) return this.stop();
    if (this.step >= this.total) this.go(0, false);
    this.playBtn.textContent = "❚❚ Pause";
    const tick = () => {
      if (this.step >= this.total) return this.stop();
      this.go(this.step + 1, false);
      this.timer = window.setTimeout(tick, 1000 / +this.speedSel.value);
    };
    this.timer = window.setTimeout(tick, 0);
  }

  stop(): void {
    clearTimeout(this.timer);
    this.timer = 0;
    this.playBtn.textContent = "▶ Play";
  }
}
