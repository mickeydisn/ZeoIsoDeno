/// <reference lib="dom" />
/**
 * What the game costs: the worker tells its figures once a second, for the first line of the left column
 * (ui/hud/perfBlock.ts) and, with `?perf=1` in the address or Ctrl + Shift + F, for a detailed box with "Copier".
 */
import { h } from "../../../../../libs/web/dom.ts";
import { sound } from "../../../../../libs/web/gameUi/sound.ts";
import { buildingAt } from "@iso-engine/game/growing.ts";
import type { SceneClient } from "../../../../../iso-game/protocol/sceneClient.ts";
import type { SceneStats } from "../../../../../iso-game/protocol/sceneMessages.ts";
import type { GameIso } from "./gameIso.ts";
import type { PerfSample } from "./perfSpikes.ts";
import type { StageIso } from "./stageIso.ts";

export interface PageCost {
  /** Steps of the page in the second, and milliseconds: all of them, their interface, the worst one. */
  steps: number;
  ms: number;
  hud: number;
  worst: number;
}
export interface SoundCost {
  workers: number;
  sounds: number;
  kept: number;
  total: number;
  done: boolean;
}

const core = (ms: number) => `${(ms / 10).toFixed(1)} %`;
const each = (ms: number, n: number) => `${(n ? ms / n : 0).toFixed(2)} ms`;

/** The lines of the box. `p` and `s`: of one second. */
export function perfLines(p: PageCost, s: SceneStats | null, a: SoundCost, screen: string): string[] {
  return [
    `Page : ${p.steps} pas/s, ${each(p.ms, p.steps)} par pas (interface ${each(p.hud, p.steps)}), pire ${p.worst.toFixed(1)} ms, ${core(p.ms)} d'un cœur`,
    ...(s
      ? [
        `Dessin : ${s.fps} images/s, ${each(s.spent, s.fps)} par image, ${core(s.spent)} d'un cœur, pire attente ${s.worst} ms`,
        `  sol ${s.ground}, objets ${s.sprites}, tapis ${s.items}, marques ${s.marks}, ciel ${s.night}, effets ${s.effects} ms`,
        `  ${s.drawn} dessins par image, ${s.baked} sols refaits, ${s.sheets} planches (${s.sheetMB} Mo), sol ${s.groundMB} Mo, écran ${s.screenMB} Mo`,
      ]
      : ["Dessin : en attente"]),
    `Son : ${a.workers ? "calcul en cours" : a.done ? "au repos" : "pas encore demandé"}, ${a.sounds} sons dont ${a.kept} gardés, ${Math.round(a.total)} ms calculées`,
    `Écran : ${screen}`,
  ];
}

export interface MeterParts {
  stage: StageIso;
  jeu: GameIso;
  client: SceneClient;
}

export class PerfMeter {
  private root: HTMLElement | null = null;
  private text = h("pre", { style: { margin: "0", font: "12px/1.45 ui-monospace, Menlo, monospace", "white-space": "pre-wrap" } });
  private hud = 0;

  constructor(private parts: MeterParts) {
    parts.client.send("stats", { on: true });
    // the interface is timed by standing before its door
    const { screen } = parts.jeu, frame = screen.frame;
    screen.frame = (o) => {
      const from = performance.now();
      frame.call(screen, o);
      this.hud += performance.now() - from;
    };
    globalThis.addEventListener("keydown", (e: KeyboardEvent) => {
      if (e.code !== "KeyF" || !e.ctrlKey || !e.shiftKey || e.repeat) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.toggle();
    }, { capture: true });
    if (new URLSearchParams(location.search).has("perf")) this.toggle();
  }

  toggle(): void {
    if (this.root) {
      this.root.remove(), this.root = null;
      return;
    }
    const copy = h("button", { type: "button", class: "i2-btn small", onclick: () => void navigator.clipboard.writeText(this.text.textContent ?? "").then(() => (copy.textContent = "Copié")) }, "Copier") as HTMLButtonElement;
    this.root = h("div", { style: { position: "fixed", left: "8px", top: "64px", "z-index": "9999", padding: "8px 10px", background: "rgba(20, 22, 24, .88)", color: "#e8f0e8", "border-radius": "8px", "max-width": "620px" } }, this.text, copy);
    this.text.textContent = "Mesure…";
    document.body.append(this.root);
  }

  /** The worker's figures, once a second: the page's own are read with them. */
  hear(s: SceneStats): void {
    const { spent } = this.parts.stage, ratio = devicePixelRatio;
    const lines = perfLines({ ...spent, hud: this.hud }, s, sound.bank.stats, `${innerWidth} × ${innerHeight}, ${ratio} px par point`);
    if (this.root) this.text.textContent = lines.join("\n");
    // a hidden page is slowed by the browser: nothing to say of it
    if (!document.hidden) this.parts.jeu.isoHud?.perf(this.sample(s), lines);
    Object.assign(spent, { ms: 0, steps: 0, worst: 0 }), this.hud = 0;
  }

  private sample(s: SceneStats): PerfSample {
    const memory = (performance as { memory?: { usedJSHeapSize: number } }).memory, { jeu } = this.parts;
    const tile = jeu.aim.tile, state = jeu.session?.state;
    const context = [
      tile && state && buildingAt(state, tile.x, tile.y) ? "souris sur un bâtiment" : "hors bâtiment",
      ...(jeu.controls.details ? ["vue Alt"] : []),
      ...(jeu.isoHud?.frames.isOpen ? ["fenêtre ouverte"] : []),
    ].join(", ");
    return { at: performance.now(), fps: s.fps, followed: s.followed ?? 0, wait: s.wait ?? 0, late: s.late ?? 0, page: this.parts.stage.spent.worst, heap: memory ? memory.usedJSHeapSize / 1e6 : null, drawing: s.sheetMB + s.groundMB + s.screenMB, context };
  }
}
