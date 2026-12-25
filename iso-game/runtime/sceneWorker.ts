/**
 * The worker of game-iso2: the land, the camera's picture and the draw list. No citizen, no clock, no tool and nothing
 * of the game saved here: the page owns the game (`GameSession`) and sends what must be seen (protocol/sceneMessages.ts).
 * Its URL chooses the saved world, as gameWorker.ts: `?world=<name>`. It starts itself a second time to make the land
 * (landRole.ts), so an app has one worker file only.
 */
import type { TypeAssetGroupConfig } from "@iso-engine/asset/sheetConfig.ts";
import { ASSET_CONFIG_URL } from "@iso-engine/config/paths.ts";
import type { MsgOf, SceneToPage, SceneToWorker } from "@iso-game/protocol/sceneMessages.ts";
import { SceneDrawer } from "@iso-game/render/scene/sceneDrawer.ts";
import { SceneSheets } from "@iso-game/render/scene/sheets.ts";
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
  private on = true;
  private wantStats = false;
  private asked = false;
  /** The land of a game just asked for is not on the screen yet. */
  private landing = false;
  /** The pictures still on their way, as last told. */
  private left = 0;
  private gameLand: GameLandAsk | null = null;
  private second = { start: 0, pictures: 0, last: 0, worst: 0 };

  receive(m: MsgOf<SceneToWorker>): void {
    if (m.action === "start") return void this.start(m).catch(failed);
    if (!this.drawer) return void this.early.push(m);
    this.play(m, this.drawer);
  }

  private async start(m: SceneToWorker["start"]): Promise<void> {
    const origin = self.location.origin, world = new URLSearchParams(self.location.search).get("world") ?? "";
    if (m.game) (this.gameLand = askGameLand((square) => this.drawer?.land.receive(square), failed)).make(m.game), this.landing = true;
    const land = this.gameLand?.square ?? askLandFrom(m.map, (square) => this.drawer?.land.receive(square), failed);
    const reply = await fetch(`${origin}${ASSET_CONFIG_URL}`);
    if (!reply.ok) throw new Error(`${ASSET_CONFIG_URL}: status ${reply.status}`);
    const configs = await reply.json() as TypeAssetGroupConfig[];
    const sheets = this.sheets = new SceneSheets(origin, {
      loaded: () => this.drawer?.sheetsLoaded(),
      missing: (label) => send("missing", { label }),
      outline: (label, dir, outline) => send("outline", { label, dir, outline }),
    });
    sheets.learn(m.groups ? configs.filter((g) => m.groups!.includes(g.group)) : configs);
    this.drawer = new SceneDrawer(m.canvas, land, sheets, m.cartoon ?? false, (state) => send("effects", state));
    this.drawer.onTurned = (turn) => send("turned", { turn });
    for (const e of this.early) this.play(e, this.drawer);
    this.early = [];
    send("ready", { world: world || "default" });
    this.ask();
  }

  private play(m: MsgOf<SceneToWorker>, drawer: SceneDrawer): void {
    switch (m.action) {
      case "size":
        return drawer.size(m.w, m.h, m.ratio);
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
        return this.sheets?.preload(m.labels);
      case "stats":
        this.wantStats = m.on;
        this.second = { start: performance.now(), pictures: 0, last: 0, worst: 0 };
        return;
      case "effects":
        return drawer.useEffects(m);
      case "run":
        this.on = m.on;
        this.ask();
    }
  }

  private ask(): void {
    if (this.asked || !this.on) return;
    this.asked = true;
    requestAnimationFrame(() => {
      this.asked = false;
      if (!this.on || !this.drawer) return;
      try {
        this.frame(this.drawer);
      } catch (e) {
        failed(e);
      }
      this.ask();
    });
  }

  private frame(drawer: SceneDrawer): void {
    const now = performance.now(), s = this.second;
    if (drawer.frame(now)) {
      s.pictures++;
      if (s.last) s.worst = Math.max(s.worst, now - s.last);
      s.last = now;
      // the first picture asks for its squares; the one that lacks none is the land
      const left = this.sheets?.left ?? 0;
      if (left !== this.left) send("sheets", { left: this.left = left });
      if (this.landing && drawer.land.whole) this.landing = false, send("landed", {});
    }
    if (now - s.start < 1000) return;
    if (this.wantStats) send("stats", { fps: Math.round(s.pictures * 1000 / (now - s.start)), worst: Math.round(s.worst), ...drawer.stats() });
    this.sheets?.tidy(now);
    this.second = { start: now, pictures: 0, last: s.last, worst: 0 };
  }
}

if (isLandRole()) landRole();
else {
  const worker = new SceneWorker();
  self.onmessage = (e: MessageEvent<MsgOf<SceneToWorker>>) => worker.receive(e.data);
  self.addEventListener("unhandledrejection", (e) => failed((e as PromiseRejectionEvent).reason));
}
