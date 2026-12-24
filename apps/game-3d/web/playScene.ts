/**
 * The 3D world as the play controller sees it (libs/web/gameUi/play/scene.ts): each question of the controller is
 * passed to the file that answers it. No rule and no choice of the player here: only the 3D.
 * A point (x, y) of the ground is (x, z) in 3D; the place of a rule is a quarter of a tile before it (`shift`).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { footprintSize } from "@iso-game/3d/placeable.ts";
import { CLIMB, COUNTDOWN } from "@iso-game/3d/launch.ts";
import type { Scene3D } from "@iso-game/3d/scene.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { daylight } from "../../../libs/3d/look/daylight.ts";
import type { GameScene, SceneCamera, SceneDrawing, SceneLand, SceneModels, SceneMood, ScenePlayer } from "../../../libs/web/gameUi/play/scene.ts";
import { Aiming } from "./aiming.ts";
import { setPhotoAge } from "./buildPhoto.ts";
import { Feast } from "./feast.ts";
import { Network } from "./network.ts";
import { OutingScene } from "./outingScene.ts";
import { PlantFx } from "./plantFx.ts";
import { QuarterSign } from "./quarterSign.ts";
import { Sailor } from "./sailor.ts";
import { streetTiles } from "./streetSheet.ts";
import { TownView } from "./townView.ts";
import { VillageView } from "./villageView.ts";
import { modelOf, Works } from "./works.ts";
import { worldLink } from "./worldLink.ts";

/** The openings in the leaves (`ChunkWorld.setSee`): in front of the player, and of the building in hand or the wreck. */
const SEE = { player: 1.7, hand: 2.6, wreck: 2.2 };
/** The player's feet touch the ground when they are less than this above it (tiles). */
const ON_GROUND = 0.15;

export class PlayScene3d implements GameScene {
  readonly works: Works;
  readonly aiming: Aiming;
  readonly network: Network;
  readonly fx: PlantFx;
  readonly player: ScenePlayer;
  /** Made when they are first needed. */
  townView: TownView | null = null;
  outingScene: OutingScene | null = null;
  private villageView: VillageView | null = null;
  private quarterSign: QuarterSign | null = null;
  private feast: Feast | null = null;
  private sailor: Sailor;
  /** The game now (`watch`). */
  private state: () => GameState | null = () => null;

  constructor(readonly scene: Scene3D, readonly canvas: HTMLCanvasElement) {
    this.fx = new PlantFx(scene.world);
    this.works = new Works(scene);
    this.sailor = new Sailor(scene);
    this.aiming = new Aiming(scene, canvas);
    this.network = new Network(scene, this.works.group);
    this.player = this.body();
    scene.player.group.add(this.works.group);
  }

  get mode() {
    return this.scene.mode;
  }

  get shift(): number {
    return this.scene.world.tileShift / 2;
  }

  set onFrame(frame: (dt: number) => void) {
    this.scene.onFrame = frame;
  }
  get onFrame(): (dt: number) => void {
    return this.scene.onFrame;
  }

  watch(state: () => GameState | null): void {
    this.state = state;
    this.scene.player.solids = (x, z) => {
      const s = state();
      return s ? this.works.solidsNear(s, x, z) : { discs: this.scene.world.trunksNear(x, z, 1.5), boxes: [] };
    };
  }

  /** The height of the ground at a point; 0 where it is not loaded. */
  private height = (x: number, z: number): number => this.scene.world.groundAt(x, z)?.y ?? 0;

  readonly land: SceneLand = {
    plantAt: (x, y, withTaken) => this.scene.world.plantAt(x, y, withTaken),
    placeOf: (plant) => {
      const p = this.aiming.placeOf(plant);
      return { x: p.x, y: p.z };
    },
    oreAt: (x, y) => this.scene.world.oreAt(x, y),
    dryAt: (x, y) => this.scene.world.groundAt(x, y)?.dry ?? null,
    wetTile: (x, y) => this.scene.world.wetTile(x, y),
    dryTiles: (cells) => this.works.groundOf(cells)?.dry ?? null,
    blocked: (cells) => this.works.blocked(cells),
    colorAt: (x, y) => this.scene.world.colorAt(x, y),
  };

  readonly draw: SceneDrawing = {
    frame: (dt) => {
      this.fx.update(dt);
      this.scene.player.top.viewHeight = this.canvas.clientHeight || 720;
    },
    sync: (s, rules) => this.works.sync(s, rules),
    update: (dt, s, rules, me) => this.update(dt, s, rules, me),
    events: (events, s, rules) => this.network.events(events, s, rules),
    clear: () => this.works.clear(),
    forgetPlants: () => this.scene.world.taken.clear(),

    shake: (x, y) => this.fx.shake(x, y),
    hide: (x, y, now) => this.fx.hide(x, y, now),
    grow: (x, y) => this.fx.grow(x, y),
    covered: () => [...this.townView?.covered ?? [], ...this.villageView?.covered ?? []],
    streets: (s) => streetTiles(s),

    aim: (aim, tool) => {
      this.aiming.now.plant = aim.plant;
      this.aiming.show(tool);
    },
    ghost: (model, cells, r, ok) => this.works.ghost(model, cells, r, ok),
    quarter: (q, at) => {
      if (!this.quarterSign && !q) return;
      this.quarterSign ??= this.stand(new QuarterSign(this.height));
      this.quarterSign.show(q, at);
    },
    zone: (zone) => this.works.zone(zone),
    squares: (cells, color) => this.works.squares(cells, color),
    route: (route) => this.works.showRoute(route),

    outing: (o, me, dt) => {
      this.outingScene ??= this.stand(new OutingScene(this.scene.realMaterial, this.height, this.shift));
      const done = this.outingScene.update(o, me, dt, performance.now() / 1000);
      return { done, held: this.outingScene.held };
    },
    feast: (at, villagers) => {
      this.feast ??= this.stand(new Feast(this.height, () => this.scene.player.drawnSize));
      this.feast.start(at.x, at.y, villagers);
    },
    trainHeads: () => new Map([...this.network.trains.heads].map(([id, at]) => [id, { x: at.x, y: at.z }])),
    launch: { countdown: COUNTDOWN, climb: CLIMB },
  };

  readonly mood: SceneMood = {
    clock: (hour, season) => this.scene.setClock(hour, season),
    night: (hour, season) => daylight(hour, season).night,
    storm: (on) => void (this.network.storm = on),
    fog: (key, seen) => worldLink(this.scene).fog(key, seen),
  };

  /** The player's body: `pace`, `pos` and the view are read and set each frame, so they are properties. */
  private body(): ScenePlayer {
    const { player, world } = this.scene;
    return {
      get pos() {
        return { x: player.pos.x, y: player.pos.z };
      },
      get grounded() {
        const under = world.groundAt(player.pos.x, player.pos.z);
        return !!under && player.pos.y - under.y < ON_GROUND;
      },
      get top() {
        return player.view === "top";
      },
      get pace() {
        return player.pace;
      },
      set pace(v) {
        player.pace = v;
      },
      spawn: (x, y) => player.spawn(x, y),
      goTop: () => player.setView("top"),
      dress: (species, suit, accent) => worldLink(this.scene).hero(species, suit, accent),
      sail: (s) => this.sailor.update(s),
      ashore: () => void (player.boat = null),
    };
  }

  readonly camera: SceneCamera = {
    box: () => this.canvas.getBoundingClientRect(),
    pick: (mouse, me, reach, walls) => {
      const s = walls ? this.state() : null;
      this.aiming.mouse = mouse;
      this.aiming.blocks = () => s ? this.works.boxes(s.placed) : [];
      this.aiming.find(me, reach);
      const { plant, tile, point, far } = this.aiming.now;
      return { plant, tile, point: point && { x: point.x, y: point.z }, far };
    },
    screenOf: (at, up = 0) => {
      const v = new THREE.Vector3(at.x, this.height(at.x, at.y) + up, at.y).project(this.scene.camera), box = this.canvas.getBoundingClientRect();
      return { x: (v.x + 1) / 2 * box.width, y: (1 - v.y) / 2 * box.height, behind: v.z > 1 };
    },
    lookAt: (at, seconds) => this.scene.player.top.look(new THREE.Vector3(at.x, this.height(at.x, at.y) + 0.4, at.y), seconds),
    open: (hand, wreck) => {
      const { player, world } = this.scene, top = player.view === "top", see = (i: number, x: number, y: number, z: number, radius: number) => world.setSee(i, x, y, z, top ? radius : 0);
      see(0, player.pos.x, player.pos.y + 0.6, player.pos.z, SEE.player);
      // the very point under the mouse, with its height
      const at = this.aiming.now.point;
      if (hand && at) see(1, at.x, at.y + 0.3, at.z, SEE.hand);
      else if (wreck) see(1, wreck.x, this.height(wreck.x, wreck.y) + 0.4, wreck.y, SEE.wreck);
      else see(1, 0, 0, 0, 0);
    },
  };

  readonly models: SceneModels = { modelOf, size: (model) => footprintSize(model) };

  /** Puts a drawing in the world. */
  private stand<T extends { group: THREE.Object3D }>(drawing: T): T {
    this.works.group.add(drawing.group);
    return drawing;
  }

  /** The life of the world: people, towns, vehicles, belts, weather. */
  private update(dt: number, s: GameState, rules: Rules, me: { x: number; y: number }): void {
    const { scene } = this, now = performance.now() / 1000, ground = (x: number, z: number) => scene.world.groundAt(x, z)?.y ?? null;
    setPhotoAge(s.age);
    this.works.update(dt, s, rules);
    this.feast?.update(dt);
    this.townView ??= this.stand(new TownView(ground, scene.realMaterial, scene.world, scene.effects.shadows));
    this.townView.update(s, rules, now, me);
    this.villageView ??= this.stand(new VillageView(ground, scene.realMaterial, scene.world, scene.effects.shadows));
    this.villageView.update(s, rules, now, me);
    this.network.update(dt, s, rules);
  }
}
