/// <reference lib="dom" />
/** WorldApp, third layer: the game engine of the open world (a worker) and the sync to the server. */
import { setStatusLine } from "../../../libs/web/dom.ts";
import type { EngineState } from "./engine.ts";
import { regionCovers, visibleTiles, withMargin } from "@iso-engine/world/topdown.ts";
import type { ToScreen } from "@iso-game/protocol/toScreen.ts";
import { pushedText } from "./ui/syncBar.ts";
import { WorldSaved } from "./worldSaved.ts";

export abstract class WorldEngine extends WorldSaved {
  /** Starts the engine for a world (the one of the old world is ended). */
  protected startEngine(name: string): void {
    clearTimeout(this.regionTimer);
    clearTimeout(this.retryTimer);
    this.topDown.clear();
    this.cell = null;
    this.cellPanel.render(null, "starting");
    this.setPending(0);
    this.setSyncing(false);
    this.engine.start(name);
  }

  protected onEngineState(state: EngineState, detail?: string): void {
    this.engineStatus.classList.toggle("error", state === "error");
    this.showEngineStatus(detail);
    // No engine, nothing waiting in it (the saves stay in the browser).
    if (state !== "ready") {
      this.setPending(0);
      this.setSyncing(false);
    }
  }

  // ---------- sync ----------

  protected setPending(n: number): void {
    this.pending = Math.max(0, n | 0);
    this.syncBar.set(this.pending, this.syncing);
  }

  protected setSyncing(on: boolean): void {
    this.syncing = on;
    clearTimeout(this.syncTimer);
    if (on) {
      // The engine never answered: do not keep the button locked.
      this.syncTimer = window.setTimeout(() => {
        this.setSyncing(false);
        setStatusLine(this.status, "The engine did not answer the sync", "error");
      }, 60_000);
    }
    this.syncBar.set(this.pending, this.syncing);
  }

  /** The "Sync to server" button: push the waiting chunks (the answer is `onSync`). */
  protected syncToServer(): void {
    if (!this.engine.ready || this.pending <= 0 || this.syncing) return;
    this.setSyncing(true);
    setStatusLine(this.status, "Pushing to the server…");
    this.engine.syncNow();
  }

  protected onSync(e: ToScreen["syncStatus"]): void {
    if (e.pushed !== undefined || e.failed !== undefined) {
      const failed = e.failed ?? 0;
      this.syncing = false;
      clearTimeout(this.syncTimer);
      setStatusLine(this.status, pushedText(e.pushed ?? 0, failed), failed > 0 ? "error" : undefined);
    }
    this.setPending(e.pending);
  }

  // ---------- tools ----------

  protected showEngineStatus(detail?: string): void {
    const st = this.engine.state;
    const text = st === "ready"
      ? (this.topDown.active
        ? `Engine: ready · ${this.topDown.entityCount} entities`
        : "Engine: ready · zoom in to see it")
      : st === "error"
      ? `Engine failed: ${detail ?? "unknown error"}`
      : `Engine: ${st}`;
    this.engineStatus.textContent = text;
    if (st !== "ready") this.cellPanel.render(this.cell, st);
  }

  /** The view moved: ask the engine for the visible tiles once it stops (debounced). */
  protected requestRegionSoon(): void {
    clearTimeout(this.regionTimer);
    this.regionTimer = window.setTimeout(() => this.requestRegion(false), 150);
  }

  /**
   * Asks the tiles on screen (plus a margin) when at most 256 × 256 are
   * visible; zoomed out further, the engine's tiles are hidden and only the
   * generated blocks and saved overlays show. `force` asks even if the last
   * region already covers the view.
   */
  protected requestRegion(force: boolean): void {
    const t = this.map.transform;
    const vis = visibleTiles(t.wx(0), t.wy(0), t.wx(t.w), t.wy(t.h));
    const was = this.topDown.active;
    this.topDown.active = !!vis && this.engine.ready;
    if (this.topDown.active !== was) {
      this.map.requestDraw();
      this.showEngineStatus();
    }
    if (!vis || !this.engine.ready) return;
    const have = this.topDown.region;
    if (!force && have && this.topDown.loaded && regionCovers(have, vis)) return;
    const r = withMargin(vis, 24);
    this.engine.viewRegion(r.x0, r.y0, r.x1, r.y1);
  }
}
