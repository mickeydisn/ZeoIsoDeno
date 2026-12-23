/**
 * A game with no picture: a flat land with a few plants, a scene and a screen that only write down what they are
 * told, and a player who aims, clicks and waits. The controller is the real one, so a whole game is played in a test.
 */
import type { Point, Rules } from "@iso-engine/game/types.ts";
import { PlayController, type PlayOptions } from "../play/controller.ts";
import type { Said } from "../play/messages.ts";
import type { RouteHand } from "../play/route.ts";
import type { GameScene, PlantSeen } from "../play/scene.ts";
import type { HudView, PlayScreen, ScreenAsks } from "../play/screen.ts";
import type { StageMode } from "../stage.ts";
import { lineTiles } from "../trails.ts";

/** The screen shows this many pixels for a tile, and starts at tile (0, 0). */
const PX = 10;
const key = (x: number, y: number) => `${x},${y}`;

/** What is written down: the name of the call and what it was given. */
export type Log = [name: string, ...args: unknown[]][];

/** A flat dry land; `plants`: what grows on it; `water`: its wet tiles. */
export function fakeScene(plants: PlantSeen[], water: (x: number, y: number) => boolean = () => false) {
  const log: Log = [], hidden = new Set<string>(), by = new Map(plants.map((p) => [key(p.x, p.y), p]));
  const note = (name: string) => (...args: unknown[]) => void log.push([name, ...args]);
  const at = (x: number, y: number) => by.get(key(x, y)) ?? null;
  const pos = { x: 0, y: 0 };
  const scene = {
    log,
    /** The plants not shown now. */
    hidden,
    mode: "free" as StageMode,
    shift: 0,
    onFrame: (_dt: number) => {},
    watch() {},
    land: {
      plantAt: (x, y, withTaken) => withTaken || !hidden.has(key(x, y)) ? at(x, y) : null,
      placeOf: (p) => ({ x: p.x + 0.5, y: p.y + 0.5 }),
      oreAt: () => undefined,
      dryAt: (x, y) => !water(Math.floor(x), Math.floor(y)),
      wetTile: water,
      dryTiles: (cells) => !cells.some((c) => water(c.x, c.y)),
      blocked: (cells) => cells.some((c) => water(c.x, c.y)) ? "water_here" : cells.some((c) => at(c.x, c.y)?.sheet === "VoxRock") ? "plant_in_way" : null,
      colorAt: () => null,
    },
    draw: {
      frame() {},
      sync: note("sync"),
      update() {},
      events: note("events"),
      clear: note("clear"),
      forgetPlants: () => hidden.clear(),
      shake: note("shake"),
      hide: (x, y) => void hidden.add(key(x, y)),
      grow: (x, y) => void hidden.delete(key(x, y)),
      covered: () => [],
      streets: () => [],
      aim() {},
      ghost: note("ghost"),
      quarter() {},
      zone: note("zone"),
      squares() {},
      route: note("route"),
      outing: () => ({ done: false, held: 0 }),
      feast: note("feast"),
      trainHeads: () => new Map(),
      launch: { countdown: 0, climb: 0 },
    },
    mood: { clock() {}, night: () => 0, storm() {}, fog() {} },
    player: {
      pos,
      grounded: true,
      top: true,
      pace: 1,
      spawn: (x, y) => void Object.assign(pos, { x, y }),
      goTop() {},
      dress: note("dress"),
      sail() {},
      ashore() {},
    },
    camera: {
      box: () => ({ left: 0, top: 0, width: 1000, height: 1000 }),
      pick(mouse, me, reach) {
        const point = { x: mouse.x / PX, y: mouse.y / PX }, tile = { x: Math.floor(point.x), y: Math.floor(point.y) };
        const plant = hidden.has(key(tile.x, tile.y)) ? null : at(tile.x, tile.y);
        return { plant, tile, point, far: !!plant && Math.hypot(plant.x - me.x, plant.y - me.y) > reach };
      },
      screenOf: (p) => ({ x: p.x * PX, y: p.y * PX, behind: false }),
      lookAt: note("lookAt"),
      open() {},
    },
    // a hut takes 2 x 2 tiles, all the rest one
    models: { modelOf: (def) => def.building ?? null, size: (model) => model === "campement_a" ? { w: 2, h: 2 } : { w: 1, h: 1 } },
  } satisfies GameScene & Record<string, unknown>;
  return scene;
}

/** A screen that keeps what it is told: the messages in `said`, the calls of the hud in `log`. */
export function fakeScreen() {
  const said: Said[] = [], log: Log = [];
  const hud = new Proxy({}, {
    get: (_, name: string) => (...args: unknown[]) => {
      log.push([name, ...args]);
      if (name === "message" && args[0]) said.push({ kind: "message", text: String(args[0]), tone: (args[1] ?? "info") as "info" });
      return false;
    },
  }) as HudView;
  const screen = {
    said,
    log,
    asks: null as ScreenAsks | null,
    hud,
    tutorial: null,
    speed: 1,
    learning: false,
    build(_rules: Rules, asks: ScreenAsks) {
      this.asks = asks;
    },
    mode() {},
    entered() {},
    setFree() {},
    clock() {},
    detail: (_dt: number, on: boolean) => void (on && log.push(["detail"])),
    blink() {},
    frame() {},
    outing() {},
    teach() {},
    wantBridge() {},
    tell: (s: Said) => void said.push(s),
    fly() {},
    flyOuting() {},
    closeWindow: () => false,
    windowSays() {},
    trouble() {},
  } satisfies PlayScreen & Record<string, unknown>;
  return screen;
}

/** A path tool that lays the straight line of the drag, in earth. */
export function fakeRoute(): RouteHand {
  let from: Point | null = null, to: Point | null = null, on = true;
  return {
    get drawing() {
      return !!from;
    },
    straight: false,
    onNeedBridge() {},
    start(button, tile) {
      [from, to, on] = [tile, tile, button === 0];
    },
    turn() {},
    cancel: () => void (from = null),
    pick() {},
    nextKind() {},
    update: (_rules, _s, _hud, tile) => void (to = tile ?? to),
    end(_rules, s) {
      if (from && to) s.dispatch({ type: "path", tiles: lineTiles(from, to), on });
      from = null;
    },
  };
}

/** A browser store in memory. */
export function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), key: (i: number) => [...m.keys()][i] ?? null, get length() {
    return m.size;
  } };
}

/** The controller in this land, and the hands of a player. */
export function fakePlay(rules: Rules, scene: ReturnType<typeof fakeScene>, store: PlayOptions["store"]) {
  const screen = fakeScreen();
  const play = new PlayController({
    scene,
    screen,
    store,
    worldId: () => "essai",
    rules: () => Promise.resolve(structuredClone(rules)),
    route: fakeRoute(),
    laying: { facing: () => null, snap: () => [0, 0], rowPlaces: () => [] },
    startSpot: (at) => at,
  });
  /** Time goes by, frame after frame. */
  const wait = (seconds: number, until: () => boolean = () => false) => {
    for (let t = 0; t < seconds && !until(); t += 0.05) scene.onFrame(0.05);
  };
  /** The mouse on the middle of a tile, seen by one frame. */
  const aim = (x: number, y: number) => {
    play.mouse = { x: (x + 0.5) * PX, y: (y + 0.5) * PX, inside: true };
    wait(0.05);
  };
  return {
    play,
    screen,
    wait,
    aim,
    get state() {
      return play.session!.state;
    },
    /** Walks into the world. */
    async enter() {
      scene.mode = "player";
      play.onMode("player");
      await play.ready;
      await Promise.resolve();
      wait(0.05);
    },
    walk(x: number, y: number) {
      scene.player.spawn(x, y);
      wait(0.3);
    },
    /** Holds the click on a tile for some time. */
    hold(x: number, y: number, seconds: number, until?: () => boolean) {
      aim(x, y);
      play.controls.press(0);
      wait(seconds, until);
      play.controls.release();
    },
    /** One click, or a drag to another tile. */
    click(x: number, y: number, to?: Point) {
      aim(x, y);
      play.controls.press(0);
      if (to) aim(to.x, to.y);
      play.controls.release();
    },
    press: (code: string, more: { shiftKey?: boolean; ctrlKey?: boolean; key?: string } = {}) => play.controls.keyDown({ code, key: "", ...more }),
  };
}
