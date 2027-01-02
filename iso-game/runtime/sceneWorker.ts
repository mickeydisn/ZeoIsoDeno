/**
 * The worker of game-iso2: the land, the camera's picture and the draw list. No citizen, no clock, no tool and nothing
 * of the game saved here: the page owns the game (`GameSession`) and sends what must be seen (protocol/sceneMessages.ts).
 * Its URL chooses the saved world, as gameWorker.ts: `?world=<name>`. It starts itself a second time to make the land
 * (landRole.ts), so an app has one worker file only.
 */
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import { ASSET_CONFIG_URL } from "@iso-engine/config/paths.ts";
import type { MsgOf, SceneToPage, SceneToWorker } from "@iso-game/protocol/sceneMessages.ts";
import { log } from "@iso-engine/core/log.ts";
import { readLightMasks, readVolumes } from "@iso-game/render/scene/light/lightFaces.ts";
import type { LandSquare } from "@iso-game/render/scene/ground/land.ts";
import { SceneDrawer } from "@iso-game/render/scene/sceneDrawer.ts";
import { SceneSheets } from "@iso-game/render/scene/sheets/sheets.ts";
import { DrawLoop, screenClock } from "@iso-engine/core/drawLoop.ts";
import { askGameLand, type GameLandAsk } from "./gameLandRole.ts";
import { askLandFrom, isLandRole, landRole } from "./landRole.ts";

type WorkerScope = typeof globalThis & { postMessage(message: unknown): void };
const scope = self as unknown as WorkerScope;

const send = <K extends keyof SceneToPage>(action: K, payload: SceneToPage[K]): void => scope.postMessage({ ...payload, action });
const failed = (reason: unknown): void => send("failed", { message: reason instanceof Error ? reason.message : String(reason) });

class SceneWorker {
  private drawer: SceneDrawer | null = null;
  private sheets: SceneSheets | null = null;
  /** Messages received while the land is being prepared. */
  private early: MsgOf<SceneToWorker>[] = [];
  private stats: ReturnType<typeof setInterval> | undefined;
  private loop = new DrawLoop(
    screenClock,
    () => this.drawer?.next ?? Infinity,
    // the time of the screen's picture: what walks goes the same step from one to the next, however late the call
    (at) => {
      try {
        this.frame(this.drawer!, Math.min(at, performance.now()));
      } catch (e) {
        failed(e);
      }
    },
  );
  /** The land of a game just asked for is not on the screen yet. */
  private landing = false;
  /** The pictures still on their way, as last told. */
  private left = 0;
  private gameLand: GameLandAsk | null = null;
  private second = { start: 0, pictures: 0, last: 0, worst: 0 };
  private tidied = 0;
  /** The longest message heard since the last stats, ms. */
  private heard = 0;

  receive(m: MsgOf<SceneToWorker>): void {
    if (m.action === "start") return void this.start(m).catch(failed);
    if (!this.drawer) return void this.early.push(m);
    const start = performance.now();
    this.play(m, this.drawer);
    this.heard = Math.max(this.heard, performance.now() - start);
    // the walk and the camera are the page's: a picture for each of their steps
    m.action === "view" ? this.loop.lead() : this.loop.wake();
  }

  private async start(m: SceneToWorker["start"]): Promise<void> {
    const origin = self.location.origin, world = new URLSearchParams(self.location.search).get("world") ?? "";
    const receive = (square: LandSquare): void => (this.drawer?.land.receive(square), this.loop.wake());
    if (m.game) (this.gameLand = askGameLand(receive, failed, (name, made) => this.sheets?.outpostDrawn(name, made))).make(m.game), this.landing = true;
    const land = this.gameLand?.square ?? askLandFrom(m.map, receive, failed);
    const reply = await fetch(`${origin}${ASSET_CONFIG_URL}`);
    if (!reply.ok) throw new Error(`${ASSET_CONFIG_URL}: status ${reply.status}`);
    const configs = await reply.json() as TypeAssetGroupConfig[];
    const sheets = this.sheets = new SceneSheets(origin, {
      loaded: () => (this.drawer?.sheetsLoaded(), this.loop.wake()),
      missing: (label) => send("missing", { label }),
      outline: (label, dir, outline) => send("outline", { label, dir, outline }),
    }, m.pictures?.scale);
    if (this.gameLand) sheets.askOutpost = this.gameLand.outpost;
    sheets.learn(m.groups ? configs.filter((g) => m.groups!.includes(g.group)) : configs);
    this.drawer = new SceneDrawer(m.canvas, land, sheets, m.cartoon ?? false, (state) => send("effects", state), m.pictures?.palette);
    this.drawer.onTurned = (turn) => send("turned", { turn });
    this.drawer.onGrown = (id) => send("grown", { id });
    this.drawer.onDrawn = (at) => send("drawn", at);
    // the night does without them until they are there
    readLightMasks(origin).then((masks) => (this.drawer?.lightBy(masks), this.loop.wake()), (e) => log.error("Light masks not loaded", e));
    readVolumes(origin).then((all) => (this.drawer?.growBy(all), this.loop.wake()), (e) => log.error("Plant volumes not loaded", e));
    for (const e of this.early) this.play(e, this.drawer);
    this.early = [];
    send("ready", { world: world || "default" });
    this.loop.wake();
  }

  private play(m: MsgOf<SceneToWorker>, drawer: SceneDrawer): void {
    switch (m.action) {
      case "size":
        return drawer.size(m.w, m.h, m.ratio, m.finer);
      case "view":
        return drawer.look(m);
      case "scene":
        return drawer.change(m, performance.now());
      case "land":
        return drawer.changeLand(m);
      case "newLand":
        this.gameLand?.make(m.game);
        this.landing = true;
        return drawer.newLand();
      case "preload":
        if ("labels" in m) return this.sheets?.preload(m.labels);
        return void this.sheets?.bringAll(m.names, (done, total) => send("preloaded", { n: m.n, done, total }));
      case "release":
        return drawer.release();
      case "stats":
        clearInterval(this.stats);
        this.second = { start: performance.now(), pictures: 0, last: 0, worst: 0 };
        // by the clock: a scene that rests says 0
        this.stats = m.on ? setInterval(() => this.tell(drawer), 1000) : undefined;
        return;
      case "effects":
        return drawer.useEffects(m);
      case "pace":
        drawer.setPace(m.fps, m.rest);
        return this.loop.pace(m.fps);
      case "run":
        return this.loop.run(m.on);
    }
  }

  private frame(drawer: SceneDrawer, now: number): void {
    const s = this.second;
    if (drawer.frame(now)) {
      s.pictures++;
      if (s.last) s.worst = Math.max(s.worst, now - s.last);
      s.last = now;
      // the first picture asks for its squares; the one that lacks none is the land
      const left = this.sheets?.left ?? 0;
      if (left !== this.left) send("sheets", { left: this.left = left });
      if (this.landing && drawer.land.whole) this.landing = false, send("landed", {});
    }
    if (now - this.tidied > 1000) this.tidied = now, drawer.tidy();
  }

  private tell(drawer: SceneDrawer): void {
    const now = performance.now(), s = this.second;
    send("stats", { fps: Math.round(s.pictures * 1000 / (now - s.start)), worst: Math.round(s.worst), ...drawer.stats(), heard: Math.round(this.heard) });
    this.heard = 0;
    this.second = { start: now, pictures: 0, last: s.last, worst: 0 };
  }
}

if (isLandRole()) landRole();
else {
  const worker = new SceneWorker();
  self.onmessage = (e: MessageEvent<MsgOf<SceneToWorker>>) => worker.receive(e.data);
  self.addEventListener("unhandledrejection", (e) => failed((e as PromiseRejectionEvent).reason));
}
