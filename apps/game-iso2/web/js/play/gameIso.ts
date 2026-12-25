/// <reference lib="dom" />
/**
 * The game in the iso page: the play controller shared with the 3D (libs/web/gameUi/play/), with the iso world, the
 * screen of the page under the iso interface (js/ui/), and what this page adds: the buttons of the tool in hand.
 */
import { facing, rowPlaces, snap } from "../../../../../libs/engine/game/townLaying.ts";
import { kindRefused } from "../../../../../libs/engine/generator/map/townKind.ts";
import { openForTown, townAdvice } from "../../../../../libs/web/gameUi/map/townAdvice.ts";
import { CANAL_WIDTHS, WaysTool } from "./waysTool.ts";
import { GROUND_NAMES } from "./groundHand.ts";
import { brushMax, COATS, groundItem, type GroundTool } from "../../../../../libs/engine/game/terraform.ts";
import { STREET_UNLOCK, widen } from "../../../../../libs/engine/game/streetWidth.ts";
import { say, unlockOf } from "../../../../../libs/engine/game/rules.ts";
import type { GameState, PathKind, Rules } from "../../../../../libs/engine/game/types.ts";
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
import { buildingAt } from "../../../../../libs/engine/game/growing.ts";
import { growOwner } from "../../../../../libs/web/gameUi/growZones.ts";
import { IsoHud } from "../ui/isoHud.ts";
import type { HandButton, ShellHost } from "../ui/types.ts";
import { IsoWindows } from "../ui/windows/isoWindows.ts";
import { EFFECTS_LABEL, type NiceEffects, SWITCH_NAME } from "./niceEffects.ts";
import type { SceneIso } from "./sceneIso.ts";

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

/** The streets of several tiles come with a later age: one tile until the iso page has their buttons. */
const ONE_TILE = { width: 1, grow: { on: true, set: () => {} }, show: () => {} };

export class GameIso extends PlayController {
  readonly client: SceneClient;
  private trail: WaysTool;
  isoHud: IsoHud | null = null;
  private film: LaunchFilm;

  constructor({ scene, client, host, canvas, store, worldId, effects }: GameIsoParts) {
    // Alt: one press shows the buildings' resources, another hides them (read by the controls as they are made)
    detailMode.stays = true;
    let hud: IsoHud | null = null;
    const screen = new PageScreen(host, store, (host, rules, words, on, defs) => {
      hud = new IsoHud(host, rules, words, on);
      const windows = new IsoWindows(defs, hud.frames);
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
      // the sound files are those of the 3D game, asked of the server
      sounds: () => readSounds("/game-3d", () => new Worker(new URL("./soundWorker.ts", import.meta.url), { type: "module" })),
      bodies: [{ id: "Astronaute", name: "Astronaute" }],
    });
    this.client = client;
    client.onTurning = (on) => document.body.classList.toggle("i2-turning", on);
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
    this.hand.extending.join = true; // a new building gets its short path by itself
    this.view.cold = (at) => scene.cold(at);
    // a path or a rail moves the earth under it; asked of the land shown, which changes with the game
    this.view.grade = route.earthworks = (kind, tiles, s, o) => scene.gradedLand.view.grade!(kind, tiles, s, o);
    this.view.canal = (tiles, s, on) => scene.gradedLand.view.canal!(tiles, s, on);
    route.view = this.view;
    this.view.ground = (tool, tiles, s, level, keep) => scene.gradedLand.view.ground!(tool, tiles, s, level, keep);
    route.ground.show = (b) => scene.brush(b);
    route.ground.onLaid = (line) => route.onLaid(line);
    this.listenBrush(canvas);
    this.view.plot = (cells, s, r) => scene.gradedLand.view.plot!(cells, s, r);
    this.view.town = (site, s) => scene.gradedLand.view.town!(site, s);
    this.view.tradeAt = (id) => scene.gradedLand.view.tradeAt!(id);
    this.view.growLand = (s) => scene.gradedLand.view.growLand!(s);
    this.view.walkable = (p) => scene.growings.walkable(p);
    scene.inHand = () => this.rules?.builds.find((b) => b.id === this.hand.held() && b.grows);
    scene.grown = (id, answer) => void this.act({ type: "grown", id, answer });
    scene.zoneOf = () => {
      const open = this.isoHud?.growFocus(), tile = this.aim.tile, s = this.session?.state;
      if (open) return open;
      const p = !this.hand.tool && scene.player.top && tile && s ? buildingAt(s, tile.x, tile.y) : undefined;
      return p && this.rules ? growOwner(this.rules, p) : null;
    };
    scene.growFailed = (id) => this.isoHud?.growRefused(id);
    scene.growRefunded = (id, units) => this.isoHud?.growRefused(id, units);
    listenPlay(canvas, this);
    // hands empty, the key that turns a building turns the view (with Shift, the other way)
    document.addEventListener("keydown", (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || this.hand.tool || scene.mode === "free" || e.target instanceof HTMLInputElement || actionOf(liveKeys(), e) !== "tourner") return;
      scene.turnView(e.shiftKey ? -1 : 1);
    });
    // the height of the bridges, with a path or a canal in hand
    document.addEventListener("keydown", (e) => {
      if (e.code === "KeyU" && !e.repeat && !e.ctrlKey && !e.altKey && this.hand.tool?.kind === "path" && !route.ground.tool && !(e.target instanceof HTMLInputElement)) this.raiseBridges(!route.high);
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
      if (hud) hud.shell = this.shell(effects);
      // a building's window opens on the side of the screen the building is not
      if (hud) hud.growSide = (p) => scene.camera.screenOf({ x: p.x + 0.5, y: p.y + 0.5 }).x + scene.camera.box().left >= innerWidth * 0.42 ? "left" : "right";
    });
  }

  /** What the interface can ask besides the handlers of the hud. */
  private shell(effects: NiceEffects): ShellHost {
    const { camera } = this.client;
    return {
      hand: () => this.handButtons(),
      pathKind: () => this.hand.tool?.kind === "path" ? this.trail.ground.tool ? "ground" : this.trail.canal ? "canal" : this.trail.kindInHand : null,
      ground: () => this.groundShown(),
      pickGround: (tool) => this.pickGround(tool),
      pickCoat: (coat) => void (this.trail.ground.coat = coat),
      resizeBrush: (step) => this.resizeBrush(step),
      highBridge: () => this.trail.high,
      raiseBridges: (on) => this.raiseBridges(on),
      pickPath: (kind) => this.pickPath(kind),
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
    if (this.hand.tool?.kind !== "path") this.hand.set({ kind: "path" });
    this.trail.cancel();
    this.trail.canal = false;
    this.trail.ground.tool = tool;
  }

  /** What the Terrain tab shows. */
  private groundShown() {
    const s = this.session!.state, rules = this.rules!, { ground } = this.trail;
    return { tool: this.hand.tool?.kind === "path" ? ground.tool : null, coat: ground.coat, size: ground.size(s, rules), max: brushMax(s, rules) };
  }

  private pickPath(kind: PathKind | "canal"): void {
    this.trail.ground.tool = null;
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

  private handButtons(): HandButton[] {
    const { hand } = this;
    if (!hand.tool) return [];
    const { ground } = this.trail;
    if (hand.tool.kind === "path" && ground.tool && this.session && this.rules) {
      const size = ground.size(this.session.state, this.rules), max = brushMax(this.session.state, this.rules);
      return [
        { id: "smaller", icon: "minus" as const, label: "Plus petit", key: "-", ...(size > 1 ? {} : { off: "la plus petite brosse" }), press: () => this.resizeBrush(-1) },
        { id: "bigger", icon: "plus" as const, label: `${GROUND_NAMES[ground.tool]} ${size} × ${size}`, key: "+", ...(size < max ? {} : { off: "cherche une brosse plus large" }), press: () => this.resizeBrush(1) },
        { id: "undo", icon: "undo" as const, label: "Annuler", key: "Ctrl Z", ...(hand.history.undoable ? {} : { off: "rien à annuler" }), press: () => hand.undo(false) },
        { id: "drop", icon: "close" as const, label: "Ranger", press: () => hand.set(null) },
      ];
    }
    return [
      ...(hand.tool.kind === "build" ? [{ id: "rotate", icon: "rotate" as const, label: "Tourner", key: "R", press: () => hand.rotate(false) }] : []),
      ...(hand.tool.kind === "path" ? this.wayButtons() : []),
      { id: "row", icon: "line", label: "En ligne", key: "Maj", on: hand.row, press: () => void (hand.row = !hand.row) },
      { id: "copy", icon: "copy", label: "Copier", on: hand.copying, press: () => void (hand.copying = !hand.copying) },
      { id: "undo", icon: "undo", label: "Annuler", key: "Ctrl Z", ...(hand.history.undoable ? {} : { off: "rien à annuler" }), press: () => hand.undo(false) },
      { id: "drop", icon: "close", label: "Ranger", press: () => hand.set(null) },
    ];
  }

  /** With a path or a canal in hand: how high its bridges are, and how wide the canal. */
  private wayButtons(): HandButton[] {
    const { trail } = this, s = this.session?.state, canal = this.rules?.settings.canal, no = s && this.rules ? highRefused(s, this.rules) : "";
    const next = CANAL_WIDTHS[(CANAL_WIDTHS.indexOf(trail.canalWidth) + 1) % CANAL_WIDTHS.length];
    return [
      { id: "high", icon: "bridge", label: trail.high ? "Pont haut" : "Pont bas", key: "U", on: trail.high, ...(no ? { off: no } : {}), press: () => this.raiseBridges(!trail.high) },
      ...(trail.canal ? [{ id: "width", icon: "canal" as const, label: `Largeur ${trail.canalWidth}`, on: trail.canalWidth > 1, ...(s && canal && s.age < canal.wideAge ? { off: `à partir de l'âge ${canal.wideAge}` } : {}), press: () => void (trail.canalWidth = next) }] : []),
    ];
  }

  /** Each frame, paused too: the take-off follows the rocket of the rules. */
  watchLaunch(): void {
    this.film.frame(this.session?.state ?? null, this.rules ?? null);
  }

  /** Each frame, after the controller: the work of the hands is seen on the body. */
  hands(): void {
    // the hand put away, or holding something else: the next path is a path again
    if (this.hand.tool?.kind !== "path") this.trail.ground.tool = null;
    const id = this.gather.working, site = id === null ? null : this.session?.state.placed.find((p) => p.id === id);
    if (site) (this.scene as SceneIso).act("build", 0.25, { x: site.x + 0.5, y: site.y + 0.5 });
  }
}
