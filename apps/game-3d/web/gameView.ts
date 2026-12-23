/// <reference lib="dom" />
/**
 * The game in the 3D page: it joins the rules (session.ts), the scene and the screen (hud.ts).
 *
 * - Entering the world on foot starts (or loads) the game of this world and puts the camera in the "top" view.
 * - Each frame: the clock ticks, the player's place is sent, the plant under the mouse is found and lit,
 *   and a held click makes one gesture at a time on it.
 * - The rules' events draw the rest: a plant sways and goes, a gain rises, a message shows.
 *
 * Its parts: aiming.ts (what is under the mouse), routeTool.ts (drawing paths), tips.ts (tooltips, reach),
 * guideSpot.ts (where the tutorial points), works.ts (what is built, drawn).
 */
import { gameStore, type KeyedStore } from "../../../libs/web/gameUi/packedStore.ts";
import { saveProblem } from "../../../libs/web/gameUi/start/saveProblem.ts";
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { fetchJson } from "../../../libs/web/http.ts";
import { clockOf, clockText, lightHour, sunText } from "@iso-engine/game/clock.ts";
import { freeSpot, GROUND_REFUSALS, type PlaceAction } from "@iso-engine/game/freeSpot.ts";
import { gesture } from "@iso-engine/game/tools.ts";
import type { BeastGame, Prey } from "./flocks.ts";
import { haulOf } from "@iso-engine/game/herds.ts";
import { checkRules, harvestRuleFor, nameOf, say } from "@iso-engine/game/rules.ts";
import { centerOf, tileKey } from "@iso-engine/game/graph.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { reduce } from "@iso-engine/game/state.ts";
import type { BuildConf, Action, GameEvent, GameState, Placed, Point, Rules, WorldView } from "@iso-engine/game/types.ts";
import type { ChunkWorld, PlantRef } from "@iso-game/3d/chunks.ts";
import { footprint, footprintSize } from "@iso-game/3d/placeable.ts";
import { isOre } from "@iso-game/3d/flora.ts";
import type { Mode, Scene3D } from "@iso-game/3d/scene.ts";
import { Sailor } from "./sailor.ts";
import { streetTiles } from "./streetSheet.ts";
import { facing, rowPlaces, snap } from "@iso-engine/game/townLaying.ts";
import { sortBag } from "../../../libs/web/gameUi/bagLogic.ts";
import { Hotbar, PATH } from "../../../libs/web/gameUi/hotbar.ts";
import { actionOf, DETAIL_KEYS, FIXED_KEYS, keyName, liveKeys } from "../../../libs/web/gameUi/settings.ts";
import { flowsNow } from "../../../libs/web/gameUi/flowsNow.ts";
import { keyText } from "../../../libs/web/gameUi/keyTexts.ts";
import { Hud } from "../../../libs/web/gameUi/hud.ts";
import { plantName } from "../../../libs/web/gameUi/names.ts";
import { PlantFx } from "./plantFx.ts";
import { GameSession } from "../../../libs/web/gameUi/session.ts";
import { freePanel } from "../../../libs/web/gameUi/freePanel.ts";
import { freeRules, freeStore, unlockAll } from "../../../libs/web/gameUi/freePlay.ts";
import { lineTiles } from "../../../libs/web/gameUi/trails.ts";
import { History, type Piece } from "../../../libs/web/gameUi/undo.ts";
import { alertsOf } from "../../../libs/web/gameUi/alerts.ts";
import { newCauses, sound } from "../../../libs/web/gameUi/sound.ts";
import { hasWindow } from "../../../libs/web/gameUi/machine.ts";
import { hasSettings, pasteSet } from "../../../libs/web/gameUi/build/copyConf.ts";
import { DetailView } from "./detailView.ts";
import { readLook } from "../../../libs/web/gameUi/start/heroLook.ts";
import type { NewGameChoice } from "../../../libs/web/gameUi/start/newGameScreen.ts";
import type { GameLands } from "../../../libs/web/gameUi/stage.ts";
import { worldLink } from "./worldLink.ts";
import { travelWindow } from "../../../libs/web/gameUi/travel/travelWindow.ts";
import { HOME, planetOf, rulesOn } from "@iso-engine/game/planets.ts";
import type { PlanetDef } from "@iso-engine/game/worldTypes.ts";
import { heroPortrait } from "./heroBody.ts";
import { HelpCard } from "../../../libs/web/gameUi/help/helpCards.ts";
import { Windows, type WindowHost } from "../../../libs/web/gameUi/dock/windows.ts";
import { GRADE_NAMES } from "@iso-engine/game/skills.ts";
import { showChoice } from "../../../libs/web/gameUi/choiceCard.ts";
import { hasExtras } from "../../../libs/web/gameUi/build/buildingExtras.ts";
import { plansWindow } from "../../../libs/web/gameUi/build/plansWindow.ts";
import { mapWindow } from "../../../libs/web/gameUi/map/mapWindow.ts";
import { MiniMap } from "../../../libs/web/gameUi/map/miniMap.ts";
import { bookWindow } from "../../../libs/web/gameUi/book/bookWindow.ts";
import { revealed } from "@iso-engine/game/fog.ts";
import { launchWindow } from "../../../libs/web/gameUi/launch/launchWindow.ts";
import { EndScreen } from "../../../libs/web/gameUi/launch/endScreen.ts";
import { AdviceCard } from "../../../libs/web/gameUi/build/adviceCard.ts";
import type { Suggestion } from "@iso-engine/game/assistant.ts";
import { DayStrip } from "../../../libs/web/gameUi/day/dayStrip.ts";
import { dayInfo } from "../../../libs/web/gameUi/day/dayText.ts";
import { substeps } from "../../../libs/web/gameUi/day/speed.ts";
import { TutorialView } from "../../../libs/web/gameUi/tutorialView.ts";
import { OutingView } from "../../../libs/web/gameUi/outingView.ts";
import { OutingScene } from "./outingScene.ts";
import { Feast } from "./feast.ts";
import { citizenTrade } from "@iso-engine/game/trades.ts";
import { TownView } from "./townView.ts";
import { VillageView } from "./villageView.ts";
import { SETTLERS, TOWN_RANKS } from "../../../libs/engine/game/townLife.ts";
import { QuarterSign } from "./quarterSign.ts";
import { quarterAt, type QuarterId, QUARTERS, shoreTiles } from "../../../libs/engine/game/quarters.ts";
import { rankBanner } from "../../../libs/web/gameUi/rankBanner.ts";
import { oneBox } from "../../../libs/web/gameUi/oneBox.ts";
import { startSpot } from "./startSpot.ts";
import { outingNow } from "@iso-engine/game/outings.ts";
import { settle } from "@iso-engine/game/parts.ts";
import { flyToBag } from "../../../libs/web/gameUi/flyReward.ts";
import { momentsOf } from "../../../libs/web/gameUi/moments.ts";
import { buildIconUrl } from "../../../libs/web/gameUi/buildIcons.ts";
import { iconUrl } from "../../../libs/web/gameUi/icons.ts";
import { type Aim, Aiming } from "./aiming.ts";
import { GuideSpot } from "./guideSpot.ts";
import { RouteTool } from "./routeTool.ts";
import { SoundScape } from "./soundScape.ts";
import { CLIMB, COUNTDOWN } from "@iso-game/3d/launch.ts";
import { Tips, siteText } from "./tips.ts";
import { afterPlace, type Help } from "../../../libs/web/gameUi/build/extend.ts";
import { setPhotoAge } from "./buildPhoto.ts";
import { cellsAt, modelOf, Works } from "./works.ts";
import { paceAt } from "@iso-engine/game/roads.ts";
import { Network } from "./network.ts";
import { boardTrain, type Cab, driveKey } from "./trainDriver.ts";
import { tileOf } from "@iso-engine/game/roads.ts";
import { cityWindow } from "../../../libs/web/gameUi/build/cityWindow.ts";
import { RANKS } from "../../../libs/engine/game/cityRules.ts";
import { cab, trainsWindow } from "../../../libs/web/gameUi/build/trainsWindow.ts";

const RULES_API = "/game-rules/api/state";

/** What the mouse does, when it does not harvest: place a building, or draw paths. */
type Tool = { kind: "build"; id: string; model: string } | { kind: "path" };

export class GameView {
  /** The life of the world in 3D (weather, lights, lines, vehicles, launch). */
  private network: Network | null = null;
  session: GameSession | null = null;
  /** The "Tout débloqué" mode (freePlay.ts), and the rules as read from the file. */
  free = false;
  private baseRules: Rules | null = null;
  private panel: ReturnType<typeof freePanel> | null = null;
  rules: Rules | null = null;
  private hud: Hud | null = null;
  readonly fx: PlantFx;
  private world: ChunkWorld;
  private canvas: HTMLCanvasElement;
  private ready: Promise<void>;
  private prev: Mode = "free";
  private holding = false;
  /** Gestures of the held click so far. */
  private row = 0;
  private holdT = 0;
  /** Tiles whose plants are shown taken now ("x,y"). */
  private applied = new Set<string>();
  private view: WorldView;
  readonly works: Works;
  private aiming: Aiming;
  private route: RouteTool;
  private tips: Tips;
  private guide: GuideSpot;
  private soundScape: SoundScape;
  private sailor: Sailor;
  private tool: Tool | null = null;
  /** "The same one next to it" (extend.ts). */
  private extending: Help = { from: null };
  tutorial: TutorialView | null = null;
  private outing: OutingView | null = null;
  private outingScene: OutingScene | null = null;
  private feast: Feast | null = null;
  private townView: TownView | null = null;
  private villageView: VillageView | null = null;
  private quarterSign: QuarterSign | null = null;
  private quarter: QuarterId | null = null;
  private turn = 0;
  readonly bodies = [{ id: "Astronaute", name: "Astronaute" }, { id: "Astronaute F", name: "Astronaute (femme)" }, { id: "Worker", name: "Ouvrier" }, { id: "Wizard", name: "Magicien" }];
  private chosen: NewGameChoice | null = null;
  readonly portrait = heroPortrait;
  readonly day = new DayStrip();
  readonly windows = new Windows([plansWindow, mapWindow, bookWindow, launchWindow, travelWindow, trainsWindow, cityWindow]);
  private ending = new EndScreen(() => this.windows.toggle("travel"));
  /** The page draws the land of a world (null: the first one). */
  onPlanet: (planet: PlanetDef | null, seed: number) => void = () => {};
  private shownPlanet: string = HOME;
  /** Every build of every world: the rules filter it; `this.rules` is what the screen shows. */
  private whole: Rules | null = null;
  private cards = new HelpCard();
  private mini = new MiniMap(() => this.windows.toggle("map"));
  private advice = new AdviceCard((a) => this.plan(a));
  /** What the next click on the ground places (a prefab, a saved plan). */
  private armed: ((x: number, y: number) => void) | null = null;
  /** La barre rapide du monde en cours, et l'historique des poses (Ctrl+Z). */
  private hotbar: Hotbar | null = null;
  private history = new History((a) => this.session?.dispatch(a) ?? []);
  /** Une série de poses en cours (clic tenu ou Maj) : les pièces posées, qui comptent pour un seul geste à annuler. */
  /** The free place shown when the one under the mouse is taken. */
  private beside: PlaceAction | null = null;
  private series: { pieces: Piece[]; last: Point; one: boolean; keep: boolean; moved: boolean } | null = null;
  /** The site the held click is building. */
  private working: number | null = null;
  private workT = 0;
  private flewAt = 0;
  private syncT = 0;
  private ghostKey = "";
  private ghostWhy = "";
  /** Tiles under a building or a path: their small plants are hidden. */
  private covered = new Set<string>();

  /** Given by the page: the dry ground nearest to a point of the map of this game. */
  dry?: (at: { x: number; y: number }) => { x: number; y: number };

  constructor(private scene: Scene3D, private host: HTMLElement, readonly worldId: () => string, private store: KeyedStore = gameStore()) {
    this.world = scene.world;
    this.soundScape = new SoundScape(sound, this.world);
    this.canvas = host.querySelector("canvas")!;
    this.fx = new PlantFx(this.world);
    this.works = new Works(scene);
    this.sailor = new Sailor(scene);
    this.aiming = new Aiming(scene, this.canvas);
    this.aiming.blocks = () => this.tool?.kind === "path" && this.session ? this.works.boxes(this.session.state.placed) : [];
    this.route = new RouteTool(this.works);
    this.guide = new GuideSpot(scene, this.canvas, this.aiming);
    scene.player.group.add(this.works.group);
    scene.player.solids = (x, z) => (this.session ? this.works.solidsNear(this.session.state, x, z) : { discs: this.world.trunksNear(x, z, 1.5), boxes: [] });
    this.view = {
      near: (x, y, radius) => {
        const out: { x: number; y: number; sheet: string; label: string; n?: number }[] = [];
        for (let ty = Math.floor(y - radius); ty <= Math.ceil(y + radius); ty++) {
          for (let tx = Math.floor(x - radius); tx <= Math.ceil(x + radius); tx++) {
            if (Math.hypot(tx - x, ty - y) > radius) continue;
            const p = this.world.plantAt(tx, ty, true);
            if (p) out.push({ x: tx, y: ty, sheet: p.sheet, label: p.label, n: isOre(p.label) ? this.world.oreAt(tx, ty) : undefined });
          }
        }
        return out;
      },
      blocked: (cells) => this.works.blocked(cells),
      // les cases d'eau : un chemin y devient un pont de rondins (la règle `path` le compte)
      water: (tiles) => tiles.filter((t) => this.works.groundOf([t])?.dry === false),
      amount: (x, y) => this.world.oreAt(x, y),
      // rule tiles are centred half a tile further in 3D
      navigable: (tiles) => tiles.filter((t) => this.world.wetTile(t.x, t.y)),
    };
    this.tips = new Tips(this.world, this.works, this.aiming, this.view);
    this.ready = this.loadRules();
    scene.onFrame = (dt) => this.frame(dt);
    this.listen();
  }

  /** Reads and checks the rules file; without it there is no game (the free view still works). */
  private async loadRules(): Promise<void> {
    try {
      const { game } = await fetchJson<{ game: string }>(RULES_API, { cache: "no-store" });
      const r = checkRules(JSON.parse(game));
      if (r.problems.length) console.warn("Game rules:", r.problems);
      this.rules = r.rules;
      this.baseRules = structuredClone(r.rules);
      // the first photos of the build menu compile their own shaders: done while the world loads, not at the first B
      for (const d of r.rules.builds) if ((d.age ?? 1) === 1) buildIconUrl(d);
      this.panel = freePanel(this.host, () => this.session, () => this.session && this.hud?.render(this.session.state));
      this.hud = new Hud(this.host, r.rules, (code, vars) => keyText(code, say(r.rules, code, vars), vars), {
        craft: (id, n) => this.act({ type: "craft", recipe: id, n }),
        sort: () => this.sortBag(),
        set: (id, set) => this.act({ type: "configure", id, set }),
        act: (a) => this.act(a),
        cancel: (i) => this.act({ type: "cancel", index: i }),
        newGame: () => this.newGame(),
        build: (id) => this.pickBuild(id),
        // pressed again with the path in hand: the next kind
        path: () => this.tool?.kind === "path" ? this.route.nextKind(this.rules!, this.session?.state.age ?? 1, this.session?.state.unlocks ?? []) : this.setTool({ kind: "path" }),
        research: (id) => this.act({ type: "research", unlock: id }),
        take: (id, item, n) => this.act({ type: "take", id, item, n }),
        deposit: (id, item, n) => this.act({ type: "deposit", id, item, n }),
        goTo: (id) => this.goTo(id),
        slot: (i) => this.useSlot(i),
        clearSlot: (i) => this.hotbar?.clear(i),
      });
      this.tutorial = new TutorialView(r.rules, (code, vars) => keyText(code, say(r.rules, code, vars), vars), this.store, {
        go: (t) => this.goToThing(t),
        visit: (n) => this.session?.dispatch({ type: "visit", n }),
      });
      this.route.onNeedBridge = () => this.session && this.tutorial?.wantBridge(this.session.state.seed);
      this.outing = new OutingView(() => {
        const o = this.session && this.rules && outingNow(this.session.state, this.rules, this.view), k = this.world.tileShift / 2;
        if (o) this.lookAt(o.at.x + k + 0.5, o.at.y + k + 0.5);
      });
      this.hud.root.append(this.outing.root, this.tutorial.root, this.tutorial.arrow, this.day.root, this.windows.root, this.advice.root, this.mini.root, this.ending.root, this.cards.root);
      window.addEventListener("keydown", (e) => {
        if (this.prev !== "player" || e.repeat || e.ctrlKey || (e.target as HTMLElement).closest?.("input, select, textarea")) return;
        if (this.windows.key(e)) e.preventDefault(), sound.play("menu");
      });
    } catch (e) {
      console.warn("Game rules not loaded: no game.", e);
    }
  }

  /** What the player aims at now. */
  get aim(): Aim {
    return this.aiming.now;
  }

  // ---------- the game of a world ----------

  /** The scene changed mode: entering on foot starts the game, leaving puts it away. */
  onMode(mode: Mode): void {
    const was = this.prev;
    this.prev = mode;
    this.host.classList.toggle("jeu", mode !== "free" && !!this.hud);
    this.panel?.show(this.free && mode !== "free");
    if (mode === "free") {
      this.session?.save();
      sound.ambient(false);
      this.hud?.show(false);
      this.holding = false;
      this.setTool(null);
    } else if (was === "free") void this.enter();
    else this.hud?.show(mode === "player");
    // from high up (satellite): only the wind is heard
    if (mode === "satellite") sound.setMachines({}), sound.setPlace({ forest: 0, water: 0, village: 0, height: 1 });
  }

  private async enter(): Promise<void> {
    await this.ready;
    if (!this.rules || !this.hud || this.prev === "free") return;
    // past the title screen: the sounds are computed in their own thread
    void fetch("/game-3d/api/music").then((r) => r.ok ? r.json() : { files: {} }).then((m) => sound.setRecorded(m.files)).catch(() => {});
    void sound.bank.load("/game-3d/api/sounds", () => new Worker(new URL("./soundWorker.ts", import.meta.url), { type: "module" }));
    const id = this.worldId();
    if (this.session?.worldId !== id) {
      this.session?.save();
      const pos = this.scene.player.pos;
      this.session = new GameSession(this.whole ??= structuredClone(this.rules), id, this.free ? freeStore(this.store) : this.store, this.view, { start: startSpot({ x: pos.x, y: pos.z }, this.view), wreck: true });
      this.session.onEvents = (events, action) => this.events(events, action);
      if (this.dry) settle(this.session.state, this.session.rules, this.dry);
      this.session.onTrouble = (trouble) => saveProblem(trouble, this.session!);
      this.showPlanet();
      if (this.free) unlockAll(this.session);
      else if (this.chosen) this.session.dispatch({ type: "difficulty", id: this.chosen.difficulty });
      if (this.chosen?.calm) this.session.dispatch({ type: "calm", on: true });
      if (!this.free && this.chosen?.skill) this.session.dispatch({ type: "skill", id: this.chosen.skill });
      this.chosen = null;
    }
    const s = this.session;
    const look = readLook(this.store, id);
    worldLink(this.scene).hero(look.species, look.suit, look.accent);
    if (this.hotbar?.worldId !== id) {
      this.hotbar = new Hotbar(this.free ? freeStore(this.store) : this.store, id);
      this.history.clear();
    }
    this.hud.setHotbar(this.hotbar);
    // the camera of the game, and the player where the game left it
    this.scene.player.setView("top");
    if (s.state.player) {
      const k = this.world.tileShift / 2;
      // aboard: the boat first, or the player would be put ashore
      this.sailor.update(s.state);
      this.scene.player.spawn(s.state.player.x + k, s.state.player.y + k);
    }
    this.syncTaken();
    this.syncWorks(0, true);
    this.host.classList.add("jeu");
    this.hud.show(this.prev === "player");
    this.panel?.show(this.free);
    this.hud.render(s.state);
  }

  /** The world was made again (another map or seed): the game of the old one is put away. */
  worldChanged(): void {
    if (!this.session || this.session.worldId === this.worldId()) return; // the same game goes on in a new drawing
    this.session.save();
    this.session = null;
    this.shownPlanet = HOME;
    this.applied.clear();
    this.covered.clear();
    this.world.taken.clear();
    this.hotbar = null;
    this.history.clear();
    this.setTool(null);
    this.works.clear();
  }

  // ---------- building ----------

  private setTool(t: Tool | null): void {
    this.tool = t;
    this.extending.from = null;
    this.route.cancel();
    this.ghostKey = "";
    this.beside = null;
    this.works.ghost(null);
    this.quarterSign?.show(null);
    this.hud?.setTool(t ? (t.kind === "path" ? "path" : t.id) : null);
  }

  private pickBuild(id: string, model?: string | null): void {
    const def = this.rules?.builds.find((b) => b.id === id);
    model ??= def && modelOf(def, this.session?.state.nextId, this.session?.state.age);
    if (!model) return;
    this.setTool({ kind: "build", id, model });
    this.hotbar?.put(id); // un bâtiment choisi se range seul dans la première case libre
    this.hud?.setHotbar(this.hotbar);
  }

  /** Ce que la main tient : l'id du bâtiment, "path", ou rien. */
  private inHand(): string | null {
    return this.tool ? (this.tool.kind === "path" ? PATH : this.tool.id) : null;
  }

  /** Touche 1 à 9 ou clic sur une case : prendre son contenu en main (le reprendre le lâche). Case vide : y ranger l'outil en main. */
  private useSlot(i: number, store = false): void {
    const bar = this.hotbar, hand = this.inHand();
    if (!bar || !this.hud || !this.rules) return;
    const v = bar.slots[i];
    if (store || !v) {
      if (!hand) return this.hud.message(say(this.rules, "ui_slot_empty", { n: i + 1 }), "info");
      bar.set(i, hand);
      this.hud.setHotbar(bar);
      return this.hud.message(say(this.rules, "ui_slot_stored", { n: i + 1 }), "good");
    }
    if (v === hand) return this.setTool(null);
    if (v === PATH) this.setTool({ kind: "path" });
    else this.pickBuild(v);
  }

  /** Pipette : sur un bâtiment, prend le même en main avec la même rotation ; sur un sentier, le sentier ; dans le vide, lâche. */
  private pipette(): void {
    const s = this.session, rules = this.rules, p = this.hovered(), tile = this.aim.tile;
    if (!s || !rules) return;
    const def = p && rules.builds.find((b) => b.id === p.build);
    if (p && def) {
      this.turn = p.r;
      this.pickBuild(def.id, modelOf(def, p.id, s.state.age));
    } else if (tile && s.state.paths[tileKey(tile.x, tile.y)]) {
      this.route.pick(s.state.paths[tileKey(tile.x, tile.y)]);
      this.setTool({ kind: "path" });
    }
    else this.setTool(null);
  }

  /** The settings copied from a building, to be pasted on others. */
  private copied: BuildConf | null = null;
  private readonly detail = new DetailView();

  private copyConf(paste: boolean): void {
    const rules = this.rules, p = this.hovered(), def = p && rules?.builds.find((b) => b.id === p.build);
    if (!rules) return;
    if (!p || !def || !hasSettings(def)) return this.hud?.message("Vise un bâtiment avec des réglages.", "info");
    if (!paste) {
      this.copied = structuredClone(p.conf ?? {});
      return this.hud?.message(`Réglages copiés : ${def.name}`, "info");
    }
    const set = this.copied && pasteSet(this.copied, def);
    if (!set) return this.hud?.message("Rien à coller : copie d'abord.", "info");
    this.act({ type: "configure", id: p.id, set });
    this.detail.blink(p.id);
  }

  /** Where a building is on the screen (the detail view). */
  private screenOf(p: Placed): { x: number; y: number } | null {
    const k = this.world.tileShift / 2, mid = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length + 0.5 + k;
    const x = mid(p.cells.map((c) => c.x)), z = mid(p.cells.map((c) => c.y)), camera = this.scene.camera, box = document.querySelector("canvas")!.getBoundingClientRect();
    const v = camera.position.clone().set(x, (this.world.groundAt(x, z)?.y ?? 0) + 1.2, z).project(camera);
    return v.z > 1 ? null : { x: box.left + (v.x + 1) / 2 * box.width, y: box.top + (1 - v.y) / 2 * box.height };
  }

  /** "The same one next to it": takes the building under the mouse in hand; the path to it is drawn once placed. */
  private extend(): void {
    const p = this.hovered();
    if (!p) return this.hud?.message(say(this.rules!, "ui_extend_none"), "info");
    this.pipette();
    if (this.tool?.kind !== "build") return;
    this.extending.from = p.id;
    this.hud?.message(say(this.rules!, "ui_extend"), "info");
  }

  /** Une pose du joueur : le moteur répond, et la pièce posée est rendue (null : refusée). */
  private place(a: Extract<Action, { type: "place" }>): Piece | null {
    const e = this.session?.dispatch(a).find((x) => x.type === "placed");
    if (e?.type !== "placed") return null;
    afterPlace(this.extending, this.session!, this.rules!, this.view, e.id, (text) => this.hud?.message(text, "info"));
    return { id: e.id, build: a.build, x: a.x, y: a.y, r: a.r ?? this.turn, cells: a.cells ?? [] };
  }

  /** Fin d'un geste de pose : tout ce qui a été posé s'annule d'un coup ; la main est vidée sauf si on a tenu Maj ou tiré une ligne. */
  private endSeries(): void {
    const s = this.series;
    if (!s) return;
    this.series = null;
    this.history.record({ kind: "made", pieces: s.pieces });
    if (!s.keep && !s.moved) this.setTool(null);
  }

  /** Ctrl+Z (rien à refaire : false) ou Ctrl+Y. */
  private undo(redo: boolean): void {
    if (!this.hud || !this.rules) return;
    const o = redo ? this.history.redo() : this.history.undo();
    if (o.refused) this.hud.message(o.refused, "bad");
    else if (!o.done) this.hud.message(say(this.rules, redo ? "ui_nothing_redo" : "ui_nothing_undo"), "info");
    else this.hud.message(say(this.rules, redo ? "ui_redone" : "ui_undone"), "good");
  }

  /** Draws what the state holds; the small plants under buildings and paths are hidden. */
  private syncWorks(dt: number, now = false): void {
    const s = this.session?.state;
    if (!s || !this.rules) return;
    this.syncT += dt;
    if (!now && this.syncT < 0.25) return;
    this.syncT = 0;
    this.works.sync(s, this.rules);
    const want = new Set(Object.keys(s.paths));
    for (const p of s.placed) for (const c of p.cells) want.add(tileKey(c.x, c.y));
    const xy = (k: string) => k.split(",").map(Number) as [number, number];
    // a shrub stands on the corner of its tile: the ones on the far corners lean over what was built
    for (const k of [...want]) {
      const [x, y] = xy(k);
      for (const [ax, ay] of [[x + 1, y], [x, y + 1], [x + 1, y + 1]]) if (isShrub(this.world.plantAt(ax, ay))) want.add(tileKey(ax, ay));
    }
    // the slabs of ore beside a paved street spread over its pavement
    for (const k of streetTiles(s)) {
      const [x, y] = xy(k);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (isOre(this.world.plantAt(x + dx, y + dy)?.label ?? "")) want.add(tileKey(x + dx, y + dy));
    }
    // nor any tree inside the houses of the second towns
    for (const k of this.townView?.covered ?? []) want.add(k);
    for (const k of this.villageView?.covered ?? []) want.add(k);
    for (const k of [...this.covered]) {
      if (want.has(k)) continue;
      this.covered.delete(k);
      if (!(k in s.harvested)) this.fx.grow(...xy(k));
    }
    for (const k of want) {
      if (this.covered.has(k)) continue;
      const [x, y] = xy(k), p = this.world.plantAt(x, y);
      this.covered.add(k);
      this.fx.hide(x, y, true);
    }
  }

  /** The building whose tiles are under the mouse. */
  private hovered(): Placed | null {
    const t = this.aim.tile, s = this.session?.state;
    return (t && s?.placed.find((p) => p.cells.some((c) => c.x === t.x && c.y === t.y))) || null;
  }

  /** The nearest site the player can work on from here. */
  private site(): Placed | null {
    const s = this.session?.state, me = s?.player;
    if (!s || !me || !this.rules) return null;
    let best: Placed | null = null, bestD = this.rules.settings.workReach + 1;
    for (const p of s.placed) {
      if (p.built) continue;
      const c = centerOf(p), d = Math.hypot(c.x - me.x, c.y - me.y);
      if (d <= bestD) best = p, bestD = d;
    }
    return best;
  }

  /** The site `id`, when the player can work on it from here. */
  private reachable(id: number): Placed | null {
    const s = this.session?.state, me = s?.player;
    const p = s?.placed.find((x) => x.id === id);
    if (!me || !p || p.built || !this.rules) return null;
    const c = centerOf(p);
    return Math.hypot(c.x - me.x, c.y - me.y) <= this.rules.settings.workReach + 1 ? p : null;
  }

  /** Un clic sur une alerte : la caméra va voir le bâtiment. */
  private goTo(id: number): void {
    const p = this.session?.state.placed.find((x) => x.id === id);
    if (!p) return;
    const c = centerOf(p);
    this.lookAt(c.x + 0.5, c.y + 0.5); // le milieu des cases
  }

  /** A click on the "to do" line: the building, or the nearest tree or rock that gives the item. */
  private goToThing(t: { place?: number; item?: string; research?: string }): void {
    // the researches belong to the menus (menus.ts), which listen for this
    if (t.research && t.place === undefined && !t.item) return void globalThis.dispatchEvent(new Event("zeoiso-research"));
    if (t.place !== undefined) return this.goTo(t.place);
    const at = t.item && this.session && this.rules ? this.guide.spotOf(t.item, this.session.state, this.rules, this.view) : null;
    if (at) this.lookAt(at.x, at.y);
  }

  private lookAt(x: number, z: number, seconds?: number): void {
    this.scene.player.top.look(new THREE.Vector3(x, (this.world.groundAt(x, z)?.y ?? 0) + 0.4, z), seconds);
  }

  /** What the mouse or the look points at, asked now. */
  private aimNow(me: Point, rules: Rules, state: GameState): void {
    this.aiming.find(me, rules.settings.harvestReach + Math.max(0, ...rules.items.map((i) => state.tools.includes(i.id) && i.use?.family !== "hammer" ? i.use?.reach ?? 0 : 0)));
  }

  private aimAgain(): void {
    const pl = this.scene.player, k = this.world.tileShift / 2;
    if (this.session && this.rules) this.aimNow({ x: pl.pos.x - k, y: pl.pos.z - k }, this.rules, this.session.state);
  }

  /** The action that places the chosen building where the mouse is. */
  private placing(): Extract<Action, { type: "place" }> | null {
    const t = this.tool, at = this.aim.point;
    if (t?.kind !== "build" || !at) return null;
    let cells = cellsAt(t.model, at);
    // a home or a block of the town slides against the path beside it
    const paths = this.session?.state.paths;
    const home = this.rules?.builds.find((b) => b.id === t.id)?.role === "house" || t.model.startsWith("immeuble");
    if (home && paths) {
      const [dx, dy] = snap(cells, (x, y) => !!paths[tileKey(x, y)]);
      cells = cells.map((c) => ({ x: c.x + dx, y: c.y + dy }));
    }
    const r = this.turnFor(t.model, cells, home);
    // a long cabin turned to a side path takes its tiles the other way
    if (r !== this.turn) cells = footprint(t.model, { x: cells[0].x, y: cells[0].y, r });
    return { type: "place", build: t.id, x: cells[0].x, y: cells[0].y, r, cells };
  }

  /** A home turns its front to the path beside it by itself, as long as the player has not turned it. */
  private turnFor(model: string, cells: Point[], home: boolean): number {
    const paths = this.session?.state.paths;
    if (this.turn || !home || !paths) return this.turn;
    return facing(cells, (x, y) => !!paths[tileKey(x, y)], model === "immeuble_coin") ?? this.turn;
  }

  /** Homes and street things: a held click dragged along sets them side by side. */
  private layRow(rules: Rules, sr: { pieces: Piece[]; last: Point; moved: boolean }, t: { id: string; model: string }): void {
    const def = rules.builds.find((b) => b.id === t.id), here = this.placing();
    if (!here || (def?.role !== "house" && def?.role !== "decor")) return;
    const { w, h } = footprintSize(t.model), from = sr.pieces[sr.pieces.length - 1];
    for (const c of rowPlaces(from, here, w, h)) {
      const r = this.turnFor(t.model, footprint(t.model, c), def.role === "house" || t.model.startsWith("immeuble"));
      const cells = footprint(t.model, { ...c, r });
      const piece = this.place({ type: "place", build: t.id, x: c.x, y: c.y, r, cells });
      if (!piece) return; // taken, or nothing left to pay with: the refusal says which
      sr.pieces.push(piece);
      sr.moved = true;
    }
  }

  /** Each frame with a tool in hand: the ghost and why it is refused, or the path being drawn. */
  private useTool(rules: Rules, s: GameSession, hud: Hud): void {
    const t = this.tool!, { x: mx, y: my } = this.aiming.at;
    if (t.kind === "path") return this.route.update(rules, s, hud, this.aim.tile, mx, my);
    const sr = this.series;
    if (sr?.one && this.aim.tile && (this.aim.tile.x !== sr.last.x || this.aim.tile.y !== sr.last.y)) {
      // la ligne : chaque case entre la dernière et la souris reçoit un bâtiment
      for (const c of lineTiles(sr.last, this.aim.tile).slice(1)) {
        const piece = this.place({ type: "place", build: t.id, x: c.x, y: c.y, r: this.turn, cells: [c] });
        if (piece) sr.pieces.push(piece);
      }
      sr.last = this.aim.tile;
      sr.moved = true;
    }
    if (sr && !sr.one && this.aim.tile) this.layRow(rules, sr, t);
    const a = this.placing();
    if (!a) {
      this.works.ghost(null);
      return hud.tip(null);
    }
    // the rules are asked again when the ghost moves, or the bag or the player's place changes
    const key = JSON.stringify([a, !!sr, s.state.inventory, s.state.placed.length, Math.round((s.state.player?.x ?? 0) * 2), Math.round((s.state.player?.y ?? 0) * 2)]);
    if (key !== this.ghostKey) {
      this.ghostKey = key;
      const no = reduce(s.state, a, rules, this.view).events.find((e) => e.type === "refused");
      // the ground says no: the ghost goes to the nearest free place, and a click builds there (not while a row is dragged)
      this.beside = !sr && no?.type === "refused" && GROUND_REFUSALS.includes(no.reason) ? freeSpot(s.state, rules, a, this.view) : null;
      this.ghostWhy = no?.type === "refused" && !this.beside ? no.text : "";
      this.works.ghost(t.model, this.beside?.cells ?? a.cells, a.r, !this.ghostWhy);
      // a home shows the quarter it would be in
      const at = rules.builds.find((b) => b.id === t.id)?.houses ? a.cells?.[0] : undefined;
      const shore = !!at && !!this.view.water?.(shoreTiles(at)).length;
      this.quarter = at ? quarterAt(s.state, a.cells!, undefined, shore) : null;
      if (!this.quarterSign) this.works.group.add((this.quarterSign = new QuarterSign((x, z) => this.world.groundAt(x, z)?.y ?? 0)).group);
      this.quarterSign.show(this.quarter, at);
    }
    const def = rules.builds.find((b) => b.id === t.id)!;
    hud.tip({ name: def.name, gives: this.ghostWhy || say(rules, this.beside ? "ui_place_near" : "ui_place_ok"), hint: this.quarter ? `${QUARTERS[this.quarter].name} : ${QUARTERS[this.quarter].gives}` : "", far: !!this.ghostWhy, item: null, more: this.tips.showReach(s.state, rules, def, a.cells ?? []) }, mx, my);
  }

  /** E held near a site: the work goes on; its bar is the ring at the mouse. */
  private trainCab(): Cab {
    return {
      state: this.session!.state,
      act: (a) => void this.act(a),
      heads: this.network?.trains.heads ?? new Map(),
      player: this.scene.player,
      say: (text) => this.hud?.message(text, "info"),
    };
  }

  /** A driven train carries the player, and the camera with him. */
  private ride(): void {
    const head = cab.driving === null ? undefined : this.network?.trains.heads.get(cab.driving);
    if (head) this.scene.player.spawn(head.x, head.z);
  }

  private build(dt: number, s: GameSession): void {
    const p = this.working === null ? null : this.reachable(this.working);
    if (!p) {
      this.working = null;
      return;
    }
    this.workT += dt;
    if (this.workT < 0.1) return;
    s.dispatch({ type: "work", id: p.id, dt: this.workT });
    this.workT = 0;
  }

  /** A click on it opens its window. */
  private windowOf(p: Placed): boolean {
    return hasWindow(this.rules!.builds.find((b) => b.id === p.build)) || hasExtras(this.rules!, p.build);
  }

  /** Ctrl + click: all that the building takes goes in and what it made comes out; with the right button a reserve is emptied. */
  private swap(p: Placed, out: boolean): void {
    const s = this.session!, def = this.rules!.builds.find((b) => b.id === p.build);
    const has = (item: string) => count(s.state.inventory, item);
    if (def?.workshop) {
      for (const o of [...p.store]) this.act({ type: "take", id: p.id, item: o.id, n: o.n });
      for (const i of def.workshop.in) if (has(i.id) && (p.input.find((x) => x.id === i.id)?.n ?? 0) < def.workshop.inCap) this.act({ type: "deposit", id: p.id, item: i.id, n: has(i.id) });
    } else if (def?.role === "depot" && out) { for (const o of [...p.store]) this.act({ type: "take", id: p.id, item: o.id, n: o.n }); }
    else if (def?.role === "depot") { for (const id of new Set(s.state.inventory.slots.map((x) => x.id))) this.act({ type: "deposit", id: p.id, item: id, n: has(id) }); }
  }

  private down(button: number, shift = false, ctrl = false): void {
    const s = this.session, tile = this.aim.tile;
    if (!s) return;
    if (this.armed) {
      const place = this.armed;
      this.armed = null;
      if (button === 0 && tile) place(tile.x, tile.y);
      else this.hud?.message("");
      return;
    }
    if (this.tool?.kind === "path") {
      this.route.start(button, tile);
    } else if (this.tool) {
      if (button === 2) return this.setTool(null);
      const beside = this.beside, a = beside ?? this.placing(), piece = a && this.place(a);
      // set beside the mouse: no row starts from there
      if (!a || !piece || beside || this.tool.kind !== "build") return;
      // une seule case : tenir le clic et glisser pose une ligne ; Maj garde la main pleine
      const one = (({ w, h }) => w === 1 && h === 1)(footprintSize(this.tool.model));
      this.series = { pieces: [piece], last: a.cells![0], one, keep: shift, moved: false };
    } else {
      const p = this.scene.player.view === "top" ? this.hovered() : null;
      if (ctrl && p?.built && this.windowOf(p)) this.swap(p, button === 2);
      else if (button === 2 && p) {
        const piece: Piece = { id: p.id, build: p.build, x: p.x, y: p.y, r: p.r, cells: p.cells.map((c) => ({ ...c })) };
        if (s.dispatch({ type: "dismantle", id: p.id }).some((e) => e.type === "dismantled")) this.history.record({ kind: "taken", pieces: [piece] });
      }
      else if (button === 0 && p?.built && this.windowOf(p)) this.hud?.openDepot(p.id);
      else if (button === 0) {
        // a held click builds the site under the mouse (on foot: the one at hand), else harvests
        const site = p ?? (this.scene.player.view === "top" || this.aim.plant ? null : this.site());
        if (site) this.working = site.id;
        else this.holding = true;
      }
    }
  }

  /** The plants shown taken are the state's `harvested`; the ones that differ are hidden or grown. */
  private syncTaken(): void {
    const want = new Set(Object.keys(this.session!.state.harvested));
    for (const k of [...this.applied]) {
      if (want.has(k)) continue;
      this.applied.delete(k);
      const [x, y] = k.split(",").map(Number);
      this.fx.grow(x, y);
    }
    for (const k of want) {
      if (this.applied.has(k)) continue;
      this.applied.add(k);
      const [x, y] = k.split(",").map(Number);
      this.fx.hide(x, y, true);
    }
  }

  /** For the menus: closes the windows of the game; false when none was open. */
  closeTop(): boolean {
    if (this.armed) return !(this.armed = null);
    return this.windows.close() || (this.hud?.closeTop() ?? false);
  }

  /** Pour les menus : un outil (bâtir, sentier) est en main. */
  get hasTool(): boolean {
    return !!this.tool;
  }

  /** What the windows of the later systems see and may ask. */
  private windowHost(): WindowHost {
    return {
      tool: (kind) => {
        this.windows.close();
        this.route.pick(tileOf(kind));
        this.setTool({ kind: "path" });
      },
      ghost: (build, x, y) => void this.plan({ why: "suggest_beds", build, x, y }),
      rules: this.rules!,
      state: this.session!.state,
      view: this.view,
      act: (a) => {
        const no = this.session?.dispatch(a).find((e) => e.type === "refused");
        const text = no?.type === "refused" ? no.text : "";
        this.windows.say(text);
        if (text) this.hud?.message(text, "bad");
        return text;
      },
      arm: (label, place) => {
        this.windows.close();
        this.setTool(null);
        this.armed = place;
        this.hud?.message(`${label} : clique sur le sol (clic droit pour annuler).`, "info");
      },
      look: (x, y) => {
        const k = this.world.tileShift / 2;
        this.windows.close();
        // asked from a window ("Y aller"): the camera stays there until the player walks
        this.lookAt(x + k + 0.5, y + k + 0.5, 600);
      },
    };
  }

  /** The assistant's advice, laid as a ghost site. */
  private plan(a: Suggestion): string {
    const host = this.windowHost();
    if (a.prefab) return host.act({ type: "prefab", id: a.prefab, x: a.x, y: a.y });
    const def = this.rules!.builds.find((b) => b.id === a.build);
    const model = def && modelOf(def, 0, this.session?.state.age);
    if (!model) return "";
    return host.act({ type: "place", build: a.build!, x: a.x, y: a.y, r: 0, cells: cellsAt(model, { x: a.x + 0.5, z: a.y + 0.5 }), plan: true });
  }

  /** The world being played: its rules in the menus, its land in the scene. */
  private showPlanet(): void {
    const s = this.session?.state;
    if (!s || !this.whole || !this.rules) return;
    const planet = planetOf(s);
    Object.assign(this.rules, rulesOn(this.whole, planet));
    if (planet === this.shownPlanet) return;
    this.shownPlanet = planet;
    this.applied.clear();
    this.covered.clear();
    this.world.taken.clear();
    this.works.clear();
    this.setTool(null);
    this.onPlanet(this.whole.planets?.find((p) => p.id === planet) ?? null, s.seed);
    if (s.player) {
      const k = this.world.tileShift / 2;
      this.scene.player.spawn(s.player.x + k, s.player.y + k);
    }
    this.syncTaken();
    this.syncWorks(0, true);
    this.hud?.render(s);
  }

  /** The lands of the games (main.ts gives them). */
  lands?: GameLands;

  /** Another land is drawn under the game: the game shown is put away, and nothing of its world is kept. */
  landChanged(): void {
    this.forget();
    this.hotbar = null;
    this.shownPlanet = HOME;
  }

  /** For the menus: the choices of the next new game, applied when it starts. */
  prepare(choice: NewGameChoice): void {
    this.chosen = choice;
  }

  /** For the menus: goes to the normal games or to the free ones (the game shown is put away first). */
  setFree(free: boolean): void {
    if (free === this.free || !this.rules || !this.baseRules) return;
    this.forget();
    this.hotbar = null;
    this.free = free;
    this.whole = null;
    // the same object, so that the screen's parts that hold it see the new values
    Object.assign(this.rules, free ? freeRules(this.baseRules) : structuredClone(this.baseRules));
    // a build with no model could not be placed: it borrows the wood pile, in this mode only
    if (free) for (const b of this.rules.builds) if (!modelOf(b)) b.building = "woodpile";
    if (this.tutorial) this.tutorial.root.hidden = this.tutorial.arrow.hidden = free;
    this.panel?.show(false);
  }

  /** Pour les menus : met la partie de côté sans la perdre (retour au titre) ; la suivante repart de zéro. */
  forget(): void {
    this.session?.save();
    this.session = null;
    this.history.clear();
    this.heard = null;
    sound.ambient(false);
    this.applied.clear();
    this.covered.clear();
    this.world.taken.clear();
    this.setTool(null);
    this.works.clear();
  }

  newGame(): void {
    const s = this.session;
    if (!s) return;
    const pos = this.scene.player.pos;
    this.heard = null;
    s.restart({ start: { x: pos.x - this.world.tileShift / 2, y: pos.z - this.world.tileShift / 2 }, wreck: true });
    this.setTool(null);
    this.history.clear();
    this.works.clear();
    if (this.free) unlockAll(s);
    this.syncTaken();
    this.syncWorks(0, true);
    this.hud?.closePanel();
    this.hud?.render(s.state);
    this.hud?.message("");
  }

  /** Bouton « Ranger » : le sac est trié (piles réunies, ordre des règles). Rien ne change au jeu, seulement l'ordre des cases. */
  private sortBag(): void {
    const s = this.session;
    if (!s || !this.rules) return;
    s.state.inventory = sortBag(s.state.inventory, this.rules);
    sound.play("sort");
    s.save();
    this.hud?.render(s.state);
  }

  /** The player asks something of the rules. */
  private act(a: Action): GameEvent[] {
    return this.session?.dispatch(a) ?? [];
  }

  /** What the rules answered: the page draws it. */
  private events(events: GameEvent[], _action: Action): void {
    const hud = this.hud;
    if (!hud || !this.session || !this.rules) return;
    sound.events(events, this.rules);
    for (const e of events) {
      if (e.type === "linkCut") hud.message("Un pont barre la route du bateau : la liaison est arrêtée.", "info");
      if (e.type === "linkOpen") hud.message("La voie est libre : le bateau repart.", "good");
    }
    if (events.some((e) => e.type === "launching")) sound.liftoff(COUNTDOWN, CLIMB);
    this.network?.events(events, this.session.state, this.rules);
    if (events.some((e) => e.type === "travelled")) {
      this.windows.close();
      this.showPlanet();
    }
    for (const e of events) {
      switch (e.type) {
        case "found":
          this.hud?.message(say(this.rules!, "ui_found", { item: this.rules!.items.find((i) => i.id === e.item)?.name ?? e.item }), "info");
          break;
        case "gesture":
          this.fx.shake(e.x, e.y);
          if (e.done) {
            this.applied.add(`${e.x},${e.y}`);
            this.fx.hide(e.x, e.y);
          }
          break;
        case "regrown":
          for (const t of e.tiles) {
            this.applied.delete(`${t.x},${t.y}`);
            if (!this.covered.has(`${t.x},${t.y}`)) this.fx.grow(t.x, t.y);
          }
          break;
        case "plantTaken":
          if (e.done) {
            this.applied.add(`${e.x},${e.y}`);
            this.fx.hide(e.x, e.y);
          } else this.fx.shake(e.x, e.y);
          break;
        case "built":
          hud.message(say(this.rules, "ui_built", { build: this.rules.builds.find((b) => b.id === e.build)?.name ?? "" }), "good");
          break;
        case "wolvesNear":
          hud.message(say(this.rules, "ui_wolves_near"), "bad");
          break;
        case "wolvesCame":
          hud.message(say(this.rules, e.lost ? "ui_wolves_took" : "ui_wolves_away"), e.lost ? "bad" : "good");
          break;
        case "beastBorn":
          hud.message(say(this.rules, "ui_beast_born"), "good");
          break;
        case "citizenArrived":
          hud.message(say(this.rules, "ui_new_citizen", { name: this.session.state.citizens.find((z) => z.id === e.id)?.name ?? "" }), "good");
          break;
        case "gain":
          hud.gain(e.item, e.n);
          this.flyFromMouse(e.item);
          break;
        case "refused":
          if (e.reason !== "gesture_busy") hud.message(e.text, "bad");
          break;
        case "crafted":
          hud.message(say(this.rules, "ui_crafted", { item: nameOf(this.rules, e.item) }), "good");
          break;
        case "objectiveDone": {
          const o = this.rules.objectives.find((x) => x.id === e.id);
          // what was done, not how to do it
          if (!o) break;
          // the first steps have a short title; the others are cut before how to do them
          const short = say(this.rules, `tuto_${o.id.replace(/^m_/, "")}`);
          hud.celebrate(short.startsWith("tuto_") ? o.text.split(" : ")[0] : short, "Fait !");
          break;
        }
        case "byproductNear":
          hud.message(say(this.rules, "byproduct_near", { item: nameOf(this.rules, e.item) }), "bad");
          break;
        case "rankUp":
          this.cheerRank(e.rank);
          break;
        case "townFounded": {
          const town = this.session.state.towns?.find((t) => t.id === e.id);
          if (town) hud.message(say(this.rules, "town_left", { n: SETTLERS, name: town.name }), "good");
          break;
        }
        case "townRank": {
          const town = this.session.state.towns?.find((t) => t.id === e.id);
          if (town) rankBanner(`${town.name} : ${TOWN_RANKS[e.rank][0]}`, e.rank === 2 ? "Sa spécialité commence" : "Elle grandit");
          sound.play("bell");
          break;
        }
        case "peopleSent":
          hud.message(`${e.n} habitants partent à pied !`, "good");
          break;
        case "villageGrew": {
          const village = this.rules.neighbours?.find((v) => v.id === e.id);
          if (village) rankBanner(`${village.name} : ${TOWN_RANKS[e.rank][0]}`, "Il t'envoie plus de choses");
          sound.play("bell");
          break;
        }
        case "show":
          hud.message(`Théâtre : ${e.n} pains offerts !`, "good");
          break;
        case "feteAsked":
          rankBanner("La ville veut une fête", "Ouvre café, kiosque, théâtre");
          sound.play("bell");
          break;
        case "chosen":
          sound.play("bell");
          break;
        case "graded": {
          const who = this.session.state.citizens.find((z) => z.id === e.id);
          if (who) hud.message(`${who.name} est ${GRADE_NAMES[e.grade]} ! ${"★".repeat(e.grade + 1)}`, "good");
          break;
        }
        case "leveled":
          sound.play("bell");
          break;
        case "villageGift":
          hud.message(`Charrette : ${e.n} × ${nameOf(this.rules, e.item)}`, "good");
          break;
        case "ageUp":
          hud.message(this.rules.ages.find((a) => a.id === e.age)?.name ?? "", "good");
          break;
      }
    }
    for (const e of events) if (e.type === "outingDone") this.outing?.fly(e.item);
    for (const m of momentsOf(events, this.session.state, this.rules)) {
      const builds = m.builds.map((id) => this.rules!.builds.find((b) => b.id === id)!).map(buildIconUrl);
      hud.celebrate(m.text, m.title, [...m.items.map(iconUrl), ...builds]);
      sound.play("research");
    }
    if (events.some((e) => e.type === "placed" || e.type === "built" || e.type === "dismantled" || e.type === "pathChanged")) this.syncWorks(0, true);
    if (events.some((e) => e.type !== "refused")) hud.render(this.session.state);
  }

  // ---------- each frame ----------

  /** The causes already shouted, and the time to the next look at the village. */
  private heard: Set<string> | null = null;
  private listenIn = 0;

  /** The sounds that come from the village, looked at once a second or so: a new stuck cause, a workshop working near by. */
  /** A new rank is seen: the banner, the bell, and the people who gather with their lanterns. */
  private cheerRank(rank: number): void {
    const state = this.session!.state, me = this.scene.player.pos;
    // around the fire of the village when it is near, else around the player
    const fire = state.placed.find((p) => p.built && (p.build === "campfire" || p.build === "hearth") && Math.hypot(p.x - me.x, p.y - me.z) < 14);
    if (!this.feast) this.works.group.add((this.feast = new Feast((x, z) => this.world.groundAt(x, z)?.y ?? 0, () => this.scene.player.drawnSize)).group);
    const villagers = state.citizens.map((z) => ({ trade: citizenTrade(state, this.rules!, z), id: z.id }));
    this.feast.start(fire ? fire.x + 0.5 : me.x, fire ? fire.y + 0.5 : me.z, villagers);
    rankBanner(RANKS[rank].name, RANKS[rank].gives);
    sound.play("bell");
  }

  private hearVillage(dt: number, state: GameState, rules: Rules, me: { x: number; y: number }): void {
    sound.ambient(true);
    this.listenIn -= dt;
    if (this.listenIn > 0) return;
    this.listenIn = 1.2;
    const stuck = alertsOf(state, rules, (code) => code).filter((a) => a.level === "stuck").map((a) => a.code);
    if (newCauses(this.heard, stuck).length) sound.play("alert");
    this.heard = new Set(stuck);
    const ids = new Set(flowsNow(state, rules).buildings.filter((f) => f.status === "ok" && rules.builds.find((b) => b.id === f.build)?.workshop).map((f) => f.id));
    this.soundScape.machines(state, rules, ids, me);
  }

  private frame(dt: number): void {
    const s = this.session, hud = this.hud, rules = this.rules;
    // the clock of the world: light and sky (scene) and the little plate (hud)
    if (s && hud && rules) {
      const k = clockOf(s.state.time, rules.settings, s.state.clockStart);
      this.scene.setClock(lightHour(k.hour, k.rise, k.set), k.season + k.seasonT);
      hud.setClock(clockText(k, rules.settings), k.hour / 24, k.season, sunText(k));
    }
    this.fx.update(dt);
    if (s && rules) {
      if (!this.detail.root.isConnected) this.host.append(this.detail.root);
      this.detail.update(dt, s.state, rules, (p) => this.screenOf(p));
    }
    this.sailor.update(s && this.prev === "player" ? s.state : null);
    this.scene.player.top.viewHeight = this.canvas.clientHeight || 720;
    if (!s || !hud || !rules || this.prev !== "player") return;
    const pl = this.scene.player, k = this.world.tileShift / 2;
    const me = { x: pl.pos.x - k, y: pl.pos.z - k };
    s.move(me.x, me.y, dt);
    this.scene.player.pace = this.rules ? paceAt(s.state, this.rules, Math.floor(me.x), Math.floor(me.y)) : 1;
    for (const step of substeps(dt, this.day.speed)) s.update(step);
    hud.render(s.state);
    showChoice(s.state, rules, (a) => void this.act(a));
    const info = dayInfo(s.state, rules);
    this.day.render(info);
    const later = this.windowHost();
    this.windows.update(later);
    this.advice.update(later, dt, (code) => say(rules, code));
    this.mini.update(later, dt);
    this.ending.update(s.state, rules);
    setPhotoAge(s.state.age);
    this.cards.update(s.state, rules, dt, !this.free && !s.state.planet && !!this.tutorial?.on);
    oneBox(!!this.tutorial?.learning);
    worldLink(this.scene).fog(`${s.state.world.id}:${s.state.age}:${Object.keys(s.state.seen_areas ?? {}).length}`, (x, y) => revealed(this.session!.state, this.rules!, x, y));
    sound.setWeather(info.weather?.kind ?? "clear", info.weather?.power);
    this.soundScape.update(dt, s.state, rules, pl.pos, me, pl.view === "top" ? 0.4 : 0);
    this.hearVillage(dt, s.state, rules, me);

    this.syncWorks(dt);
    this.works.update(dt, s.state, rules);
    this.feast?.update(dt);
    if (!this.townView) this.works.group.add((this.townView = new TownView((x, z) => this.world.groundAt(x, z)?.y ?? null, this.scene.realMaterial, this.world, this.scene.effects.shadows)).group);
    this.townView.update(s.state, rules, performance.now() / 1000, me);
    if (!this.villageView) this.works.group.add((this.villageView = new VillageView((x, z) => this.world.groundAt(x, z)?.y ?? null, this.scene.realMaterial, this.world, this.scene.effects.shadows)).group);
    this.villageView.update(s.state, rules, performance.now() / 1000, me);
    (this.network ??= new Network(this.scene, this.works.group)).update(dt, s.state, rules);
    this.ride();
    this.build(dt, s);
    this.aimNow(me, rules, s.state);
    const over = this.tool || pl.view !== "top" ? null : this.hovered();
    if (this.tool || over) this.aim.plant = null; // the mouse is busy with something else
    this.aiming.show(!!this.tool);
    this.hold(dt, rules, s, hud);
    if (!over && this.tool?.kind !== "build") this.tips.showReach(s.state, rules, null, []);
    const plant = this.aim.plant, plantRule = plant && harvestRuleFor(rules, plant.sheet, plant.label);
    hud.aimTool(plantRule ? gesture(plantRule, s.state, rules).item : undefined);
    if (this.tool) this.useTool(rules, s, hud);
    else if (over) this.tips.building(over, rules, s, hud, dt);
    else this.tips.plant(dt, rules, s, hud, pl.view === "top");
    if (!over && !this.tool) {
      const site = this.site();
      if (site && !this.aim.plant) hud.prompt(siteText(rules, site));
      else if (pl.view !== "top" && this.aim.plant) hud.prompt(`${plantName(rules, this.aim.plant.sheet, this.aim.plant.label)} · ${keyName("recolter")}`);
      else hud.prompt("");
    } else hud.prompt("");
    this.clearTheWay();
    if (!this.free) this.goOut(s, rules, me, dt);
    if (!this.free) this.tutorial?.update(s.state, this.inHand(), (g) => this.guide.of(g, s.state, rules, this.view));
  }

  /** The wild beasts drawn now, given by the page (flocks.ts). */
  set prey(list: () => Prey[]) {
    this.aiming.prey = list;
  }

  /** What the drawing of the animals reads of the game. */
  beasts(): BeastGame | null {
    const s = this.session?.state, rules = this.rules;
    if (!s || !rules) return null;
    const pens = s.placed.flatMap((p) => {
      const herd = p.built ? rules.builds.find((b) => b.id === p.build)?.herd : undefined;
      return herd && (p.heads ?? 0) > 0 ? [{ id: p.id, x: p.x, y: p.y, kind: herd.kind, heads: p.heads! }] : [];
    });
    // the pack of the evening waits a little way off its pen
    const pack = s.wolves && !s.wolves.done ? s.placed.find((p) => p.id === s.wolves!.pen) : undefined;
    if (pack) pens.push({ id: -pack.id, x: pack.x - 4, y: pack.y + 2, kind: "wolf", heads: 3 });
    // a horse draws each carrier of a relay a stable helps
    const carts = s.citizens.flatMap((z) => {
      const relay = z.job === null ? undefined : s.placed.find((p) => p.id === z.job);
      const hauled = relay && rules.builds.find((b) => b.id === relay.build)?.role === "relay" && haulOf(s, rules, relay.id).load > 1;
      return hauled ? [{ id: z.id, x: z.x, y: z.y }] : [];
    });
    return { seed: s.seed, harvested: s.harvested, pens, carts };
  }

  /** The outing of the moment (for the trials too). */
  outingNow() {
    return this.session && this.rules ? outingNow(this.session.state, this.rules, this.view) : null;
  }

  /** What was just picked leaves the mouse for the bag (one flight at a time). */
  private flyFromMouse(item: string): void {
    const now = performance.now(), r = this.canvas.getBoundingClientRect();
    if (now - this.flewAt < 450) return;
    this.flewAt = now;
    flyToBag(this.hud!.root, { x: this.aiming.mouse.x - r.left, y: this.aiming.mouse.y - r.top }, item);
  }

  /** The outing of the moment: its thing in the world, its mark, and its steps done on the spot. */
  private goOut(s: GameSession, rules: Rules, me: { x: number; y: number }, dt: number): void {
    const o = this.tutorial?.learning ? null : outingNow(s.state, rules, this.view), k = this.world.tileShift / 2;
    this.host.classList.toggle("jeu-learning", !!this.tutorial?.learning);
    if (!this.outingScene) {
      this.outingScene = new OutingScene(this.scene.realMaterial, (x, z) => this.world.groundAt(x, z)?.y ?? 0, k);
      this.works.group.add(this.outingScene.group);
    }
    // the storm: wind, rain and a dark sky until the stock is covered
    const storm = o?.kind === "storm";
    if (this.network) this.network.storm = storm;
    if (storm) sound.setWeather("rain", 1);
    this.hud!.root.classList.toggle("storm", storm);
    const done = this.outingScene.update(o, me, dt, performance.now() / 1000);
    const spot = o && this.guide.screen({ x: o.at.x + 0.5 + k, y: o.at.y + 0.5 + k }, 1.6);
    if (o && done) s.dispatch({ type: "search", n: o.n });
    this.outing?.update(o, spot, this.outingScene.held, o ? nameOf(rules, o.reward.id) : "");
  }

  /** A held click (or F) makes a gesture on the aimed plant, one every `gestureSeconds`. */
  private hold(dt: number, rules: Rules, s: GameSession, hud: Hud): void {
    const every = rules.settings.gestureSeconds + 0.02;
    if (!this.holding) {
      this.holdT = every; // the first gesture comes at once
      this.row = 0;
      hud.holding(null);
      return;
    }
    const p = this.aim.plant;
    if (!p) {
      this.holdT = every;
      hud.holding(null);
      return;
    }
    this.holdT += dt;
    if (this.holdT >= every) {
      this.holdT = 0;
      // from the second gesture of a held click, the same plants right beside come too
      const near = this.row++ ? this.plantsRound(p) : undefined;
      s.dispatch({ type: "harvest", x: p.x, y: p.y, sheet: p.sheet, label: p.label, near });
    }
    // the ring that fills at the mouse (on foot: at the middle of the screen)
    const r = this.canvas.getBoundingClientRect();
    const top = this.scene.player.view === "top";
    hud.holding(Math.min(1, this.holdT / every), top ? this.aiming.mouse.x - r.left : r.width / 2, top ? this.aiming.mouse.y - r.top : r.height / 2);
  }

  /** The plants of the same kind on the tiles round `p`. */
  private plantsRound(p: PlantRef): PlantRef[] {
    const out: PlantRef[] = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const o = this.world.plantAt(p.x + dx, p.y + dy);
      if (o && o.sheet === p.sheet && !(o.x === p.x && o.y === p.y)) out.push(o);
    }
    return out;
  }

  /** Top view: the leaves open in front of the player, and in front of the building in hand. The trees stand. */
  private clearTheWay(): void {
    const pl = this.scene.player, top = pl.view === "top", a = this.tool ? this.aim.point : null;
    this.world.setSee(0, pl.pos.x, pl.pos.y + 0.6, pl.pos.z, top ? 1.7 : 0);
    // without a tool, the second opening is for the wreck: no crown hides the capsule
    const wreck = a ? null : this.session?.state.placed.find((p) => this.rules?.builds.find((b) => b.id === p.build)?.salvage);
    if (a) this.world.setSee(1, a.x, a.y + 0.3, a.z, top ? 2.6 : 0);
    else if (wreck) {
      const x = wreck.x + 1, z = wreck.y + 1;
      this.world.setSee(1, x, (this.world.groundAt(x, z)?.y ?? 0) + 0.4, z, top ? 2.2 : 0);
    } else this.world.setSee(1, 0, 0, 0, 0);
  }

  // ---------- the mouse and the keys ----------

  private listen(): void {
    const c = this.canvas;
    c.addEventListener("pointermove", (e) => {
      this.aiming.mouse = { x: e.clientX, y: e.clientY, inside: true };
      this.route.straight = e.shiftKey;
    });
    c.addEventListener("pointerleave", () => (this.aiming.mouse.inside = false));
    c.addEventListener("pointerdown", (e) => {
      if ((e.button === 0 || e.button === 2) && this.scene.mode === "player") {
        this.aiming.mouse = { x: e.clientX, y: e.clientY, inside: true };
        // the press is on what is under the mouse now, not on what the last frame saw
        this.aimAgain();
        this.down(e.button, e.shiftKey, e.ctrlKey);
      }
    });
    const stop = (e: Event) => {
      // the trail ends where the button is let go, even between two frames
      if (this.route.drawing && this.session && this.rules && this.hud && e instanceof PointerEvent) {
        this.aiming.mouse = { x: e.clientX, y: e.clientY, inside: this.aiming.mouse.inside };
        this.aimAgain();
        this.route.update(this.rules, this.session, this.hud, this.aim.tile, e.clientX, e.clientY);
      }
      this.holding = false;
      this.detail.on = false;
      this.working = null;
      if (this.route.drawing && this.session && this.rules && this.hud) this.route.end(this.rules, this.session, this.hud);
      this.endSeries();
    };
    window.addEventListener("pointerup", stop);
    window.addEventListener("blur", stop);
    window.addEventListener("pagehide", () => this.session?.save());
    window.addEventListener("visibilitychange", () => document.hidden && this.session?.save());
    window.addEventListener("keydown", (e) => {
      this.route.straight = e.shiftKey;
      if (this.scene.mode !== "player" || (e.target as HTMLElement).closest?.("input[type=text], select, textarea")) return;
      if (e.code === FIXED_KEYS.close) {
        if (this.route.drawing) this.route.cancel(); // l'outil reste en main
        else if (this.tool) this.setTool(null);
        else {
          this.hud?.closeTop();
        }
        return;
      }
      // Alt held: the detail view (the browser must not open its menu)
      if (DETAIL_KEYS.includes(e.code)) {
        e.preventDefault();
        this.detail.on = true;
        return;
      }
      const action = actionOf(liveKeys(), e), mod = e.ctrlKey || e.metaKey;
      if (action === "annuler" || action === "refaire") {
        e.preventDefault();
        if (!e.repeat) this.undo(action === "refaire" || e.shiftKey);
        return;
      }
      if (!action) return;
      if (action === "recolter") this.holding = true;
      if (e.repeat || mod) return;
      if (this.session && driveKey(action, this.trainCab())) return;
      const slot = /^case([1-9])$/.exec(action);
      if (slot) {
        if (!e.altKey) this.useSlot(Number(slot[1]) - 1, e.shiftKey);
      } else if (action === "pipette") this.pipette();
      else if (action === "etendre") this.extend();
      else if (action === "copier" || action === "coller") this.copyConf(action === "coller");
      else if (action === "sac") this.hud?.togglePanel();
      else if (action === "bateau" && this.session) boardTrain(this.trainCab()) || this.sailor.toggle(() => this.session!.state, (a) => this.act(a), (text) => this.hud?.message(text, "info"));
      else if (action === "construire") {
        this.setTool(null);
        this.hud?.toggleBuilds();
      } else if (action === "sentier") this.setTool(this.tool?.kind === "path" ? null : { kind: "path" });
      else if (action === "tourner" && this.tool?.kind === "path") this.route.turn(); // by hand, a bend, the other bend
      else if (action === "tourner" && this.tool) this.turn = (this.turn + (e.shiftKey ? 3 : 1)) % 4;
      else if (action === "production") this.hud?.toggleFlows();
      else if (action === "journal") this.hud?.toggleJournal();
      else if (action === "aide") this.hud?.toggleHelp();
    });
    window.addEventListener("keyup", (e) => {
      this.route.straight = e.shiftKey;
      if (DETAIL_KEYS.includes(e.code)) (e.preventDefault(), this.detail.on = false);
      if (actionOf(liveKeys(), e) === "recolter") this.holding = false;
    });
  }
}

/** A plant with no trunk, drawn like the trees: a building or a trail clears it. */
const isShrub = (p: PlantRef | null): boolean => !!p?.tree && /bush|fern|reed/.test(p.label);

