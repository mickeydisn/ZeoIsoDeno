/// <reference lib="dom" />
/**
 * The game in the 3D page: the play controller shared with the 2D (libs/web/gameUi/play/), with the 3D world, the
 * screen of the page, and what is kept in this page: the width of the streets, the bodies of the player.
 */
import type { Scene3D } from "@iso-game/3d/scene.ts";
import { gameStore, type KeyedStore } from "../../../libs/web/gameUi/packedStore.ts";
import { beastsOf } from "../../../libs/web/gameUi/play/beasts.ts";
import { PlayController } from "../../../libs/web/gameUi/play/controller.ts";
import type { Tool } from "../../../libs/web/gameUi/play/hand.ts";
import { listenPlay } from "../../../libs/web/gameUi/play/input.ts";
import { readRules, readSounds } from "../../../libs/web/gameUi/play/loadPlay.ts";
import { RouteTool } from "../../../libs/web/gameUi/play/routeTool.ts";
import { PageScreen } from "../../../libs/web/gameUi/play/pageScreen.ts";
import { heroPortrait } from "./heroBody.ts";
import { PlayScene3d } from "./playScene.ts";
import { STREET_UNLOCK, widen, WidthPicker } from "./streetWidth.ts";
import { facing, rowPlaces, snap } from "@iso-engine/game/townLaying.ts";

const BODIES = [{ id: "Astronaute", name: "Astronaute" }, { id: "Astronaute F", name: "Astronaute (femme)" }, { id: "Worker", name: "Ouvrier" }, { id: "Wizard", name: "Magicien" }];

export class GameView extends PlayController {
  /** `host`: the element with the canvas of the world. */
  constructor(scene: Scene3D, host: HTMLElement, worldId: () => string, store: KeyedStore = gameStore()) {
    const canvas = host.querySelector("canvas")!, world = new PlayScene3d(scene, canvas);
    super({
      scene: world,
      screen: new PageScreen(host, store),
      store,
      worldId,
      rules: () => readRules(),
      route: new RouteTool(world, { unlock: STREET_UNLOCK, widen, picker: new WidthPicker() }),
      laying: { facing, snap, rowPlaces },
      sounds: () => readSounds("/game-3d", () => new Worker(new URL("./soundWorker.ts", import.meta.url), { type: "module" })),
      bodies: BODIES,
      portrait: heroPortrait,
    });
    this.view3d = world;
    listenPlay(canvas, this);
  }

  readonly view3d: PlayScene3d;

  /** What the drawing of the animals reads of the game (flocks.ts). */
  beasts() {
    return this.session && this.rules ? beastsOf(this.session.state, this.rules) : null;
  }

  // ---------- the names the browser trials use (apps/game-3d/essai) ----------

  get hud() {
    return (this.screen as PageScreen).hud;
  }
  get works() {
    return this.view3d.works;
  }
  get world() {
    return this.view3d.scene.world;
  }
  get aiming() {
    return this.view3d.aiming;
  }
  get network() {
    return this.view3d.network;
  }
  get townView() {
    return this.view3d.townView;
  }
  get outingScene() {
    return this.view3d.outingScene;
  }
  get canvas() {
    return this.view3d.canvas;
  }
  get tool() {
    return this.hand.tool;
  }
  get turn() {
    return this.hand.turn;
  }
  set turn(r: number) {
    this.hand.turn = r;
  }
  get ghostWhy() {
    return this.hand.why;
  }
  get hotbar() {
    return this.hand.hotbar;
  }
  get armed() {
    return this.controls.armed;
  }
  setTool = (t: Tool | null) => this.hand.set(t);
  pickBuild = (id: string, model?: string | null) => this.hand.pickBuild(id, model);
  site = () => this.gather.site();
  syncWorks = (dt: number, now = false) => this.syncBuilt(dt, now);
  syncTaken = () => this.syncAll();
}
