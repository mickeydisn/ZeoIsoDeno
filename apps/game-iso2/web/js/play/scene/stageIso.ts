/// <reference lib="dom" />
/** The iso world as the menus see it (libs/web/gameUi/menus/stage.ts): walking in, the pause, the settings, the bar of the start. */
import { DrawLoop, type LoopClock, screenClock } from "../../../../../../libs/engine/core/drawLoop.ts";
import { ZOOM_MIN } from "../../../../../../libs/engine/iso/camera.ts";
import type { GameStage, StageMode } from "../../../../../../libs/web/gameUi/menus/stage.ts";
import type { Settings } from "../../../../../../libs/web/gameUi/games/settings.ts";
import type { SceneClient } from "../../../../../../iso-game/protocol/sceneClient.ts";
import type { LandIso } from "../land/landIso.ts";
import { MOVE_MS, paceOf, TOUCH_MS } from "../speed/pacer.ts";
import type { SceneIso } from "./sceneIso.ts";

/** Chunks made round the player before he walks in, and kept ready while he walks (page side). */
const REACH = 2, TOTAL = (2 * REACH + 1) ** 2;
/** How often the land lets go of chunks no longer read (ms), and how many it keeps. */
const TRIM_MS = 10000, CHUNKS = 200;
/** The zoom of a game that starts, and px of a tile at zoom 1. */
const START_ZOOM = 1.5, TILE_PX = 64;
/** The title: the land goes by slowly (tiles per second). */
const DRIFT = 0.6;

export class StageIso implements GameStage {
  /** Nothing to choose of the 3D quality. */
  readonly flat = true;
  readonly busy = false;
  spin = false;
  private stopped = false;
  private made = 0;
  private drawn = false;
  private limit = 0;
  private last = 0;
  private trimmed = 0;
  private loop: DrawLoop;
  private started = false;
  /** When the player last touched the game, and when the camera or the hand last moved (ms). */
  private touchedAt = -Infinity;
  private movedAt = -Infinity;
  private seen: unknown = null;
  /** Something is in the player's hand; a film plays over the world. Set by the page. */
  holds: () => boolean = () => false;
  films: () => boolean = () => false;
  /** After each step, a pause too. */
  onStep: () => void = () => {};
  /** Milliseconds of the steps and their number, for the meter (perfMeter.ts). */
  readonly spent = { ms: 0, steps: 0, worst: 0 };
  private zoomed = START_ZOOM;

  /** `mode`: told of each change. */
  constructor(private scene: SceneIso, private client: SceneClient, private land: () => LandIso, private changed: (mode: StageMode, from: StageMode) => void, readonly own?: GameStage["own"], private clock: LoopClock = screenClock) {
    this.loop = new DrawLoop(clock, () => 0, this.frame);
    client.camera.zoomTo(START_ZOOM);
  }

  get mode(): StageMode {
    return this.scene.mode;
  }
  get paused(): boolean {
    return this.stopped;
  }
  set paused(on: boolean) {
    this.stopped = on;
    this.pace();
  }
  private set(mode: StageMode): void {
    if (mode === this.scene.mode) return;
    const from = this.scene.mode;
    this.scene.mode = mode;
    this.changed(mode, from);
    this.pace();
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
    this.pace();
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

  /** Starts the steps of the page. Called again (another game is opened), it starts nothing more. */
  start(): void {
    if (this.started) return;
    this.started = true;
    this.pace();
  }
  /** A hidden page: no step, and the worker draws nothing. */
  show(on: boolean): void {
    this.loop.run(on && this.started);
    this.client.send("run", { on });
    if (on) this.pace();
  }
  /** The mouse, a key, the wheel: the game answers at once. `moves`: what is in hand goes with it. */
  touch(moves = false): void {
    this.touchedAt = this.clock.now();
    if (moves && this.holds()) this.movedAt = this.touchedAt;
    this.pace();
  }

  private pace(): void {
    if (!this.started) return;
    const now = this.clock.now(), film = this.films();
    const p = paceOf({
      paused: this.stopped,
      title: this.mode === "free",
      focused: globalThis.document?.hasFocus() ?? true,
      swift: film || this.mode !== "free" && now - this.movedAt < MOVE_MS,
      lively: now - this.touchedAt < TOUCH_MS || this.scene.lively,
    }, this.limit);
    this.client.pace(p.scene, p.rest);
    this.loop.pace(p.page);
  }

  /** One step of the page. */
  private frame = (now: number): void => {
    const dt = Math.min(0.1, (now - this.last) / 1000), from = performance.now();
    this.last = now;
    const { camera } = this.client, eye = this.mode === "free" ? camera.view : this.scene.walk.pos;
    // one chunk of land a picture: the walk never waits for one
    if (this.land().prepare(eye, REACH)) this.made++;
    else this.made = TOTAL;
    if (this.spin && this.mode === "free") camera.lookAt(camera.view.x + DRIFT * dt, camera.view.y - DRIFT * dt, this.land().levelAt(Math.floor(camera.view.x), Math.floor(camera.view.y)));
    this.scene.step(dt, this.stopped, now);
    this.onStep();
    if (now - this.trimmed >= TRIM_MS) this.trimmed = now, this.land().land.trim(CHUNKS);
    if (camera.view !== this.seen) this.seen = camera.view, this.movedAt = now;
    const ms = performance.now() - from, { spent } = this;
    spent.ms += ms, spent.steps++, spent.worst = Math.max(spent.worst, ms);
    this.pace();
  };
}
