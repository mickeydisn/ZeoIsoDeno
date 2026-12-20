/// <reference lib="dom" />
/**
 * Client of the game engine worker (engineWorker.ts): one worker per open
 * world, started with its own saves (no automatic push to the server).
 *
 *   const engine = new EngineClient({ onRegion, onCell, onEntities, onSync, onState });
 *   engine.start("default");        // switching world: call start again
 *   engine.viewRegion(0, 0, 99, 99);
 *   engine.select(5, 7);            // answer: onCell
 *   engine.stop();
 *
 * The page talks to the worker only through the messages of
 * @iso-game/protocol (toWorker.ts, toScreen.ts).
 */
import { msgToWorker } from "@iso-game/protocol/toWorker.ts";
import type { ToScreen, ToScreenMsg } from "@iso-game/protocol/toScreen.ts";

/** starting: worker booting; ready: viewInit answered; stopped: no worker; error: it failed. */
export type EngineState = "stopped" | "starting" | "ready" | "error";

export interface EngineHandlers {
  onState?(state: EngineState, detail?: string): void;
  onReady?(e: ToScreen["worldReady"]): void;
  onRegion?(e: ToScreen["regionTiles"]): void;
  onCell?(e: ToScreen["cellDetail"]): void;
  onEntities?(e: ToScreen["entities"]): void;
  onSync?(e: ToScreen["syncStatus"]): void;
  /** A click of the game's tool was run (success false: `reason` says why). */
  onTool?(e: ToScreen["toolExecuted"]): void;
}

/** What the worker answers to a message sent with a `pingId` (messageHandler.ts). */
interface WorkerResponse {
  type: "response";
  pingId: string;
  result: unknown;
}

/** The building configs the game can place (answer of `getBuildingConfigList`). */
export interface BuildingInfo {
  id: string;
  name: string;
  description: string;
  defaultGrowLoop: number;
  defaultEndLoop: number;
  sizes: { name: string; grow: number }[];
}

/** The fields `editTile` may change (what is not given stays as it is). */
export interface TileEdit {
  color?: number[];
  items?: Record<string, unknown>[];
  z?: number;
  block?: boolean;
  frise?: boolean;
}

export class EngineClient {
  state: EngineState = "stopped";
  world = "";
  private worker: Worker | null = null;
  /** Requests waiting for their answer, by pingId. */
  private pending = new Map<string, (result: unknown) => void>();

  constructor(private readonly on: EngineHandlers = {}) {}

  get ready(): boolean {
    return this.state === "ready";
  }

  private setState(state: EngineState, detail?: string): void {
    this.state = state;
    this.on.onState?.(state, detail);
  }

  /** (Re)starts the engine on a world: the old worker is ended first. */
  start(world: string): void {
    this.stop();
    this.world = world;
    this.pending.clear();
    this.setState("starting");
    const url = new URL("./engineWorker.ts", import.meta.url);
    url.search = `?world=${encodeURIComponent(world)}&autoSync=0`;
    const worker = new Worker(url.href, { type: "module" });
    this.worker = worker;
    worker.onmessage = (ev: MessageEvent) => {
      // A message of an ended worker is ignored.
      if (this.worker === worker) this.receive(ev.data as ToScreenMsg);
    };
    worker.onerror = (ev) => {
      if (this.worker === worker) this.setState("error", ev.message || "worker error");
    };
    worker.postMessage(msgToWorker.viewInit({ world, autoSync: false }));
  }

  /** Ends the worker (after telling it to stop its loop). */
  stop(): void {
    const w = this.worker;
    this.worker = null;
    if (w) {
      try {
        w.postMessage(msgToWorker.viewStop({}));
      } catch { /* the worker is already gone */ }
      w.terminate();
    }
    if (this.state !== "stopped") this.setState("stopped");
  }

  private receive(m: ToScreenMsg): void {
    // The answer to a `request`: { type: "response", pingId, result }.
    const r = m as unknown as Partial<WorkerResponse>;
    if (r.type === "response" && r.pingId) {
      const done = this.pending.get(r.pingId);
      this.pending.delete(r.pingId);
      return done?.(r.result);
    }
    switch (m.action) {
      case "worldReady":
        this.setState("ready");
        return this.on.onReady?.(m);
      case "regionTiles":
        return this.on.onRegion?.(m);
      case "cellDetail":
        return this.on.onCell?.(m);
      case "entities":
        return this.on.onEntities?.(m);
      case "syncStatus":
        return this.on.onSync?.(m);
      case "toolExecuted":
        return this.on.onTool?.(m);
      default:
        return; // the game's other events (FPS, tileInfo…) are not used here
    }
  }

  // ---------- messages to the worker (no-op while it is not ready) ----------

  /** Asks the tiles of an area (tile corners, both included; 256 × 256 at most). */
  viewRegion(x0: number, y0: number, x1: number, y1: number): void {
    this.post(msgToWorker.viewRegion({ x0, y0, x1, y1 }));
  }

  /** Selects a cell: answered by `onCell`. */
  select(x: number, y: number): void {
    this.post(msgToWorker.viewSelect({ x, y }));
  }

  /** Changes a cell; the worker sends the region, the cell and the sync status again. */
  editTile(x: number, y: number, edit: TileEdit): void {
    this.post(msgToWorker.editTile({ x, y, ...edit }));
  }

  /** Puts `size × size` tiles back to the generated original. */
  resetTiles(x: number, y: number, size = 1): void {
    this.post(msgToWorker.resetTiles({ x, y, size }));
  }

  placeCity(x: number, y: number, seed?: number): void {
    this.post(msgToWorker.placeCity({ x, y, seed }));
  }

  /** Pushes the local changes to the server: answered by `onSync` with pushed / failed. */
  syncNow(): void {
    this.post(msgToWorker.syncNow({}));
  }

  /**
   * Any other game message (setActiveTool, place_building… see
   * iso-game/handlers/game/handler/handlers-tools.ts), e.g.
   * `engine.send(msgToWorker.setActiveTool({ toolId: "smooth" }))`.
   */
  send(msg: { action: string; [key: string]: unknown }): void {
    this.post(msg);
  }

  /** Sends several messages in order (a tool's setup). */
  sendAll(msgs: readonly { action: string; [key: string]: unknown }[]): void {
    for (const m of msgs) this.post(m);
  }

  /** The building configs the game can place (the game's building menu list); [] when the worker does not answer. */
  async buildingList(): Promise<BuildingInfo[]> {
    const r = await this.request({ action: "getBuildingConfigList" }) as { configs?: BuildingInfo[] } | null;
    return r?.configs ?? [];
  }

  /** Sends a message that has an answer (`pingId`); null after `timeoutMs` or when the worker is not running. */
  request(msg: { action: string }, timeoutMs = 5000): Promise<unknown> {
    const worker = this.worker;
    if (!worker) return Promise.resolve(null);
    return new Promise((resolve) => {
      const pingId = crypto.randomUUID();
      const timer = setTimeout(() => {
        this.pending.delete(pingId);
        resolve(null);
      }, timeoutMs);
      this.pending.set(pingId, (result) => {
        clearTimeout(timer);
        resolve(result);
      });
      worker.postMessage({ ...msg, pingId });
    });
  }

  private post(msg: { action: string }): void {
    if (this.worker && this.state !== "stopped") this.worker.postMessage(msg);
  }
}
