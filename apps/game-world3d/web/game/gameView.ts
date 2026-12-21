/// <reference lib="dom" />
/**
 * The game in the 3D page: it joins the rules (session.ts), the scene and the screen (hud.ts).
 *
 * - Entering the world on foot starts (or loads) the game of this world and puts the camera in the "top" view.
 * - Each frame: the clock ticks, the player's place is sent, the plant under the mouse is found and lit,
 *   and a held click makes one gesture at a time on it.
 * - The rules' events draw the rest: a plant sways and goes, a gain rises, a message shows.
 * The mouse's tile is kept in `cursor` for what comes next (placing buildings, tracing paths).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { fetchJson } from "../../../../libs/web/http.ts";
import { checkRules, harvestRuleFor, nameOf, say } from "@iso-engine/game/rules.ts";
import type { Action, GameEvent, Point, Rules, WorldView } from "@iso-engine/game/types.ts";
import type { ChunkWorld, PlantRef } from "../chunks.ts";
import type { Mode, Scene3D } from "../scene.ts";
import { groundPoint, inReach, segmentDistance } from "./aim.ts";
import { Hud, type Tip } from "./hud.ts";
import { plantName } from "./names.ts";
import { PlantFx } from "./plantFx.ts";
import { GameSession } from "./session.ts";

const RULES_API = "/game-rules/api/state";
const RULES_FILE = "prehistoire";
/** The tooltip comes after the pointer rested on a plant this long (seconds). */
const TIP_DELAY = 0.4;
const GOLD = 0xffd36b, RED = 0xff7a6b, WHITE = 0xffffff, ACCENT = 0xf2a33a;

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
  rules: Rules | null = null;
  /** The tile under the mouse in the top view (null: none), as the plants are drawn. For the next lots. */
  cursor: Point | null = null;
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
  private ray = new THREE.Raycaster();
  private ring = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 48).rotateX(-Math.PI / 2), overlay(GOLD));
  private reachCircle = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 96).rotateX(-Math.PI / 2), overlay(WHITE, 0.55));
  /** A thin ring under the player, so it is found at any zoom (top view). */
  private mark = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.58, 40).rotateX(-Math.PI / 2), overlay(ACCENT, 0.9));
  private square = new THREE.LineLoop(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(12), 3)), new THREE.LineBasicMaterial({ color: WHITE, transparent: true, opacity: 0.5, depthTest: false }));
  /** Last things the effects looked at: when they change the trees in the way are looked for again. */
  private lowKey = "";
  private lowAt = 0;

  constructor(private scene: Scene3D, private host: HTMLElement, private worldId: () => string, private store: Storage = localStorage) {
    this.world = scene.world;
    this.canvas = host.querySelector("canvas")!;
    this.fx = new PlantFx(this.world);
    this.view = {
      near: (x, y, radius) => {
        const out: { x: number; y: number; sheet: string; label: string }[] = [];
        for (let ty = Math.floor(y - radius); ty <= Math.ceil(y + radius); ty++) {
          for (let tx = Math.floor(x - radius); tx <= Math.ceil(x + radius); tx++) {
            if (Math.hypot(tx - x, ty - y) > radius) continue;
            const p = this.world.plantAt(tx, ty, true);
            if (p) out.push({ x: tx, y: ty, sheet: p.sheet, label: p.label });
          }
        }
        return out;
      },
      blocked: (cells) => {
        for (const c of cells) {
          const g = this.world.groundAt(c.x + 0.5, c.y + 0.5);
          if (!g || !g.dry) return this.rules ? say(this.rules, "ground_taken") : "ground_taken";
        }
        return null;
      },
    };
    for (const o of [this.ring, this.reachCircle, this.square, this.mark]) {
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
      this.hud = new Hud(this.host, r.rules, (code, vars) => say(r.rules, code, vars), {
        craft: (id) => this.act({ type: "craft", recipe: id }),
        cancel: (i) => this.act({ type: "cancel", index: i }),
        newGame: () => this.newGame(),
      });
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
    if (mode === "free") {
      this.session?.save();
      this.hud?.show(false);
      this.holding = false;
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
      this.session = new GameSession(this.rules, id, this.store, this.view, { start: { x: pos.x, y: pos.z } });
      this.session.onEvents = (events, action) => this.events(events, action);
    }
    const s = this.session;
    // the camera of the game, and the player where the game left it
    this.scene.player.setView("top");
    if (s.state.player) {
      const k = this.world.tileShift / 2;
      this.scene.player.spawn(s.state.player.x + k, s.state.player.y + k);
    }
    this.syncTaken();
    this.host.classList.add("jeu");
    this.hud.show(this.prev === "player");
    this.hud.render(s.state);
  }

  /** The world was made again (another map or seed): the game of the old one is put away. */
  worldChanged(): void {
    if (!this.session || this.session.worldId === this.worldId()) return; // the same game goes on in a new drawing
    this.session.save();
    this.session = null;
    this.applied.clear();
    this.world.taken.clear();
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

  private newGame(): void {
    const s = this.session;
    if (!s) return;
    const pos = this.scene.player.pos;
    s.restart({ start: { x: pos.x - this.world.tileShift / 2, y: pos.z - this.world.tileShift / 2 } });
    this.syncTaken();
    this.hud?.closePanel();
    this.hud?.render(s.state);
    this.hud?.message("");
  }

  /** The player asks something of the rules. */
  private act(a: Action): void {
    this.session?.dispatch(a);
  }

  /** What the rules answered: the page draws it. */
  private events(events: GameEvent[], _action: Action): void {
    const hud = this.hud;
    if (!hud || !this.session || !this.rules) return;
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
            this.fx.grow(t.x, t.y);
          }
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
          if (o) hud.message(say(this.rules, "ui_done", { text: o.text }), "good");
          break;
        }
        case "ageUp":
          hud.message(this.rules.ages.find((a) => a.id === e.age)?.name ?? "", "good");
          break;
      }
    }
    if (events.some((e) => e.type !== "refused")) hud.render(this.session.state);
  }

  // ---------- each frame ----------

  private frame(dt: number): void {
    const s = this.session, hud = this.hud, rules = this.rules;
    this.fx.update(dt);
    this.scene.player.top.viewHeight = this.canvas.clientHeight || 720;
    if (!s || !hud || !rules || this.prev !== "player") return;
    const pl = this.scene.player, k = this.world.tileShift / 2;
    const me = { x: pl.pos.x - k, y: pl.pos.z - k };
    s.move(me.x, me.y, dt);
    s.update(dt);
    hud.render(s.state);

    this.findAim(me, rules);
    this.light(rules);
    this.hold(dt, rules, s, hud);
    this.tooltip(dt, rules, hud);
    this.clearTheWay(dt);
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
    this.cursor = aim.tile;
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

  /** The marks on the ground: a ring round the aimed plant, the mouse's tile, the reach circle when it is too far. */
  private light(rules: Rules): void {
    const { plant, tile, far } = this.aim, world = this.world;
    const t = performance.now() / 1000;
    this.ring.visible = !!plant;
    this.square.visible = !plant && !!tile && this.scene.player.view === "top";
    this.reachCircle.visible = !!plant && far;
    const pl = this.scene.player;
    this.mark.visible = pl.view === "top";
    this.mark.position.set(pl.pos.x, (Number.isNaN(pl.pos.y) ? 0 : pl.pos.y) + 0.07, pl.pos.z);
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
    if (this.reachCircle.visible) {
      this.reachCircle.position.set(pl.pos.x, (Number.isNaN(pl.pos.y) ? 0 : pl.pos.y) + 0.08, pl.pos.z);
      this.reachCircle.scale.setScalar(rules.settings.harvestReach + 0.5);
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
      gives: gives ? say(rules, "ui_gives", { n: gives.n, item: nameOf(rules, gives.id) }) : say(rules, "ui_nothing"),
      hint: this.aim.far ? say(rules, "ui_too_far") : gives ? say(rules, `act_${gives.id}`) : "",
      far: this.aim.far,
      item: gives?.id ?? null,
    };
    if (tip.hint.startsWith("act_")) tip.hint = say(rules, "act_default");
    const r = this.canvas.getBoundingClientRect();
    hud.tip(tip, this.mouse.x - r.left, this.mouse.y - r.top);
  }

  /** Top view: the trees between the camera and the player, and between it and what is aimed at, sink. */
  private clearTheWay(dt: number): void {
    const pl = this.scene.player;
    if (pl.view !== "top") {
      if (this.lowKey) {
        this.lowKey = "";
        this.fx.lower([]);
      }
      return;
    }
    this.lowAt += dt;
    const a = this.aim.point;
    const key = `${Math.floor(pl.pos.x)},${Math.floor(pl.pos.z)}|${a ? `${Math.floor(a.x)},${Math.floor(a.z)}` : ""}|${this.world.plantsEpoch}`;
    if (key === this.lowKey || this.lowAt < 0.1) return;
    this.lowKey = key;
    this.lowAt = 0;
    const list = this.world.plantInstances(pl.pos.x - 1.8, pl.pos.z - 0.6, pl.pos.x + 1.8, pl.pos.z + 4.6);
    if (a) {
      const keep = this.aim.plant;
      const fp = keep ? this.placeOf(keep) : null;
      for (const p of this.world.plantInstances(a.x - 1.6, a.z - 0.6, a.x + 1.6, a.z + 4.6)) {
        // the aimed plant itself stays whole
        if (!(fp && Math.hypot(p.x - fp.x, p.z - fp.z) < 0.9)) list.push(p);
      }
    }
    this.fx.lower(list);
  }

  // ---------- the mouse and the keys ----------

  private listen(): void {
    const c = this.canvas;
    c.addEventListener("pointermove", (e) => {
      this.mouse = { x: e.clientX, y: e.clientY, inside: true };
    });
    c.addEventListener("pointerleave", () => (this.mouse.inside = false));
    c.addEventListener("pointerdown", (e) => {
      if (e.button === 0 && this.scene.mode === "player") {
        this.mouse = { x: e.clientX, y: e.clientY, inside: true };
        this.holding = true;
      }
    });
    const stop = () => (this.holding = false);
    window.addEventListener("pointerup", stop);
    window.addEventListener("blur", stop);
    window.addEventListener("pagehide", () => this.session?.save());
    window.addEventListener("visibilitychange", () => document.hidden && this.session?.save());
    window.addEventListener("keydown", (e) => {
      if (this.scene.mode !== "player" || (e.target as HTMLElement).closest?.("input[type=text], select, textarea")) return;
      if (e.code === "KeyE" && !e.repeat) this.hud?.togglePanel();
      else if (e.code === "Escape") this.hud?.closePanel();
      else if (e.code === "KeyF") this.holding = true;
    });
    window.addEventListener("keyup", (e) => e.code === "KeyF" && (this.holding = false));
  }
}

/** A mark drawn over everything (the ground marks must be seen through trees). */
function overlay(color: number, opacity = 0.9): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
}
