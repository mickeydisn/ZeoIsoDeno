/// <reference lib="dom" />
/**
 * The game in the iso page: the play controller shared with the 3D (libs/web/gameUi/play/), with the iso world, the
 * screen of the page under the iso interface (js/ui/), and what this page adds: the buttons of the tool in hand.
 */
import { facing, rowPlaces, snap } from "../../../../../libs/engine/game/townLaying.ts";
import { kindRefused } from "../../../../../libs/engine/generator/map/townKind.ts";
import { openForTown, townAdvice } from "../../../../../libs/web/gameUi/map/townAdvice.ts";
import { CANAL_WIDTHS, WaysTool } from "./waysTool.ts";
import { brushMax, groundItem } from "../../../../../libs/engine/game/terraform.ts";
import { STREET_UNLOCK, widen } from "../../../../../libs/engine/game/streetWidth.ts";
import { say } from "../../../../../libs/engine/game/rules.ts";
import type { GameState, PathKind, Rules } from "../../../../../libs/engine/game/types.ts";
import type { MonoLevel } from "../../../../../libs/engine/game/mono/types.ts";
import type { MonoUse } from "../../../../../libs/web/gameUi/play/monoTool.ts";
import type { KeyedStore } from "../../../../../libs/web/gameUi/packedStore.ts";
import { PlayController } from "../../../../../libs/web/gameUi/play/controller.ts";
import { listenPlay } from "../../../../../libs/web/gameUi/play/input.ts";
import { readRules, readSounds } from "../../../../../libs/web/gameUi/play/loadPlay.ts";
import { isoRules } from "./isoRules.ts";
import { LaunchFilm } from "./launch/launchFilm.ts";
import { townView, worldShot } from "./launch/townShot.ts";
import { actionOf, detailMode, keyName, liveKeys } from "../../../../../libs/web/gameUi/settings.ts";
import { pickThing } from "../../../../../libs/web/gameUi/map/mapWindow.ts";
import { PageScreen } from "../../../../../libs/web/gameUi/play/pageScreen.ts";
import type { SceneClient } from "../../../../../iso-game/protocol/sceneClient.ts";
import { buildingAt } from "../../../../../libs/engine/game/growParts.ts";
import { growOwner } from "../../../../../libs/web/gameUi/growZones.ts";
import { IsoHud } from "../ui/isoHud.ts";
import { DrawList } from "../../../../../iso-game/page/drawList.ts";
import { MONO_PICTURES } from "../../../../../libs/engine/registry/monoLabels.ts";
import { monoMarks } from "./monoMarks.ts";
import { trainAt } from "./network/monoTrains.ts";
import { LEVEL_PX } from "../../../../../libs/engine/iso/view.ts";
import { stationPoint } from "./network/trainLines.ts";
import type { MonoState } from "./network/mono.ts";
import { monoGround } from "../../../../../libs/engine/game/mono/look.ts";
import { stationCells } from "../../../../../libs/engine/game/mono/net.ts";
import type { HandButton, ShellHost } from "../ui/types.ts";
import { IsoWindows } from "../ui/windows/isoWindows.ts";
import { EFFECTS_LABEL, type NiceEffects, SWITCH_NAME } from "./niceEffects.ts";
import type { SceneIso } from "./sceneIso.ts";
import { reducedMotion } from "../../../../../libs/web/gameUi/launch/endScreen.ts";
import { sound } from "../../../../../libs/web/gameUi/sound.ts";
import { unlockOf } from "../../../../../libs/engine/game/rulesLookup.ts";
import { GROUND_TOOLS, type GroundTool } from "../../../../../libs/engine/game/toolKinds.ts";

/** Tiles from the player where a building that grows is still heard. */
const HEARD = 40;

export interface GameIsoParts {
  scene: SceneIso;
  client: SceneClient;
  host: HTMLElement;
  canvas: HTMLElement;
  store: KeyedStore;
  worldId: () => string;
  effects: NiceEffects;
}

/** Why no high bridge can be made yet, or nothing. */
const highRefused = (s: GameState, rules: Rules): string => {
  const needs = rules.settings.highBridge?.needs;
  return needs && !s.unlocks.includes(needs) ? say(rules, "bridge_high_needs", { need: unlockOf(rules, needs)?.name ?? needs }) : "";
};

const BEND_NAMES = { hand: "À la main", one: "Coude", other: "Autre coude" };

/** The streets of several tiles come with a later age: one tile until the iso page has their buttons. */
const ONE_TILE = { width: 1, grow: { on: true, set: () => {} }, show: () => {} };

export class GameIso extends PlayController {
  readonly client: SceneClient;
  private trail: WaysTool;
  isoHud: IsoHud | null = null;
  /** The ground tool the Terrain bar takes back. */
  private lastGround: GroundTool | null = null;
  private film: LaunchFilm;
  /** What the monorail tool draws, apart from the scene's own list. */
  private monoList = new DrawList();
  private monoLoaded = false;

  constructor({ scene, client, host, canvas, store, worldId, effects }: GameIsoParts) {
    // Alt: one press shows the buildings' resources, another hides them (read by the controls as they are made)
    detailMode.stays = true;
    let hud: IsoHud | null = null;
    const screen = new PageScreen(host, store, (host, rules, words, on, defs) => {
      hud = new IsoHud(host, rules, words, on);
      hud.land = this.view; // made once the rules are read, after the game itself
      const windows = new IsoWindows(hud.windowDefs(defs), hud.frames);
      hud.useWindows(windows);
      return { hud, windows, day: hud.day };
    });
    const route = new WaysTool(scene, { unlock: STREET_UNLOCK, widen, picker: ONE_TILE });
    super({
      scene,
      screen,
      store,
      worldId,
      rules: () => readRules().then(isoRules),
      route,
      laying: { facing, snap, rowPlaces },
      pathKey: () => hud?.togglePaths(),
      // the sound files are those of the 3D game, asked of the server
      sounds: () => readSounds("/game-iso2", () => new Worker(new URL("./soundWorker.ts", import.meta.url), { type: "module" })),
      bodies: [{ id: "Astronaute", name: "Astronaute" }],
    });
    this.client = client;
    client.onTurning = (on) => document.body.classList.toggle("turning", on);
    // the end screen shows the town itself: its picture of before the launch, else the world as it is behind
    screen.ending.picture = () => this.film.picture ?? worldShot(canvas as HTMLCanvasElement);
    let zoom = 1;
    this.film = new LaunchFilm(host, {
      screenOf: (x, y, up) => {
        const p = client.screenOf(x, y, up), box = canvas.getBoundingClientRect();
        return { sx: p.sx + box.left, sy: p.sy + box.top };
      },
      zoom: () => client.camera.view.zoom,
      begin: () => {
        zoom = client.camera.view.zoom;
        screen.closeWindow();
      },
      town: () => {
        const at = townView(this.session!.state, client.window);
        scene.camera.lookAt(at, 600);
        client.camera.zoomTo(at.zoom);
      },
      pad: (at) => {
        scene.camera.lookAt(at, 600);
        client.camera.zoomTo(Math.max(1.7, zoom));
      },
      shot: () => worldShot(canvas as HTMLCanvasElement),
      end: () => (client.camera.zoomTo(zoom), client.camera.back()),
    });
    this.trail = route;
    route.monoPoint = () => this.aim.point;
    route.monoShow = (shown) => {
      if (shown && !this.monoLoaded) this.monoLoaded = true, client.preload(MONO_PICTURES);
      this.monoList.set("mono-tool", shown ? monoMarks(shown) : []);
      const change = this.monoList.flush();
      if (change) client.change(change);
    };
    this.hand.extending.join = true; // a new building gets its short path by itself
    this.view.cold = (at) => scene.cold(at);
    // a path or a rail moves the earth under it; asked of the land shown, which changes with the game
    this.view.grade = route.earthworks = (kind, tiles, s, o) => scene.gradedLand.view.grade!(kind, tiles, s, o);
    this.view.canal = (tiles, s, on) => scene.gradedLand.view.canal!(tiles, s, on);
    route.view = this.view;
    route.heights = (s) => this.view.growLand!(s).level;
    route.kept = (s) => this.view.growLand!(s).kept;
    this.view.ground = (tool, tiles, s, level, keep) => scene.gradedLand.view.ground!(tool, tiles, s, level, keep);
    route.ground.show = (b) => scene.brush(b);
    route.ground.onLaid = (line) => route.onLaid(line);
    this.listenBrush(canvas);
    this.view.plot = (cells, s, r) => scene.gradedLand.view.plot!(cells, s, r);
    this.view.town = (site, s) => scene.gradedLand.view.town!(site, s);
    this.view.tradeAt = (id) => scene.gradedLand.view.tradeAt!(id);
    this.view.growLand = (s) => scene.gradedLand.view.growLand!(s);
    scene.speed = () => this.screen.speed;
    scene.inHand = () => this.rules?.builds.find((b) => b.id === this.hand.held() && b.grows);
    scene.planned = (n, sections) => void this.act({ type: "mayorPlan", n, sections });
    scene.grown = (id, answer) => void this.act({ type: "grown", id, answer });
    scene.zoneOf = () => {
      const open = this.isoHud?.growFocus(), tile = this.aim.tile, s = this.session?.state;
      if (open) return open;
      const p = !this.hand.tool && scene.player.top && tile && s ? buildingAt(s, tile.x, tile.y) : undefined;
      return p && this.rules ? growOwner(this.rules, p) : null;
    };
    scene.quarterOf = (quarters) => {
      const tile = this.aim.tile;
      return !this.hand.tool && scene.player.top && this.mouse.inside && tile ? quarters.at(tile.x, tile.y) : null;
    };
    scene.tradeOf = () => this.isoHud?.tradeFocus() ?? null;
    scene.growFailed = (id, units) => this.isoHud?.growRefused(id, units);
    scene.cutFailed = (id, code, vars) => this.isoHud?.cutRefused(id, code, vars);
    scene.growings.calm = reducedMotion;
    // heard from where the player is, and not one by one when many grow
    scene.growings.onScene = (at, beats) => {
      const far = Math.hypot(at.x - scene.player.pos.x, at.y - scene.player.pos.y), gain = Math.max(0, 1 - far / HEARD) * 0.8;
      if (gain > 0) for (const b of beats) sound.play(b.big ? "thud" : "puff", gain, b.at, sound.side(at.x - scene.player.pos.x, at.y - scene.player.pos.y));
    };
    // left and right as on the screen; far away (zoomed out), the ambience is lower and duller
    sound.side = (dx, dy) => {
      const { x, y } = scene.player.pos, here = client.screenOf(x, y, 0).sx, there = client.screenOf(x + dx, y + dy, 0).sx;
      return Math.max(-0.85, Math.min(0.85, (there - here) / Math.max(300, canvas.clientWidth / 2)));
    };
    sound.high = () => Math.max(0, Math.min(0.8, (1 - client.camera.view.zoom) * 1.2));
    this.listenFlag(canvas);
    this.listenStation(canvas);
    this.listenMono(canvas);
    this.listenChoice(canvas);
    scene.growRefunded = (id, units) => this.isoHud?.growRefused(id, units);
    listenPlay(canvas, this);
    // hands empty, the key that turns a building turns the view (with Shift, the other way)
    document.addEventListener("keydown", (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || this.hand.tool || scene.mode === "free" || e.target instanceof HTMLInputElement || actionOf(liveKeys(), e) !== "tourner") return;
      scene.turnView(e.shiftKey ? -1 : 1);
    });
    // the height of the bridges, with a path or a canal in hand
    document.addEventListener("keydown", (e) => {
      if (e.code === "KeyU" && !e.repeat && !e.ctrlKey && !e.altKey && this.hand.tool?.kind === "path" && !route.ground.tool && !route.monoOn && !(e.target instanceof HTMLInputElement)) this.raiseBridges(!route.high);
    });
    // a town goes where the land suits its kind (forest among trees...): the Map window shows the good place
    townAdvice.check = (at, kind, s, rules) =>
      kindRefused(scene.gradedLand, at, kind, (p) => openForTown(s, rules, p), (p) => !scene.gradedLand.wetTile(p.x, p.y) && !scene.gradedLand.siteRefused(p, s));
    // trading with a village: a click on its trading house, or the key when at its door
    const trade = (id: string) => {
      pickThing(id);
      screen.closeWindow();
      screen.windows.toggle("map");
    };
    canvas.addEventListener("pointerup", (e) => {
      const tile = this.aim.tile;
      if (e.button !== 0 || this.hand.tool || !tile || scene.mode !== "player") return;
      const village = scene.villages.sites.find((v) => v.tradeTiles.includes(`${tile.x},${tile.y}`));
      if (village) trade(village.id);
    });
    document.addEventListener("keydown", (e) => {
      if (e.repeat || e.ctrlKey || e.altKey || scene.mode !== "player" || e.target instanceof HTMLInputElement || actionOf(liveKeys(), e) !== "recolter" || this.aim.plant) return;
      const village = scene.villages.atDoor(scene.player.pos);
      if (village) trade(village.id);
    });
    // a click on a town, with nothing in hand, opens its window: the map, as in the 3D
    canvas.addEventListener("pointerup", (e) => {
      const tile = this.aim.tile;
      if (e.button === 0 && !this.hand.tool && tile && scene.towns.at(tile.x, tile.y) !== null) screen.windows.toggle("map");
    });
    this.ready.then(() => {
      this.isoHud = hud;
      if (hud) hud.growChoice = scene.choice, hud.growStation = scene.station, hud.growFlag = scene.flag, hud.growBlocks = scene.blocks;
      if (hud) hud.shell = this.shell(effects);
      // a building's window opens on the side of the screen the building is not
      if (hud) hud.growSide = (p) => scene.camera.screenOf({ x: p.x + 0.5, y: p.y + 0.5 }).x + scene.camera.box().left >= innerWidth * 0.42 ? "left" : "right";
    });
  }

  /** While the player chooses what to take down, the building answers to the pointer by its pieces: nothing else hears it. */
  private listenChoice(canvas: HTMLElement): void {
    const { choice } = this.scene as SceneIso;
    const unitAt = (e: PointerEvent): number | null => {
      const at = choice.id === null ? null : (this.scene as SceneIso).pieceAt(choice.id, e.clientX, e.clientY);
      return at && choice.unitAt(at.x, at.y);
    };
    canvas.addEventListener("pointermove", (e) => choice.picking && e.pointerType !== "touch" && choice.hover(unitAt(e)), { capture: true });
    canvas.addEventListener("pointerleave", () => choice.hover(null));
    canvas.addEventListener("pointerdown", (e) => {
      if (!choice.picking || e.button !== 0) return;
      const unit = unitAt(e);
      // beside the building: the game hears it as always
      if (unit === null) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      choice.hover(unit);
      choice.toggle(unit);
    }, { capture: true });
  }

  /** While a flag is in hand, the next click on the map puts it there, and Escape puts it back: nothing else hears them. */
  private listenFlag(canvas: HTMLElement): void {
    const scene = this.scene as SceneIso, { flag } = scene;
    canvas.addEventListener("pointermove", (e) => {
      if (flag.waiting !== null && e.pointerType !== "touch") flag.over = scene.tileAt(e.clientX, e.clientY);
    }, { capture: true });
    canvas.addEventListener("pointerdown", (e) => {
      const at = flag.waiting !== null && e.button === 0 ? scene.tileAt(e.clientX, e.clientY) : null;
      if (!at) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      flag.put(at);
    }, { capture: true });
    addEventListener("keydown", (e) => {
      if (flag.waiting === null || (e as KeyboardEvent).key !== "Escape") return;
      e.stopImmediatePropagation();
      e.preventDefault();
      flag.drop();
    }, { capture: true });
  }

  /** While a station is in hand: the pointer carries it, R turns it, a click builds it, Escape or right click puts it away. */
  private listenStation(canvas: HTMLElement): void {
    const scene = this.scene as SceneIso, { station } = scene;
    station.taken = () => this.hand.set(null);
    station.told = (text) => this.screen.hud.message(text, "info");
    station.send = (a) => {
      const no = this.act(a).find((e) => e.type === "refused");
      return no?.type === "refused" ? no.text : "";
    };
    const stop = (e: Event) => (e.stopImmediatePropagation(), e.preventDefault());
    canvas.addEventListener("pointermove", (e) => {
      if (station.waiting && e.pointerType !== "touch") station.over = scene.tileAt(e.clientX, e.clientY);
    }, { capture: true });
    canvas.addEventListener("pointerdown", (e) => {
      if (!station.waiting || e.button === 1) return;
      stop(e);
      const at = scene.tileAt(e.clientX, e.clientY), s = this.session?.state;
      if (e.button !== 0) station.drop();
      else if (at && s && this.rules) station.over = at, station.put(s, this.rules, scene.gradedLand.view, at);
    }, { capture: true });
    addEventListener("keydown", (event) => {
      const e = event as KeyboardEvent;
      if (!station.waiting || e.ctrlKey || e.metaKey || e.target instanceof HTMLInputElement) return;
      if (e.key === "Escape") stop(e), station.drop();
      else if (actionOf(liveKeys(), e) === "tourner") stop(e), station.rotate();
    }, { capture: true });
  }

  /**
   * A click with empty hands on a train or a depot opens the trains; on a station, the window of its quarter, or the
   * station in the window of the trains while that one is open.
   */
  private listenMono(canvas: HTMLElement): void {
    (this.scene as SceneIso).trainsShown = () => this.isoHud?.trainsShown() ?? null;
    let down: { x: number; y: number } | null = null;
    // after listenStation: the click that builds a station never comes here
    canvas.addEventListener("pointerdown", (e) => down = e.button === 0 && !this.hand.tool ? { x: e.clientX, y: e.clientY } : null);
    canvas.addEventListener("pointerup", (e) => {
      const from = down, s = this.session?.state as MonoState | undefined, hud = this.isoHud;
      down = null;
      if (!from || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 8 || this.hand.tool || this.scene.mode !== "player" || !s?.mono || !hud) return;
      const box = canvas.getBoundingClientRect(), level = monoGround(s, this.view);
      const mx = e.clientX - box.left, my = e.clientY - box.top, shown = !!hud.trainsShown(), mono = s.mono;
      const tile = this.aim.tile;
      let st = tile && mono.stations.find((q) => stationCells(q.kind, q.x, q.y, q.turn).some((c) => c.x === tile.x && c.y === tile.y));
      // its badge over the map, at the height of the rails: what one sees from far
      if (shown) {
        st = mono.stations.find((q) => {
          if (q.kind === "depot" || q.with !== undefined) return false;
          const p = stationPoint(mono, q.id)!, at = this.client.screenOf(p.x, p.y, (p.z - level(Math.floor(p.x), Math.floor(p.y))) * LEVEL_PX);
          return Math.hypot(at.sx - mx, at.sy - my) <= 14;
        }) ?? st;
      }
      const id = st && st.kind !== "depot" ? st.with ?? st.id : undefined;
      if (id !== undefined && hud.pickStation(id)) return;
      const train = trainAt(mono, level, (x, y, up) => this.client.screenOf(x, y, up), mx, my);
      if (train !== null) return hud.openTrains({ train });
      if (!st) return;
      if (st.kind === "depot") hud.openTrains({ depot: st.id });
      else if (shown) hud.openTrains({ station: id! });
      else hud.openDepot(st.of);
    });
  }

  /** What the interface can ask besides the handlers of the hud. */
  private shell(effects: NiceEffects): ShellHost {
    const { camera } = this.client;
    return {
      hand: () => this.handButtons(),
      pathKind: () => this.hand.tool?.kind === "path" ? this.trail.monoOn ? "mono" : this.trail.ground.tool ? "ground" : this.trail.canal ? "canal" : this.trail.kindInHand : null,
      ground: () => this.groundShown(),
      pickGround: (tool) => this.pickGround(tool),
      pickCoat: (coat) => void (this.trail.ground.coat = coat),
      resizeBrush: (step) => this.resizeBrush(step),
      highBridge: () => this.trail.high,
      raiseBridges: (on) => this.raiseBridges(on),
      pickPath: (kind) => this.pickPath(kind),
      take: (bar) => this.take(bar),
      drop: () => this.hand.set(null),
      ways: () => this.wayButtons(),
      mono: () => ({ on: this.hand.tool?.kind === "path" && this.trail.monoOn, use: this.trail.mono.use, level: this.trail.mono.level }),
      pickMono: (pick) => this.pickMono(pick),
      monoWays: () => this.monoButtons(),
      pickDepot: () => (this.scene as SceneIso).station.takeDepot(),
      openTrains: () => this.isoHud?.openTrains(),
      edits: () => this.editButtons(),
      look: (x, y) => this.scene.camera.lookAt({ x: x + 0.5, y: y + 0.5 }, 600),
      zoom: (step) => camera.zoomBy(step > 0 ? 1.25 : 0.8),
      menu: () => globalThis.dispatchEvent(new Event("zeoiso-pause")),
      effects: { on: () => effects.on, toggle: () => effects.toggle() },
      keys: [[`${keyName("tourner")} (mains vides), Maj + ${keyName("tourner")}`, "Tourner la vue d'un quart de tour"], [SWITCH_NAME, EFFECTS_LABEL], ["Maj + molette, + / -", "Taille de la brosse du terrain"], ["Clic droit (terrain)", "Geste contraire : creuser, élever, effacer"]],
      options: () => globalThis.dispatchEvent(new Event("zeoiso-settings")),
    };
  }

  /** Shift and the wheel, or + and -, while a ground tool is in hand. */
  private listenBrush(canvas: HTMLElement | OffscreenCanvas): void {
    const held = () => this.hand.tool?.kind === "path" && !!this.trail.ground.tool;
    let turned = 0;
    addEventListener("wheel", (e: WheelEvent) => {
      if (!e.shiftKey || e.target !== canvas || !held()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      // a mouse sends one big step, a trackpad many small ones; with Shift, some systems turn it sideways
      turned += e.deltaY || e.deltaX;
      if (Math.abs(turned) < 40) return;
      this.resizeBrush(turned < 0 ? 1 : -1);
      turned = 0;
    }, { capture: true, passive: false });
    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement || !held()) return;
      const step = e.key === "+" || e.key === "=" || e.code === "NumpadAdd" ? 1 : e.key === "-" || e.code === "NumpadSubtract" ? -1 : 0;
      if (step) this.resizeBrush(step);
    });
  }

  private resizeBrush(step: 1 | -1): void {
    if (this.session && this.rules) this.trail.ground.resize(step, this.session.state, this.rules);
  }

  private pickGround(tool: GroundTool): void {
    if (!this.session || !this.rules || !groundItem(this.session.state, this.rules, tool)) return;
    this.trail.cancel();
    this.trail.canal = this.trail.monoOn = false;
    this.trail.erasing = this.trail.upgrading = false;
    this.trail.ground.tool = this.lastGround = tool;
    // the tool said first: the screen reads which bar the hand belongs to
    this.hand.set({ kind: "path" });
  }

  /** The monorail tool in hand, on what is asked (nothing asked: as it was). */
  private pickMono({ use, level }: { use?: MonoUse; level?: MonoLevel } = {}): void {
    const { trail } = this;
    trail.cancel();
    trail.canal = trail.erasing = trail.upgrading = false;
    trail.ground.tool = null;
    if (use) trail.mono.use = use, trail.mono.erasing = false;
    if (level) trail.mono.level = level;
    // said first: the screen reads which bar the hand belongs to
    trail.monoOn = true;
    if (this.hand.tool?.kind !== "path") this.hand.set({ kind: "path" });
  }

  /** A bar opens: the path tool on the last kind, the monorail's, or the last ground tool still owned. */
  private take(bar: "path" | "ground" | "mono"): void {
    if (bar === "mono") return this.pickMono();
    if (bar === "path") {
      this.trail.leaveMono();
      this.trail.ground.tool = null;
      if (this.hand.tool?.kind !== "path") this.hand.pickPath();
      return;
    }
    const s = this.session?.state, rules = this.rules;
    if (!s || !rules) return;
    const tool = [this.lastGround, ...GROUND_TOOLS].find((t) => t && groundItem(s, rules, t));
    if (tool) this.pickGround(tool);
  }

  /** What the Terrain tab shows. */
  private groundShown() {
    const s = this.session!.state, rules = this.rules!, { ground } = this.trail;
    return { tool: this.hand.tool?.kind === "path" ? ground.tool : null, coat: ground.coat, size: ground.size(s, rules), max: brushMax(s, rules) };
  }

  private pickPath(kind: PathKind | "canal"): void {
    this.trail.leaveMono();
    this.trail.ground.tool = null;
    this.trail.erasing = false;
    if (this.hand.tool?.kind !== "path") this.hand.pickPath();
    this.trail.cancel();
    this.trail.canal = kind === "canal";
    if (kind !== "canal") this.trail.pickKind(kind);
  }

  /** The bridges to come are high, or low again; says what is missing when they cannot be. */
  private raiseBridges(on: boolean): void {
    const no = on ? highRefused(this.session!.state, this.rules!) : "";
    if (no) this.screen.hud.message(no, "bad");
    else this.trail.high = on;
  }

  /** The floating settings: of a building only, the path and ground bars have theirs. */
  private handButtons(): HandButton[] {
    const { hand } = this;
    if (hand.tool?.kind !== "build") return [];
    return [
      { id: "rotate", icon: "rotate", label: "Tourner", key: "R", press: () => hand.rotate(false) },
      { id: "row", icon: "line", label: "En ligne", key: "Maj", on: hand.row, press: () => void (hand.row = !hand.row) },
      { id: "copy", icon: "copy", label: "Copier", on: hand.copying, press: () => void (hand.copying = !hand.copying) },
      { id: "undo", icon: "undo", label: "Annuler", key: "Ctrl Z", ...(hand.history.undoable ? {} : { off: "rien à annuler" }), press: () => hand.undo(false) },
      { id: "drop", icon: "close", label: "Ranger", press: () => hand.set(null) },
    ];
  }

  /** In the path bar: draw or erase, straight, the bend, and for water the bridges and the canal. */
  private wayButtons(): HandButton[] {
    const { trail, hand } = this, s = this.session?.state, rules = this.rules;
    if (!s || !rules) return [];
    const { canal, highBridge: tall } = rules.settings, no = highRefused(s, rules);
    const next = CANAL_WIDTHS[(CANAL_WIDTHS.indexOf(trail.canalWidth) + 1) % CANAL_WIDTHS.length];
    return [
      { id: "draw", icon: "path", label: "Tracer", on: !trail.erasing && !trail.upgrading, press: () => void (trail.erasing = trail.upgrading = false) },
      ...(trail.canal ? [] : [{ id: "upgrade", icon: "raise" as const, label: "Améliorer", on: trail.upgrading, press: () => trail.upgrade(s, rules) }]),
      { id: "erase", icon: "erase", label: "Effacer", key: "clic droit", on: trail.erasing, press: () => (trail.upgrading = false, void (trail.erasing = true)) },
      { id: "straight", icon: "line", label: "Tout droit", key: "Maj", on: hand.row, press: () => void (trail.straight = hand.row = !hand.row) },
      ...(!trail.canal && trail.canFlatten(s) ? [{ id: "flatten", icon: "flat" as const, label: "Aplanir le terrain", on: trail.flatten, press: () => void (trail.flatten = !trail.flatten) }] : []),
      // a canal follows the mouse or runs straight: no bend
      ...(trail.canal ? [] : [{ id: "bend", icon: "rotate" as const, label: BEND_NAMES[trail.bend], key: keyName("tourner"), on: trail.bend !== "hand", press: () => trail.turn() }]),
      ...(tall && (!tall.needs || s.unlocks.includes(tall.needs)) ? [{ id: "high", icon: "bridge" as const, label: trail.high ? "Pont haut" : "Pont bas", key: "U", on: trail.high, ...(no ? { off: no } : {}), press: () => this.raiseBridges(!trail.high) }] : []),
      ...(trail.canal && canal ? [{ id: "width", icon: "canal" as const, label: `Largeur ${trail.canalWidth}`, on: trail.canalWidth > 1, ...(s.age < canal.wideAge ? { off: `à partir de l'âge ${canal.wideAge}` } : {}), press: () => void (trail.canalWidth = next) }] : []),
    ];
  }

  /** In the monorail bar: draw, straight, erase, with the keys and words of the path bar. */
  private monoButtons(): HandButton[] {
    const { trail, hand } = this, { mono } = trail, drawing = trail.monoOn && mono.use === "track";
    const draw = (erasing: boolean) => (this.pickMono({ use: "track" }), void (mono.erasing = erasing));
    return [
      { id: "draw", icon: "path", label: "Tracer", on: drawing && !mono.erasing, press: () => draw(false) },
      { id: "straight", icon: "line", label: "Tout droit", key: "Maj", on: hand.row, press: () => void (trail.straight = hand.row = !hand.row) },
      { id: "erase", icon: "erase", label: "Effacer", key: "clic droit", on: drawing && mono.erasing, press: () => draw(true) },
    ];
  }

  /** In the path and ground bars: undo, redo, and for paths the pipette. */
  private editButtons(): HandButton[] {
    const { hand } = this;
    return [
      { id: "undo", icon: "undo", label: "Annuler", key: "Ctrl Z", ...(hand.history.undoable ? {} : { off: "rien à annuler" }), press: () => hand.undo(false) },
      { id: "redo", icon: "redo", label: "Refaire", key: "Ctrl Y", ...(hand.history.redoable ? {} : { off: "rien à refaire" }), press: () => hand.undo(true) },
      ...(this.trail.ground.tool ? [] : [{ id: "copy", icon: "copy" as const, label: "Copier un chemin", key: keyName("pipette"), on: hand.copying, press: () => void (hand.copying = !hand.copying) }]),
    ];
  }

  /** Each frame, paused too: the take-off follows the rocket of the rules. */
  watchLaunch(): void {
    this.film.frame(this.session?.state ?? null, this.rules ?? null);
  }
  get filming(): boolean {
    return this.film.playing;
  }

  /** Each frame, after the controller: the work of the hands is seen on the body. */
  hands(): void {
    // the hand put away, or holding something else: the next path is a path again
    if (this.hand.tool) (this.scene as SceneIso).station.drop();
    if (this.hand.tool?.kind !== "path") this.trail.ground.tool = null, this.trail.erasing = this.trail.upgrading = this.trail.monoOn = false;
    const id = this.gather.working, site = id === null ? null : this.session?.state.placed.find((p) => p.id === id);
    if (site) (this.scene as SceneIso).act("build", 0.25, { x: site.x + 0.5, y: site.y + 0.5 });
  }
}
