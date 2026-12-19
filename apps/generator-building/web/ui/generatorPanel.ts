/**
 * "Generate" card of the side menu (seed, start tile, click mode, status
 * lines) and the view options, canvas and conf-expansion summary of the
 * "Result" card of the main view.
 */
import type { BuildingConfig } from "@iso-engine/generator/building/types.ts";
import type { EditorContext } from "../state.ts";
import type {
  GenerationResult,
  StartTileChoice,
} from "@iso-engine/generator/building/generate/generator.ts";
import {
  cellKey,
  expandRotations,
  faceKey,
} from "@iso-engine/generator/building/generate/faces.ts";
import { byId, esc } from "../../../../libs/web/dom.ts";
import { cellAtEvent } from "./gridCanvas.ts";
import { phaseLabel } from "./replayPanel.ts";

export type ClickMode = "block" | "start";

export class GeneratorPanel {
  readonly canvas = byId<HTMLCanvasElement>("cv");
  private readonly seedInput = byId<HTMLInputElement>("seed");
  private readonly cellSizeInput = byId<HTMLInputElement>("cs");
  private readonly edgesInput = byId<HTMLInputElement>("edges");
  private readonly tilesInput = byId<HTMLInputElement>("tiles");
  private readonly modeSelect = byId<HTMLSelectElement>("mode");
  private readonly startSelect = byId<HTMLSelectElement>("st");
  private readonly rotationSelect = byId<HTMLSelectElement>("sr");
  private readonly statusEl = byId("stat");
  private readonly variantsEl = byId("variants");
  /** Summary line of the closed "Generate" section. */
  private readonly sumEl = byId("genSum");

  get seed(): number {
    return +this.seedInput.value;
  }

  get cellSize(): number {
    return +this.cellSizeInput.value;
  }

  get showEdges(): boolean {
    return this.edgesInput.checked;
  }

  get showTiles(): boolean {
    return this.tilesInput.checked;
  }

  get clickMode(): ClickMode {
    return this.modeSelect.value as ClickMode;
  }

  /** Start tile picked in the UI, or null for the config default. */
  get startTile(): StartTileChoice | null {
    if (this.startSelect.value === "") return null;
    const r = this.rotationSelect.value;
    return {
      index: +this.startSelect.value,
      rotation: r === "any" ? "any" : +r,
    };
  }

  /** Rebuilds the start tile list, keeping the selection when possible. */
  refreshStartOptions(cfg: BuildingConfig): void {
    const current = this.startSelect.value;
    this.startSelect.innerHTML =
      `<option value="">default (config / X X X X)</option>` +
      cfg.listFaceKey
        .map((t, i) => {
          const face = t.face.map((l) => (l === null ? "∅" : l)).join(" ");
          return `<option value="${i}">${i}: ${esc(face)}</option>`;
        })
        .join("");
    this.startSelect.value = current;
  }

  /** Summary of the 4-rotation expansion of the tiles. */
  showVariants(cfg: BuildingConfig): void {
    const confs = expandRotations(cfg.listFaceKey);
    const unique = new Set(confs.map((c) => faceKey(c.face))).size;
    this.variantsEl.textContent =
      `${confs.length} confs (4 rotations x ${cfg.listFaceKey.length} tiles, ` +
      `duplicates kept as extra weight), ${unique} unique faces`;
  }

  /** One line per phase, then the totals. */
  showResult(result: GenerationResult, cfg: BuildingConfig): void {
    if (!result.ok) {
      this.statusEl.textContent = result.error;
      this.summary(`seed ${this.seed} · failed`, true);
      return;
    }
    const lines = result.phases.map((p) => {
      const name = phaseLabel(cfg.phases, p.index);
      const errors = (p.repairs ? `, ${p.repairs} repair(s)` : "") +
        (p.errors ? `, ${p.errors} error(s)` : "");
      if (p.kind === "grow") {
        return `${name}: ${p.placed} placed in ${p.steps}/${p.limit} steps${errors}`;
      }
      const stopped = p.stoppedAtMax ? " (STOPPED AT MAX)" : "";
      return `${name}: ${p.placed} placed, ${p.steps}/${p.limit} steps${stopped}${errors}`;
    });
    const t = result.totals;
    lines.push(
      `open ${t.unresolved} (red) | errors ${t.errors} | cells ${t.cells}`,
    );
    this.statusEl.innerHTML = lines.map((l) => `<div>${esc(l)}</div>`).join("");
    this.summary(
      `seed ${this.seed} · ${t.cells} cells` +
        (t.unresolved ? ` · ${t.unresolved} open` : "") +
        (t.errors ? ` · ${t.errors} errors` : ""),
      !!(t.unresolved || t.errors),
    );
  }

  private summary(text: string, bad: boolean): void {
    this.sumEl.textContent = text;
    this.sumEl.classList.toggle("warn", bad);
  }

  /** Seed + `step` (kept at 0 or more), then generate. */
  private stepSeed(step: number, ctx: EditorContext): void {
    this.seedInput.value = String(Math.max(0, this.seed + step));
    ctx.regenerate();
  }

  bind(ctx: EditorContext): void {
    const { state } = ctx;

    this.canvas.addEventListener("click", (ev) => {
      if (!state.result || !state.origin) return;
      const { x, y } = cellAtEvent(
        this.canvas,
        ev,
        state.origin,
        this.cellSize,
      );
      const key = cellKey(x, y);
      if (this.clickMode === "start") {
        state.start = { x, y };
        state.blocked.delete(key);
      } else {
        if (x === state.start.x && y === state.start.y) return;
        if (state.blocked.has(key)) state.blocked.delete(key);
        else state.blocked.add(key);
      }
      ctx.regenerate();
    });

    this.startSelect.addEventListener("change", ctx.regenerate);
    this.rotationSelect.addEventListener("change", ctx.regenerate);
    byId("gen").addEventListener("click", ctx.regenerate);
    // A typed seed generates on Enter / leaving the field.
    this.seedInput.addEventListener("change", ctx.regenerate);
    byId("seedPrev").addEventListener("click", () => this.stepSeed(-1, ctx));
    byId("seedNext").addEventListener("click", () => this.stepSeed(1, ctx));
    byId("rnd").addEventListener("click", () => {
      this.seedInput.value = String(Math.floor(Math.random() * 99999));
      ctx.regenerate();
    });
    byId("clr").addEventListener("click", () => {
      state.blocked.clear();
      ctx.regenerate();
    });
    this.edgesInput.addEventListener("change", ctx.redraw);
    this.tilesInput.addEventListener("change", ctx.redraw);
    this.cellSizeInput.addEventListener("change", ctx.redraw);
  }
}
