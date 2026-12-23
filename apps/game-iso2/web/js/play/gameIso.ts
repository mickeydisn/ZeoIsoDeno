/// <reference lib="dom" />
/**
 * The game in the iso page: the play controller shared with the 3D (libs/web/gameUi/play/), with the iso world, the
 * screen of the page under the iso interface (js/ui/), and what this page adds: the buttons of the tool in hand.
 */
import { facing, rowPlaces, snap } from "../../../../../libs/engine/game/townLaying.ts";
import { kindRefused } from "../../../../../libs/engine/generator/map/townKind.ts";
import { openForTown, townAdvice } from "../../../../../libs/web/gameUi/map/townAdvice.ts";
import { STREET_UNLOCK, widen } from "../../../../../libs/engine/game/streetWidth.ts";
import type { PathKind } from "../../../../../libs/engine/game/types.ts";
import type { KeyedStore } from "../../../../../libs/web/gameUi/packedStore.ts";
import { PlayController } from "../../../../../libs/web/gameUi/play/controller.ts";
import { listenPlay } from "../../../../../libs/web/gameUi/play/input.ts";
import { readRules, readSounds } from "../../../../../libs/web/gameUi/play/loadPlay.ts";
import { isoRules } from "./isoRules.ts";
import { PageScreen } from "../../../../../libs/web/gameUi/play/pageScreen.ts";
import { RouteTool } from "../../../../../libs/web/gameUi/play/routeTool.ts";
import type { SceneClient } from "../../../../../iso-game/protocol/sceneClient.ts";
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

/** The streets of several tiles come with a later age: one tile until the iso page has their buttons. */
const ONE_TILE = { width: 1, grow: { on: true, set: () => {} }, show: () => {} };

export class GameIso extends PlayController {
  readonly client: SceneClient;
  private trail: RouteTool;
  isoHud: IsoHud | null = null;

  constructor({ scene, client, host, canvas, store, worldId, effects }: GameIsoParts) {
    let hud: IsoHud | null = null;
    const screen = new PageScreen(host, store, (host, rules, words, on, defs) => {
      hud = new IsoHud(host, rules, words, on);
      const windows = new IsoWindows(defs, hud.frames);
      hud.useWindows(windows);
      return { hud, windows, day: hud.day };
    });
    const route = new RouteTool(scene, { unlock: STREET_UNLOCK, widen, picker: ONE_TILE });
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
    this.trail = route;
    this.view.cold = (at) => scene.cold(at);
    // a path or a rail moves the earth under it; asked of the land shown, which changes with the game
    this.view.grade = route.earthworks = (kind, tiles, s) => scene.gradedLand.view.grade!(kind, tiles, s);
    this.view.plot = (cells, s, r) => scene.gradedLand.view.plot!(cells, s, r);
    this.view.town = (site, s) => scene.gradedLand.view.town!(site, s);
    listenPlay(canvas, this);
    // a town goes where the land suits its kind (forest among trees...): the Map window shows the good place
    townAdvice.check = (at, kind, s, rules) =>
      kindRefused(scene.gradedLand, at, kind, (p) => openForTown(s, rules, p), (p) => !scene.gradedLand.wetTile(p.x, p.y) && !scene.gradedLand.siteRefused(p, s));
    // a click on a town, with nothing in hand, opens its window: the map, as in the 3D
    canvas.addEventListener("pointerup", (e) => {
      const tile = this.aim.tile;
      if (e.button === 0 && !this.hand.tool && tile && scene.towns.at(tile.x, tile.y) !== null) screen.windows.toggle("map");
    });
    this.ready.then(() => {
      this.isoHud = hud;
      if (hud) hud.shell = this.shell(effects);
    });
  }

  /** What the interface can ask besides the handlers of the hud. */
  private shell(effects: NiceEffects): ShellHost {
    const { camera } = this.client;
    return {
      hand: () => this.handButtons(),
      pathKind: () => this.hand.tool?.kind === "path" ? this.trail.kindInHand : null,
      pickPath: (kind) => this.pickPath(kind),
      look: (x, y) => this.scene.camera.lookAt({ x: x + 0.5, y: y + 0.5 }, 600),
      zoom: (step) => camera.zoomBy(step > 0 ? 1.25 : 0.8),
      menu: () => globalThis.dispatchEvent(new Event("zeoiso-pause")),
      effects: { on: () => effects.on, toggle: () => effects.toggle() },
      keys: [[SWITCH_NAME, EFFECTS_LABEL]],
      // the creative tools paint a world of their own, not the land of the rules: they stay in their page
      create: () => {
        this.session?.save();
        location.href = "./create.html";
      },
    };
  }

  private pickPath(kind: PathKind): void {
    if (this.hand.tool?.kind !== "path") this.hand.pickPath();
    this.trail.pickKind(kind);
  }

  private handButtons(): HandButton[] {
    const { hand } = this;
    if (!hand.tool) return [];
    return [
      ...(hand.tool.kind === "build" ? [{ id: "rotate", icon: "rotate" as const, label: "Tourner", key: "R", press: () => hand.rotate(false) }] : []),
      { id: "row", icon: "line", label: "En ligne", key: "Maj", on: hand.row, press: () => void (hand.row = !hand.row) },
      { id: "copy", icon: "copy", label: "Copier", on: hand.copying, press: () => void (hand.copying = !hand.copying) },
      { id: "undo", icon: "undo", label: "Annuler", key: "Ctrl Z", ...(hand.history.undoable ? {} : { off: "rien à annuler" }), press: () => hand.undo(false) },
      { id: "drop", icon: "close", label: "Ranger", press: () => hand.set(null) },
    ];
  }

  /** Each frame, after the controller: the work of the hands is seen on the body. */
  hands(): void {
    const id = this.gather.working, site = id === null ? null : this.session?.state.placed.find((p) => p.id === id);
    if (site) (this.scene as SceneIso).act("build", 0.25, { x: site.x + 0.5, y: site.y + 0.5 });
  }
}
