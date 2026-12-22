/// <reference lib="dom" />
/**
 * The game in the 3D page: it joins the rules (session.ts), the scene and the screen (hud.ts).
 *
 * - Entering the world on foot starts (or loads) the game of this world and puts the camera in the "top" view.
 * - Each frame: the clock ticks, the player's place is sent, the plant under the mouse is found and lit,
 *   and a held click makes one gesture at a time on it.
 * - The rules' events draw the rest: a plant sways and goes, a gain rises, a message shows.
 * The mouse's tile is kept in `aim.tile` for what comes next (placing buildings, tracing paths).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { fetchJson } from "../../../../libs/web/http.ts";
import { clockOf, clockText } from "@iso-engine/game/clock.ts";
import { checkRules, harvestRuleFor, nameOf, say } from "@iso-engine/game/rules.ts";
import { flows, placesOf, reachOf } from "@iso-engine/game/flows.ts";
import { centerOf, linked, tileKey } from "@iso-engine/game/graph.ts";
import { count } from "@iso-engine/game/inventory.ts";
import { reduce } from "@iso-engine/game/state.ts";
import type { Action, BuildDef, GameEvent, GameState, Placed, Point, Rules, WorldView } from "@iso-engine/game/types.ts";
import type { ChunkWorld, PlantRef } from "../chunks.ts";
import { footprintSize } from "../placeable.ts";
import { isOre } from "../flora.ts";
import type { Mode, Scene3D } from "../scene.ts";
import { groundPoint, inReach, segmentDistance } from "./aim.ts";
import { sortBag } from "./bagLogic.ts";
import { Hotbar, PATH } from "./hotbar.ts";
import { actionOf, FIXED_KEYS, keyName, liveKeys } from "./settings.ts";
import { keyText } from "./keyTexts.ts";
import { type Route, planErase, planRoute, touches } from "./routing.ts";
import { Hud, type Tip } from "./hud.ts";
import { plantName } from "./names.ts";
import { PlantFx } from "./plantFx.ts";
import { GameSession } from "./session.ts";
import { freePanel } from "./freePanel.ts";
import { finishSites, freeRules, freeStore, unlockAll } from "./freePlay.ts";
import { lineTiles } from "./trails.ts";
import { History, type Piece } from "./undo.ts";
import { alertsOf } from "./alerts.ts";
import { newCauses, sound, workshopLoudness } from "./sound.ts";
import { hasWindow } from "./machine.ts";
import type { Guide } from "./tutorial.ts";
import { TutorialView } from "./tutorialView.ts";
import { cellsAt, modelOf, Works } from "./works.ts";

const RULES_API = "/game-rules/api/state";
const RULES_FILE = "prehistoire";
/** The tooltip comes after the pointer rested on a plant this long (seconds). */
const TIP_DELAY = 0.4;
const GOLD = 0xffd36b, RED = 0xff7a6b, WHITE = 0xffffff, ACCENT = 0xf2a33a;

/** What the mouse does, when it does not harvest: place a building, or draw paths. */
type Tool = { kind: "build"; id: string; model: string } | { kind: "path" };

/** What the mouse points at, this frame. */
interface Aim {
  plant: PlantRef | null;
  /** The ground tile under the cursor (null: the mouse is off the ground). */
  tile: Point | null;
  /** 3D point under the cursor. */
  point: THREE.Vector3 | null;
  far: boolean;
}

export class GameView {
  session: GameSession | null = null;
  /** The "Tout débloqué" mode (freePlay.ts), and the rules as read from the file. */
  free = false;
  private baseRules: Rules | null = null;
  private panel: ReturnType<typeof freePanel> | null = null;
  rules: Rules | null = null;
  /** The plant aimed at (top view: under the mouse; on foot: in front), or null. */
  aim: Aim = { plant: null, tile: null, point: null, far: false };
  private hud: Hud | null = null;
  readonly fx: PlantFx;
  private world: ChunkWorld;
  private canvas: HTMLCanvasElement;
  private ready: Promise<void>;
  private prev: Mode = "free";
  private mouse = { x: 0, y: 0, inside: false };
  private holding = false;
  private holdT = 0;
  private dwell = 0;
  private dwellKey = "";
  /** Tiles whose plants are shown taken now ("x,y"). */
  private applied = new Set<string>();
  private view: WorldView;
  readonly works: Works;
  private tool: Tool | null = null;
  /** What `showReach` shows now. */
  private reach: { key: string; lines: string[] } = { key: "", lines: [] };
  tutorial: TutorialView | null = null;
  /** The nearest source of what the tutorial asks for, looked for once a second. */
  private source: { item: string; at: number; tile: Point | null } | null = null;
  private turn = 0;
  /** Un tracé de chemin en cours (bouton gauche : poser, bouton droit : effacer), parti de cette case. */
  private stroke: { on: boolean; start: Point } | null = null;
  /** R : l'autre coude. Maj tenue : la ligne droite. */
  private flip = false;
  private shift = false;
  /** Le dernier tracé calculé (pour le poser au relâchement) et sa clé. */
  private plan: { route: Route | null; erase: Point[]; key: string } = { route: null, erase: [], key: "" };
  /** La barre rapide du monde en cours, et l'historique des poses (Ctrl+Z). */
  private hotbar: Hotbar | null = null;
  private history = new History((a) => this.session?.dispatch(a) ?? []);
  /** Une série de poses en cours (clic tenu ou Maj) : les pièces posées, qui comptent pour un seul geste à annuler. */
  private series: { pieces: Piece[]; last: Point; one: boolean; keep: boolean; moved: boolean } | null = null;
  /** E is held near a site: the player builds. */
  /** The site the held click is building. */
  private working: number | null = null;
  private workT = 0;
  private syncT = 0;
  private ghostKey = "";
  private ghostWhy = "";
  /** Tiles under a building or a path: their small plants are hidden. */
  private covered = new Set<string>();
  private ray = new THREE.Raycaster();
  private ring = new THREE.Mesh(corners(), overlay(GOLD));
  /** Four corners round what is aimed at (yellow, or red when it is too far). */
  private square = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3)), new THREE.LineBasicMaterial({ color: WHITE, transparent: true, opacity: 0.5, depthTest: false }));
  /** Last things the effects looked at: when they change the trees in the way are looked for again. */

  constructor(private scene: Scene3D, private host: HTMLElement, readonly worldId: () => string, private store: Storage = localStorage) {
    this.world = scene.world;
    this.canvas = host.querySelector("canvas")!;
    this.fx = new PlantFx(this.world);
    this.works = new Works(scene);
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
    };
    for (const o of [this.ring, this.square]) {
      o.visible = false;
      o.renderOrder = 20;
      o.frustumCulled = false;
      // the player's group is shown on foot only, and is a plain group at the origin: the marks live there
      scene.player.group.add(o);
    }
    this.ready = this.loadRules();
    scene.onFrame = (dt) => this.frame(dt);
    this.listen();
  }

  /** Reads and checks the rules file; without it there is no game (the free view still works). */
  private async loadRules(): Promise<void> {
    try {
      const { rules } = await fetchJson<{ rules: Record<string, string> }>(RULES_API, { cache: "no-store" });
      const r = checkRules(JSON.parse(rules[RULES_FILE]));
      if (r.problems.length) console.warn("Game rules:", r.problems);
      this.rules = r.rules;
      this.baseRules = structuredClone(r.rules);
      this.panel = freePanel(this.host, () => this.session, () => this.session && this.hud?.render(this.session.state));
      this.hud = new Hud(this.host, r.rules, (code, vars) => keyText(code, say(r.rules, code, vars), vars), {
        craft: (id, n) => this.act({ type: "craft", recipe: id, n }),
        sort: () => this.sortBag(),
        set: (id, set) => this.act({ type: "configure", id, set }),
        cancel: (i) => this.act({ type: "cancel", index: i }),
        newGame: () => this.newGame(),
        build: (id) => this.pickBuild(id),
        path: () => this.setTool({ kind: "path" }),
        research: (id) => this.act({ type: "research", unlock: id }),
        take: (id, item, n) => this.act({ type: "take", id, item, n }),
        deposit: (id, item, n) => this.act({ type: "deposit", id, item, n }),
        goTo: (id) => this.goTo(id),
        slot: (i) => this.useSlot(i),
        clearSlot: (i) => this.hotbar?.clear(i),
      });
      this.tutorial = new TutorialView(r.rules, (code, vars) => keyText(code, say(r.rules, code, vars), vars), this.store);
      this.hud.root.append(this.tutorial.root, this.tutorial.arrow);
    } catch (e) {
      console.warn("Game rules not loaded: no game.", e);
    }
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
  }

  private async enter(): Promise<void> {
    await this.ready;
    if (!this.rules || !this.hud || this.prev === "free") return;
    const id = this.worldId();
    if (this.session?.worldId !== id) {
      this.session?.save();
      const pos = this.scene.player.pos;
      this.session = new GameSession(this.rules, id, this.free ? freeStore(this.store) : this.store, this.view, { start: { x: pos.x, y: pos.z }, wreck: true });
      this.session.onEvents = (events, action) => this.events(events, action);
      if (this.free) unlockAll(this.session);
    }
    const s = this.session;
    if (this.hotbar?.worldId !== id) {
      this.hotbar = new Hotbar(this.free ? freeStore(this.store) : this.store, id);
      this.history.clear();
    }
    this.hud.setHotbar(this.hotbar);
    // the camera of the game, and the player where the game left it
    this.scene.player.setView("top");
    if (s.state.player) {
      const k = this.world.tileShift / 2;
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
    this.stroke = null;
    this.works.showRoute(null);
    this.ghostKey = "";
    this.works.ghost(null);
    this.hud?.setTool(t ? (t.kind === "path" ? "path" : t.id) : null);
  }

  private pickBuild(id: string, model?: string | null): void {
    const def = this.rules?.builds.find((b) => b.id === id);
    model ??= def && modelOf(def, this.session?.state.nextId);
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
      this.pickBuild(def.id, modelOf(def, p.id));
    } else if (tile && s.state.paths[tileKey(tile.x, tile.y)]) this.setTool({ kind: "path" });
    else this.setTool(null);
  }

  /** Une pose du joueur : le moteur répond, et la pièce posée est rendue (null : refusée). */
  private place(a: Extract<Action, { type: "place" }>): Piece | null {
    const e = this.session?.dispatch(a).find((x) => x.type === "placed");
    return e?.type === "placed" ? { id: e.id, build: a.build, x: a.x, y: a.y, r: this.turn, cells: a.cells ?? [] } : null;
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
    const c = centerOf(p), x = c.x + 0.5, z = c.y + 0.5; // le milieu des cases
    this.scene.player.top.look(new THREE.Vector3(x, (this.world.groundAt(x, z)?.y ?? 0) + 0.4, z));
  }

  /** The action that places the chosen building where the mouse is. */
  private placing(): Extract<Action, { type: "place" }> | null {
    const t = this.tool, at = this.aim.point;
    if (t?.kind !== "build" || !at) return null;
    const cells = cellsAt(t.model, at);
    return { type: "place", build: t.id, x: cells[0].x, y: cells[0].y, r: this.turn, cells };
  }

  /** Each frame with a tool in hand: the ghost and why it is refused, or the path being drawn. */
  private useTool(rules: Rules, s: GameSession, hud: Hud): void {
    const t = this.tool!, r = this.canvas.getBoundingClientRect();
    const mx = this.mouse.x - r.left, my = this.mouse.y - r.top;
    if (t.kind === "path") return this.useRoute(rules, s, hud, mx, my);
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
    const a = this.placing();
    if (!a) {
      this.works.ghost(null);
      return hud.tip(null);
    }
    // the rules are asked again when the ghost moves, or the bag or the player's place changes
    const key = JSON.stringify([a, s.state.inventory, s.state.placed.length, Math.round((s.state.player?.x ?? 0) * 2), Math.round((s.state.player?.y ?? 0) * 2)]);
    if (key !== this.ghostKey) {
      this.ghostKey = key;
      const no = reduce(s.state, a, rules, this.view).events.find((e) => e.type === "refused");
      this.ghostWhy = no?.type === "refused" ? no.text : "";
      this.works.ghost(t.model, a.cells, a.r, !no);
    }
    const def = rules.builds.find((b) => b.id === t.id)!;
    hud.tip({ name: def.name, gives: this.ghostWhy || say(rules, "ui_place_ok"), hint: "", far: !!this.ghostWhy, item: null, more: this.showReach(def, a.cells ?? []) }, mx, my);
  }

  /** Le monde vu par le calcul du tracé : bâtiments, chemins, sol, eau, pont. */
  private routeWorld(rules: Rules, st: GameSession["state"]) {
    const water = (p: Point) => this.works.groundOf([p])?.dry === false;
    const bridge = (() => {
      let cost: number | undefined;
      for (const id of st.unlocks) {
        const b = rules.unlocks.find((u) => u.id === id)?.effects.bridge;
        if (b !== undefined) cost = Math.min(cost ?? b, b);
      }
      return { cost, max: rules.settings.bridgeMax ?? 16, wood: count(st.inventory, "wood") };
    })();
    return {
      buildings: st.placed.map((p) => ({ id: p.id, cells: p.cells })),
      hasPath: (p: Point) => !!st.paths[tileKey(p.x, p.y)],
      reasonOf: (p: Point) => {
        const r = this.works.blocked([p]);
        return r === "water_here" ? null : r; // l'eau se compte à part : pont de rondins
      },
      isWater: water,
      bridge,
    };
  }

  /** Chaque image avec l'outil sentier : la case visée, ou le tracé entier (fantôme) tant que le bouton est tenu. */
  private useRoute(rules: Rules, s: GameSession, hud: Hud, mx: number, my: number): void {
    const tile = this.aim.tile, st = s.state;
    if (!this.stroke || !tile) {
      this.plan = { route: null, erase: [], key: "" };
      this.works.showRoute(null);
      this.works.squares(tile ? [tile] : [], GOLD);
      return hud.tip(null);
    }
    const world = this.routeWorld(rules, st), { start, on } = this.stroke;
    const key = JSON.stringify([start, tile, on, this.flip, this.shift, Object.keys(st.paths).length, st.placed.length, world.bridge.wood]);
    if (key !== this.plan.key) {
      const input = { start, end: tile, flip: this.flip, straight: this.shift, ...world };
      if (on) this.plan = { route: planRoute(input), erase: [], key };
      else this.plan = { route: null, erase: planErase(input), key };
      const r = this.plan.route;
      this.works.showRoute({
        good: on ? r!.tiles.filter((t) => !r!.bad.some((b) => b.tile.x === t.x && b.tile.y === t.y)) : this.plan.erase,
        bad: on ? r!.bad.map((b) => b.tile) : [],
        wet: on ? r!.tiles.filter((t) => world.isWater(t)) : [],
        erase: !on,
        links: (r?.linked ?? []).map((id) => st.placed.find((p) => p.id === id)?.cells ?? []).filter((c) => c.length),
        on: (x, y) => !!st.paths[tileKey(x, y)],
      });
    }
    const r = this.plan.route;
    if (!r) {
      hud.tip({ name: say(rules, "ui_route_erase", { n: this.plan.erase.length }), gives: "", hint: "", far: true, item: null }, mx, my);
      return;
    }
    const names = r.linked.map((id) => rules.builds.find((b) => b.id === st.placed.find((p) => p.id === id)?.build)?.name ?? "").filter(Boolean);
    const hint = r.bad.length ? say(rules, r.bad[0].reason, { n: rules.settings.bridgeMax }) : r.short ? say(rules, "ui_route_wood", { n: r.wood, have: world.bridge.wood }) : r.water ? say(rules, "ui_route_bridge", { n: r.wood, have: world.bridge.wood }) : r.dangling ? say(rules, "ui_route_dangling") : "";
    hud.tip({ name: say(rules, "ui_route_cells", { n: r.tiles.length }), gives: names.length ? say(rules, "ui_route_links", { names: names.join(", ") }) : "", hint, far: !r.ok && (r.bad.length > 0 || r.short), item: null }, mx, my);
  }

  /** Le bouton est relâché : le tracé est posé d'un coup, ou refusé en disant pourquoi. */
  private endRoute(): void {
    const s = this.session, st = this.stroke, p = this.plan;
    this.stroke = null;
    this.works.showRoute(null);
    this.plan = { route: null, erase: [], key: "" };
    if (!s || !st || !this.rules || !this.hud) return;
    if (!st.on) {
      if (p.erase.length) s.dispatch({ type: "path", tiles: p.erase, on: false });
      return;
    }
    const r = p.route;
    if (!r || !r.tiles.length) return;
    if (r.bad.length) this.hud.message(say(this.rules, r.bad[0].reason, { n: this.rules.settings.bridgeMax }), "bad");
    else if (r.short) this.hud.message(say(this.rules, "ui_route_wood", { n: r.wood, have: count(s.state.inventory, "wood") }), "bad");
    else s.dispatch({ type: "path", tiles: r.tiles, on: true });
  }

  /** E held near a site: the work goes on; its bar is the ring at the mouse. */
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

  /** L'info-bulle du bâtiment sous la souris, après 0,4 s : le nom, le débit par minute, et la cause s'il est arrêté. */
  private windowOf(p: Placed): boolean {
    return hasWindow(this.rules!.builds.find((b) => b.id === p.build));
  }

  /**
   * Shows on the ground what a building reaches (`p`: it stands; else it is in hand over `cells`), and says it: the
   * width of its area, what there is to take in it, the places to work. Looked at again when it moves, or each second.
   */
  private showReach(def: BuildDef | null, cells: Point[], p: Placed | null = null): string[] {
    const s = this.session?.state, rules = this.rules;
    if (!def || !s || !rules || !cells.length) {
      if (this.reach.key) this.works.zone(null);
      this.reach = { key: "", lines: [] };
      return [];
    }
    const key = `${def.id}|${p?.id ?? ""}|${cells[0].x},${cells[0].y}|${cells.length}|${Math.floor(s.time)}`;
    if (key === this.reach.key) return this.reach.lines;
    const ex = def.extractor, lines: string[] = [], area: Point[] = [], links: Point[][] = [];
    let marks: Point[] = [];
    if (ex) {
      const mid = centerOf({ x: cells[0].x, y: cells[0].y, cells } as Placed), found = reachOf(s, rules, mid, ex, this.view), r = ex.radius;
      for (let y = Math.floor(mid.y - r); y <= Math.ceil(mid.y + r); y++) for (let x = Math.floor(mid.x - r); x <= Math.ceil(mid.x + r); x++) if (Math.hypot(x - mid.x, y - mid.y) <= r) area.push({ x, y });
      marks = found.tiles;
      lines.push(say(rules, "ui_reach", { n: r }), say(rules, "ui_reach_has", { n: found.tiles.length, pieces: found.pieces.toLocaleString("fr-FR"), item: nameOf(rules, ex.item) }));
    } else if (p && (def.role === "relay" || def.role === "depot" || def.workshop)) {
      const near = s.placed.filter((q) => q.id !== p.id && q.built && (rules.builds.find((b) => b.id === q.build)?.role ?? "other") !== "totem" && linked(s, p.id, q.id));
      links.push(...near.map((q) => q.cells));
      lines.push(say(rules, "ui_linked", { n: near.length }));
    }
    const places = placesOf(def);
    if (places) lines.push(say(rules, "ui_places", { n: p ? s.citizens.filter((z) => z.job === p.id).length : 0, max: places }));
    this.works.zone(area.length || links.length ? { area, marks, links } : null);
    this.reach = { key, lines };
    return lines;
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

  private buildingTip(p: Placed, rules: Rules, s: GameSession, hud: Hud, dt: number): void {
    const key = `b${p.id}`;
    if (key !== this.dwellKey) {
      this.dwellKey = key;
      this.dwell = 0;
    } else this.dwell += dt;
    const def = rules.builds.find((b) => b.id === p.build)!, more = this.showReach(def, p.cells, p);
    if (this.dwell < TIP_DELAY) return hud.tip(null);
    const f = flows(s.state, rules).buildings.find((b) => b.id === p.id);
    const roadRole = def.role === "home" || def.role === "depot" || def.role === "post" || !!def.workshop;
    const noRoad = p.built && roadRole && !touches(p.cells, (c) => !!s.state.paths[tileKey(c.x, c.y)]);
    const cause = f?.why && p.built ? say(rules, f.why.code, f.why.vars) : noRoad ? say(rules, "ui_no_road") : "";
    let line = "", hint = say(rules, "ui_take_back");
    if (!p.built) line = keyText("ui_site", say(rules, "ui_site", { n: Math.round(p.progress * 100) }), { n: Math.round(p.progress * 100) });
    else if (def.role === "post" || def.workshop) {
      const item = def.extractor ? nameOf(rules, def.extractor.item) : def.workshop ? nameOf(rules, def.workshop.out[0]?.id ?? "") : "";
      line = say(rules, "ui_rate", { n: f?.producedPerMin ?? 0, item });
      hint = cause || `${say(rules, "ui_open")} · ${hint}`;
    } else if (def.role === "depot") {
      line = say(rules, "ui_store", { n: p.store.reduce((n, x) => n + x.n, 0), need: def.capacity ?? 0 });
      hint = cause || `${say(rules, "ui_open")} · ${hint}`;
    } else if (def.houses) line = say(rules, "ui_home", { n: s.state.citizens.filter((z) => z.home === p.id).length, need: def.houses });
    const r = this.canvas.getBoundingClientRect();
    hud.tip({ name: def.name, gives: line, hint, far: !!cause, item: null, more }, this.mouse.x - r.left, this.mouse.y - r.top);
  }

  private down(button: number, shift = false, ctrl = false): void {
    const s = this.session, tile = this.aim.tile;
    if (!s) return;
    if (this.tool?.kind === "path") {
      // le clic droit pendant un tracé le défait ; sinon il commence l'effacement
      if (this.stroke?.on && button === 2) {
        this.stroke = null;
        this.works.showRoute(null);
        return;
      }
      if (!tile) return;
      this.stroke = { on: button === 0, start: tile };
      this.flip = false;
    } else if (this.tool) {
      if (button === 2) return this.setTool(null);
      const a = this.placing(), piece = a && this.place(a);
      if (!a || !piece || this.tool.kind !== "build") return;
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
    return this.hud?.closeTop() ?? false;
  }

  /** Pour les menus : un outil (bâtir, sentier) est en main. */
  get hasTool(): boolean {
    return !!this.tool;
  }

  /** For the menus: goes to the normal games or to the free ones (the game shown is put away first). */
  setFree(free: boolean): void {
    if (free === this.free || !this.rules || !this.baseRules) return;
    this.forget();
    this.hotbar = null;
    this.free = free;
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
    s.save();
    this.hud?.render(s.state);
  }

  /** The player asks something of the rules. */
  private act(a: Action): void {
    this.session?.dispatch(a);
  }

  /** What the rules answered: the page draws it. */
  private events(events: GameEvent[], _action: Action): void {
    const hud = this.hud;
    if (!hud || !this.session || !this.rules) return;
    sound.events(events);
    for (const e of events) {
      switch (e.type) {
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
        case "citizenArrived":
          hud.message(say(this.rules, "ui_new_citizen", { name: this.session.state.citizens.find((z) => z.id === e.id)?.name ?? "" }), "good");
          break;
        case "gain":
          hud.gain(e.item, e.n);
          break;
        case "refused":
          if (e.reason !== "gesture_busy") hud.message(e.text, "bad");
          break;
        case "crafted":
          hud.message(say(this.rules, "ui_crafted", { item: nameOf(this.rules, e.item) }), "good");
          break;
        case "objectiveDone": {
          const o = this.rules.objectives.find((x) => x.id === e.id);
          if (o) hud.celebrate(o.text);
          break;
        }
        case "byproductNear":
          hud.message(say(this.rules, "byproduct_near", { item: nameOf(this.rules, e.item) }), "bad");
          break;
        case "ageUp":
          hud.message(this.rules.ages.find((a) => a.id === e.age)?.name ?? "", "good");
          break;
      }
    }
    if (events.some((e) => e.type === "placed" || e.type === "built" || e.type === "dismantled" || e.type === "pathChanged")) this.syncWorks(0, true);
    if (events.some((e) => e.type !== "refused")) hud.render(this.session.state);
  }

  // ---------- each frame ----------

  /** The causes already shouted, and the time to the next look at the village. */
  private heard: Set<string> | null = null;
  private listenIn = 0;

  /** The sounds that come from the village, looked at once a second or so: a new stuck cause, a workshop working near by. */
  private hearVillage(dt: number, state: GameState, rules: Rules, me: { x: number; y: number }): void {
    sound.ambient(true);
    this.listenIn -= dt;
    if (this.listenIn > 0) return;
    this.listenIn = 1.2;
    const stuck = alertsOf(state, rules, (code) => code).filter((a) => a.level === "stuck").map((a) => a.code);
    if (newCauses(this.heard, stuck).length) sound.play("alert");
    this.heard = new Set(stuck);
    const ids = new Set(flows(state, rules).buildings.filter((f) => f.status === "ok" && rules.builds.find((b) => b.id === f.build)?.workshop).map((f) => f.id));
    sound.play("workshop", workshopLoudness(me, state.placed.filter((b) => ids.has(b.id))));
  }

  private frame(dt: number): void {
    const s = this.session, hud = this.hud, rules = this.rules;
    // the clock of the world: light and sky (scene) and the little plate (hud)
    if (s && hud && rules) {
      const k = clockOf(s.state.time, rules.settings);
      this.scene.setClock(k.hour, k.season + k.seasonT);
      hud.setClock(clockText(k, rules.settings), k.hour / 24, k.season);
    }
    this.fx.update(dt);
    this.scene.player.top.viewHeight = this.canvas.clientHeight || 720;
    if (!s || !hud || !rules || this.prev !== "player") return;
    const pl = this.scene.player, k = this.world.tileShift / 2;
    const me = { x: pl.pos.x - k, y: pl.pos.z - k };
    s.move(me.x, me.y, dt);
    s.update(dt);
    hud.render(s.state);
    this.hearVillage(dt, s.state, rules, me);

    this.syncWorks(dt);
    this.works.update(dt, s.state, rules);
    this.build(dt, s);
    this.findAim(me, rules);
    const over = this.tool || pl.view !== "top" ? null : this.hovered();
    if (this.tool || over) this.aim.plant = null; // the mouse is busy with something else
    this.light(rules);
    this.hold(dt, rules, s, hud);
    if (!over && this.tool?.kind !== "build") this.showReach(null, []);
    if (this.tool) this.useTool(rules, s, hud);
    else if (over) this.buildingTip(over, rules, s, hud, dt);
    else this.tooltip(dt, rules, hud);
    if (!over && !this.tool) {
      const site = this.site();
      if (site && !this.aim.plant) hud.prompt(keyText("ui_site", say(rules, "ui_site", { n: Math.round(site.progress * 100) }), { n: Math.round(site.progress * 100) }));
      else if (pl.view !== "top" && this.aim.plant) hud.prompt(`${plantName(rules, this.aim.plant.sheet, this.aim.plant.label)} · ${keyName("recolter")}`);
      else hud.prompt("");
    } else hud.prompt("");
    this.clearTheWay();
    if (!this.free) this.tutorial?.update(s.state, this.inHand(), (g) => this.spotOf(g));
  }

  /** The plant under the mouse (top view) or in front of the player (on foot), and the tile under the mouse. */
  private findAim(me: Point, rules: Rules): void {
    const pl = this.scene.player, world = this.world, cam = this.scene.camera;
    const reach = rules.settings.harvestReach;
    const aim: Aim = { plant: null, tile: null, point: null, far: false };
    if (pl.view === "top") {
      if (this.mouse.inside) {
        const ndc = this.ndc();
        this.ray.setFromCamera(ndc, cam);
        const o = this.ray.ray.origin, d = this.ray.ray.direction;
        const g = groundPoint(o, d, (x, z) => world.groundAt(x, z)?.y ?? null, pl.pos.y);
        if (g) {
          aim.point = new THREE.Vector3(g.x, g.y, g.z);
          aim.tile = world.tileOf(g.x, g.z);
          aim.plant = this.plantUnderMouse(aim.tile);
        }
      }
    } else aim.plant = this.plantInFront(me, reach);
    if (aim.plant) aim.far = !inReach(me, aim.plant, reach);
    this.aim = aim;
  }

  private ndc(): THREE.Vector2 {
    const r = this.canvas.getBoundingClientRect();
    return new THREE.Vector2(((this.mouse.x - r.left) / r.width) * 2 - 1, -((this.mouse.y - r.top) / r.height) * 2 + 1);
  }

  /** Where a plant stands in the 3D world: a tree on its tile's vertex, the others in the middle of the cell. */
  private placeOf(p: PlantRef): THREE.Vector3 {
    const k = p.tree ? 0 : this.world.tileShift;
    const x = p.x + k, z = p.y + k;
    return new THREE.Vector3(x, this.world.groundAt(x, z)?.y ?? 0, z);
  }

  /** The plant whose picture (from its foot to its top) is nearest the mouse, within a few pixels. */
  private plantUnderMouse(tile: Point): PlantRef | null {
    const cam = this.scene.camera, r = this.canvas.getBoundingClientRect();
    const sc = (v: THREE.Vector3) => {
      const p = v.clone().project(cam);
      return { x: ((p.x + 1) / 2) * r.width + r.left, y: ((1 - p.y) / 2) * r.height + r.top };
    };
    let best: PlantRef | null = null, bestD = Infinity;
    // a tall plant shows above its foot, so the ones south of the mouse's ground point count too
    for (let dz = -1; dz <= 5; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const p = this.world.plantAt(tile.x + dx, tile.y + dz);
        if (!p) continue;
        const foot = this.placeOf(p), top = foot.clone().setY(foot.y + p.height);
        const a = sc(foot), b = sc(top);
        const len = Math.hypot(a.x - b.x, a.y - b.y);
        const dist = segmentDistance(this.mouse.x, this.mouse.y, a.x, a.y, b.x, b.y);
        const limit = Math.max(12, len * (p.tree ? 0.3 : 0.45));
        if (dist <= limit && dist < bestD) {
          best = p;
          bestD = dist;
        }
      }
    }
    return best;
  }

  /** On foot: the nearest plant in reach, in front of where the camera looks. */
  private plantInFront(me: Point, reach: number): PlantRef | null {
    const pl = this.scene.player;
    const fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw);
    const tx = Math.floor(me.x), ty = Math.floor(me.y);
    let best: PlantRef | null = null, bestD = Infinity;
    const r = Math.ceil(reach) + 1;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        const p = this.world.plantAt(tx + dx, ty + dy);
        if (!p) continue;
        const vx = p.x - me.x, vz = p.y - me.y, d = Math.hypot(vx, vz);
        if (d > reach + 0.5 || (d > 0.8 && (vx * fx + vz * fz) / d < Math.cos(THREE.MathUtils.degToRad(35)))) continue;
        if (d < bestD) {
          best = p;
          bestD = d;
        }
      }
    }
    return best;
  }

  /** The marks on the ground: four corners round the aimed plant, and the mouse's tile. */
  private light(rules: Rules): void {
    const { plant, tile, far } = this.aim, world = this.world;
    const t = performance.now() / 1000;
    this.ring.visible = !!plant && this.scene.player.view === "top"; // on foot the plant is named instead
    this.square.visible = !plant && !!tile && !this.tool && this.scene.player.view === "top";
    if (plant) {
      const p = this.placeOf(plant);
      const radius = (plant.tree ? 0.55 + Math.min(0.9, plant.height * 0.12) : 0.5) * (1 + 0.05 * Math.sin(t * 6));
      this.ring.position.set(p.x, p.y + 0.06, p.z);
      this.ring.scale.setScalar(radius);
      (this.ring.material as THREE.MeshBasicMaterial).color.setHex(far ? RED : GOLD);
    }
    if (tile) {
      const a = this.square.geometry.getAttribute("position") as THREE.BufferAttribute;
      [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([cx, cz], i) => {
        const x = tile.x + cx, z = tile.y + cz;
        a.setXYZ(i, x, (world.groundAt(x, z)?.y ?? 0) + 0.08, z);
      });
      a.needsUpdate = true;
    }
  }

  /** A held click (or F) makes a gesture on the aimed plant, one every `gestureSeconds`. */
  private hold(dt: number, rules: Rules, s: GameSession, hud: Hud): void {
    const every = rules.settings.gestureSeconds + 0.02;
    if (!this.holding) {
      this.holdT = every; // the first gesture comes at once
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
      s.dispatch({ type: "harvest", x: p.x, y: p.y, sheet: p.sheet, label: p.label });
    }
    // the ring that fills at the mouse (on foot: at the middle of the screen)
    const r = this.canvas.getBoundingClientRect();
    const top = this.scene.player.view === "top";
    hud.holding(Math.min(1, this.holdT / every), top ? this.mouse.x - r.left : r.width / 2, top ? this.mouse.y - r.top : r.height / 2);
  }

  /** The tooltip of the aimed plant, after the pointer rested on it. */
  private tooltip(dt: number, rules: Rules, hud: Hud): void {
    const p = this.aim.plant;
    const key = p ? `${p.x},${p.y}` : "";
    if (key !== this.dwellKey) {
      this.dwellKey = key;
      this.dwell = 0;
    } else this.dwell += dt;
    if (!p || this.dwell < TIP_DELAY || this.scene.player.view !== "top") return hud.tip(null);
    const rule = harvestRuleFor(rules, p.sheet, p.label);
    const gives = rule?.gives;
    const tip: Tip = {
      name: plantName(rules, p.sheet, p.label),
      gives: gives
        ? isOre(p.label)
          ? say(rules, "ui_left", { n: Math.max(0, (this.world.oreAt(p.x, p.y) ?? gives.n) - (this.session?.state.hits[key] ?? 0)).toLocaleString("fr-FR") })
          : say(rules, "ui_gives", { n: gives.n, item: nameOf(rules, gives.id) }) : say(rules, "ui_nothing"),
      hint: this.aim.far ? say(rules, "ui_too_far") : gives ? say(rules, `act_${gives.id}`) : "",
      far: this.aim.far,
      item: gives?.id ?? null,
    };
    if (tip.hint.startsWith("act_")) tip.hint = say(rules, "act_default");
    const r = this.canvas.getBoundingClientRect();
    hud.tip(tip, this.mouse.x - r.left, this.mouse.y - r.top);
  }

  /** Where the thing the tutorial speaks of is on the screen (above it), or null. */
  private spotOf(g: Guide): { x: number; y: number; width: number; height: number } | null {
    const s = this.session!.state, k = this.world.tileShift / 2;
    let at: Point | null = null, up = 1.4;
    if (g.place !== undefined) {
      const p = s.placed.find((q) => q.id === g.place), c = p && centerOf(p);
      at = c ? { x: c.x + 0.5 + k, y: c.y + 0.5 + k } : null;
    } else if (g.item) {
      const now = performance.now();
      if (!this.source || this.source.item !== g.item || now - this.source.at > 1000) this.source = { item: g.item, at: now, tile: this.nearestSource(g.item) };
      const t = this.source.tile, plant = t && this.world.plantAt(t.x, t.y);
      if (plant) {
        const p = this.placeOf(plant);
        at = { x: p.x, y: p.z };
        up = Math.min(2.4, plant.height + 0.4);
      }
    }
    if (!at) return null;
    const cam = this.scene.camera, v = new THREE.Vector3(at.x, (this.world.groundAt(at.x, at.y)?.y ?? 0) + up, at.y).project(cam);
    const r = this.canvas.getBoundingClientRect(), side = v.z > 1 ? -1 : 1; // behind the camera (on foot): the other way
    return { x: ((side * v.x + 1) / 2) * r.width, y: ((1 - side * v.y) / 2) * r.height, width: r.width, height: r.height };
  }

  /** The tile of the nearest plant or rock that gives `item`, within 40 tiles of the player. */
  private nearestSource(item: string): Point | null {
    const s = this.session!.state, rules = this.rules!, me = s.player;
    if (!me) return null;
    const cx = Math.floor(me.x), cy = Math.floor(me.y);
    let best: Point | null = null, bestD = Infinity;
    for (let r = 0; r <= 40 && r <= bestD + 1; r++) {
      for (let i = -r; i <= r; i++) {
        for (const [dx, dy] of [[i, -r], [i, r], [-r, i], [r, i]]) {
          const x = cx + dx, y = cy + dy, d = Math.hypot(x + 0.5 - me.x, y + 0.5 - me.y);
          if (d >= bestD || tileKey(x, y) in s.harvested) continue;
          const p = this.world.plantAt(x, y);
          if (!p || harvestRuleFor(rules, p.sheet, p.label)?.gives?.id !== item) continue;
          best = { x, y };
          bestD = d;
        }
      }
    }
    return best;
  }

  /** Top view: the leaves open in front of the player, and in front of the building in hand. The trees stand. */
  private clearTheWay(): void {
    const pl = this.scene.player, top = pl.view === "top", a = this.tool ? this.aim.point : null;
    this.world.setSee(0, pl.pos.x, pl.pos.y + 0.6, pl.pos.z, top ? 1.7 : 0);
    if (a) this.world.setSee(1, a.x, a.y + 0.3, a.z, top ? 2.6 : 0);
    else this.world.setSee(1, 0, 0, 0, 0);
  }

  // ---------- the mouse and the keys ----------

  private listen(): void {
    const c = this.canvas;
    c.addEventListener("pointermove", (e) => {
      this.mouse = { x: e.clientX, y: e.clientY, inside: true };
      this.shift = e.shiftKey;
    });
    c.addEventListener("pointerleave", () => (this.mouse.inside = false));
    c.addEventListener("pointerdown", (e) => {
      if ((e.button === 0 || e.button === 2) && this.scene.mode === "player") {
        this.mouse = { x: e.clientX, y: e.clientY, inside: true };
        this.down(e.button, e.shiftKey, e.ctrlKey);
      }
    });
    const stop = () => {
      this.holding = false;
      this.working = null;
      if (this.stroke) this.endRoute();
      this.endSeries();
    };
    window.addEventListener("pointerup", stop);
    window.addEventListener("blur", stop);
    window.addEventListener("pagehide", () => this.session?.save());
    window.addEventListener("visibilitychange", () => document.hidden && this.session?.save());
    window.addEventListener("keydown", (e) => {
      this.shift = e.shiftKey;
      if (this.scene.mode !== "player" || (e.target as HTMLElement).closest?.("input[type=text], select, textarea")) return;
      if (e.code === FIXED_KEYS.close) {
        if (this.stroke) {
          // le tracé en cours est annulé, l'outil reste en main
          this.stroke = null;
          this.works.showRoute(null);
        } else if (this.tool) this.setTool(null);
        else {
          this.hud?.closeTop();
        }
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
      const slot = /^case([1-9])$/.exec(action);
      if (slot) {
        if (!e.altKey) this.useSlot(Number(slot[1]) - 1, e.shiftKey);
      } else if (action === "pipette") this.pipette();
      else if (action === "sac") this.hud?.togglePanel();
      else if (action === "construire") {
        this.setTool(null);
        this.hud?.toggleBuilds();
      } else if (action === "sentier") this.setTool(this.tool?.kind === "path" ? null : { kind: "path" });
      else if (action === "tourner" && this.tool?.kind === "path") this.flip = !this.flip; // l'autre coude
      else if (action === "tourner" && this.tool) this.turn = (this.turn + (e.shiftKey ? 3 : 1)) % 4;
      else if (action === "production") this.hud?.toggleFlows();
      else if (action === "journal") this.hud?.toggleJournal();
      else if (action === "aide") this.hud?.toggleHelp();
    });
    window.addEventListener("keyup", (e) => {
      this.shift = e.shiftKey;
      if (actionOf(liveKeys(), e) === "recolter") this.holding = false;
    });
  }
}

/** Four corners of a square of half side 1, flat on the ground. */
function corners(): THREE.BufferGeometry {
  const L = 0.55, W = 0.14, pos: number[] = [];
  const bar = (x0: number, z0: number, x1: number, z1: number) => pos.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x0, 0, z0, x1, 0, z1, x1, 0, z0);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      bar(sx, sz, sx * (1 - L), sz * (1 - W));
      bar(sx, sz, sx * (1 - W), sz * (1 - L));
    }
  }
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
}

/** A plant with no trunk, drawn like the trees: a building or a trail clears it. */
const isShrub = (p: PlantRef | null): boolean => !!p?.tree && /bush|fern|reed/.test(p.label);

/** A mark drawn over everything (the ground marks must be seen through trees). */
function overlay(color: number, opacity = 0.9): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
}
