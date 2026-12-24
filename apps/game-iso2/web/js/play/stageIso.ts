/// <reference lib="dom" />
/** The iso world as the menus see it (libs/web/gameUi/stage.ts): walking in, the pause, the settings, the bar of the start. */
import { nextFrame, IDLE_FPS } from "../../../../../libs/engine/core/pace.ts";
import { ZOOM_MIN } from "../../../../../libs/engine/iso/camera.ts";
import type { GameStage, StageMode } from "../../../../../libs/web/gameUi/stage.ts";
import type { Settings } from "../../../../../libs/web/gameUi/settings.ts";
import type { SceneClient } from "../../../../../iso-game/protocol/sceneClient.ts";
import type { LandIso } from "./landIso.ts";
import type { SceneIso } from "./sceneIso.ts";

/** Chunks made round the player before he walks in, and kept ready while he walks (page side). */
const REACH = 2, TOTAL = (2 * REACH + 1) ** 2;
/** The zoom of a game that starts, and px of a tile at zoom 1. */
const START_ZOOM = 1.5, TILE_PX = 64;
/** The title: the land goes by slowly (tiles per second). */
const DRIFT = 0.6;

export class StageIso implements GameStage {
  /** Nothing to choose of the 3D quality. */
  readonly flat = true;
  readonly busy = false;
  spin = false;
  paused = false;
  private made = 0;
  private drawn = false;
  private limit = 0;
  private due = 0;
  private last = 0;
  private zoomed = START_ZOOM;

  /** `mode`: told of each change. */
  constructor(private scene: SceneIso, private client: SceneClient, private land: () => LandIso, private changed: (mode: StageMode, from: StageMode) => void, readonly own?: GameStage["own"]) {
    client.camera.zoomTo(START_ZOOM);
  }

  get mode(): StageMode {
    return this.scene.mode;
  }
  private set(mode: StageMode): void {
    if (mode === this.scene.mode) return;
    const from = this.scene.mode;
    this.scene.mode = mode;
    this.changed(mode, from);
  }

  gpuName = (): string => "";
  loading = () => ({ ready: this.made, total: TOTAL, done: this.drawn && this.made >= TOTAL });
  /** The worker shows the whole land. */
  landed(): void {
    this.drawn = true;
  }
  /** Another land: its chunks are to be made. */
  newLand(): void {
    this.drawn = false;
    this.made = 0;
  }

  play(): void {
    this.set("player");
  }
  leave(): void {
    this.release();
    this.set("free");
  }
  release(): void {
    this.scene.walk.release();
  }
  zoom(px: number): void {
    this.client.camera.zoomTo(px / TILE_PX);
  }
  apply(s: Settings): void {
    document.documentElement.style.setProperty("--zt", String(s.textScale));
    this.limit = s.fps;
  }

  /** The view from high up and back. */
  sky(): void {
    const { camera } = this.client;
    if (this.mode === "satellite") {
      camera.zoomTo(this.zoomed);
      camera.back();
      this.set("player");
    } else if (this.mode === "player") {
      this.zoomed = camera.view.zoom;
      camera.zoomTo(ZOOM_MIN);
      this.release();
      this.set("satellite");
    }
  }

  /** Called at each picture of the screen. */
  frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    const idle = this.paused || this.mode === "free" || !document.hasFocus() && this.mode !== "player";
    const due = nextFrame(now, this.due, idle ? Math.min(IDLE_FPS * 2, this.limit || Infinity) : this.limit);
    if (due === null) return;
    this.due = due;
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const { camera } = this.client, eye = this.mode === "free" ? camera.view : this.scene.walk.pos;
    // one chunk of land a picture: the walk never waits for one
    if (this.land().prepare(eye, REACH)) this.made++;
    else this.made = TOTAL;
    if (this.spin && this.mode === "free") camera.lookAt(camera.view.x + DRIFT * dt, camera.view.y - DRIFT * dt, this.land().levelAt(Math.floor(camera.view.x), Math.floor(camera.view.y)));
    this.scene.step(dt, this.paused);
  };
}
