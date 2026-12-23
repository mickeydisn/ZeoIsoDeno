/// <reference lib="dom" />
/**
 * The player: one rigger character the user drives on the terrain (keys move
 * it, the mouse turns the view), seen in first or third person. Positions are
 * in tiles (grain 1). The scene calls `update` each frame and places the camera
 * with `place`; the ground comes from `ChunkWorld.groundAt`.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { pushOut, type Solids } from "./solids.ts";
import { PLAYBACK } from "../../libs/3d/character/constants.ts";
import { type Character, disposeCharacter, makeCharacter } from "./actors.ts";
import { TopView } from "./topview.ts";
import { Splash } from "./splash.ts";

/** "top": the game view (see game/topview.ts). */
export type View = "first" | "third" | "top";

/** How the player looks, moves and is seen. */
export interface PlayerOptions {
  species: string;
  /** Height of the character, in tiles. */
  size: number;
  /** Walking speed, tiles per second; running is `run` times faster. */
  speed: number;
  run: number;
  /** Jump height, in character heights. */
  jump: number;
  /** Highest step climbed without jumping, in character heights. */
  step: number;
  fov: number;
  /** Mouse turn, degrees per 100 pixels. */
  sensitivity: number;
  /** Farthest camera in third person, in character heights; one more zoom out goes to the satellite view. */
  far: number;
}

/**
 * Scale of the refonte: 1 tile = 3 m, a character 0.6 tile (1.8 m), walking
 * 1.6 tiles / s (the cadence of the steps follows it), running twice faster,
 * jumping 0.8 of its height.
 */
/** From this speed (character heights per second) legs run. */
const BRISK = 4;
export const PLAYER_DEFAULTS: PlayerOptions = {
  species: "Astronaute",
  size: 0.6,
  speed: 4.2,
  run: 1.7,
  jump: 0.8,
  step: 1.6,
  fov: 70,
  sensitivity: 25,
  far: 60,
};

/**
 * Gravity, character heights per second² (10.8 tiles / s² at size 0.6): a jump
 * of 0.8 height lasts about 0.6 s, as long as the Jump animation (4 frames at 6 / s).
 */
const GRAVITY = 18;
/** Nearest camera in third person, in character heights: nearer is first person. */
const NEAR = 1.6;
/** Camera distance factor per wheel pixel (a 100-pixel notch: × 1.22). */
const ZOOM = 0.002;
/** Wheel pixels past the farthest camera before the satellite view. */
const PUSH = 250;
/** Walking speed in shallow water, as a share; seconds from one view to the other. */
const WADE_PACE = 0.55, EYES_TIME = 0.35;
/** Eye height in first person, share of the character's height. */
const EYE = 0.9;
/** Standing still: a calm Idle; every GESTURE_EVERY seconds (8 to 20, drawn each time) a small gesture lasting GESTURE_TIME. */
const GESTURES = ["Shrug", "Yawn", "Think"];
const GESTURE_EVERY = [8, 20], GESTURE_TIME = 2.6;

/** Radius of a walker, in tiles. */
export const BODY = 0.17;

/** From above, people are drawn this much larger than the world, so that they are read at a glance. */
const TOP_GROWN = 1.35;
type Ground = (x: number, z: number) => { y: number; dry: boolean; wade?: boolean } | null;

export class Player {
  /** In shallow water: slower, and it splashes. */
  wading = false;
  readonly splash = new Splash();
  /** 0 third person, 1 first: the wheel passes from one to the other without a jump. */
  private eyes = 0;
  private placedAt = 0;
  /** How much faster the ground underfoot is walked (a path). */
  pace = 1;
  readonly group = new THREE.Group();
  /** The way he faces, radians round the vertical. */
  get facing(): number {
    return this.char?.root.rotation.y ?? 0;
  }
  opts: PlayerOptions = { ...PLAYER_DEFAULTS };
  view: View = "third";
  /** What stands near a point and cannot be walked through (the page tells). */
  solids: (x: number, z: number) => Solids = () => ({ discs: [], boxes: [] });
  /** Aboard a boat (null: on foot): he moves on water only, at the boat's pace, and stands on its deck. */
  boat: { pace: number; deck: number; wet: (x: number, z: number) => boolean } | null = null;
  /** The camera of the "top" view. */
  readonly top = new TopView();
  /** Feet position, in tiles. */
  readonly pos = new THREE.Vector3();
  /** Where the view looks: turn around the vertical, and up / down (radians). */
  yaw = Math.PI * 0.75;
  pitch = -0.35;
  /** Camera distance in third person, in character heights. */
  dist = 6;
  private vy = 0;
  private grown = 1;
  /** Wheel pushed out at the farthest camera. */
  private push = 0;
  private onGround = false;
  /** False until the ground under the player is known: it stays still meanwhile. */
  private landed = false;
  private keys = new Set<string>();
  private char: Character | null = null;
  private anim = "";
  private animTime = 0;
  /** The gesture being played while standing ("" = calm Idle), seconds since the last change, and when the next gesture comes. */
  private idleAnim = "";
  private idleTime = 0;
  private nextGesture = 10;
  /** A gesture asked for (`act`), and the seconds it still lasts. */
  private acting = "";
  /** At home in the night (the scene says it): he takes his helmet off. */
  atHome = false;
  /** His own choice for the helmet, by its key (none: home and night decide). */
  private helmetOff?: boolean;
  private actLeft = 0;

  constructor() {
    this.setSpecies(this.opts.species);
  }

  /** Another character; it keeps its place. */
  setSpecies(name: string): void {
    if (this.char) {
      this.group.remove(this.char.root);
      disposeCharacter(this.char.root);
    }
    this.opts.species = name;
    this.char = makeCharacter(name);
    this.group.add(this.char.root);
    this.char.root.traverse((o) => (o.castShadow = !o.userData.fur)); // (a person makes its meshes with shadows)
    this.anim = "";
    this.idleAnim = "";
    this.setSize(this.opts.size);
  }

  /**
   * Plays an animation of the rigger ("Chop", "Mine"...) for `seconds`, while the player stands.
   * The game calls it when the player harvests (the axe appears in the right hand).
   */
  act(name: string, seconds = 1.5): void {
    this.acting = name;
    this.actLeft = seconds;
  }

  /** The height people are drawn at in this view, in tiles. */
  get drawnSize(): number {
    return this.opts.size * this.grown;
  }

  setSize(size: number): void {
    this.opts.size = size;
    this.char?.root.scale.setScalar(this.char.fit * size * this.grown);
  }

  /** The player on tile (x, z), falling onto the ground once it is loaded. */
  spawn(x: number, z: number, y = Number.NaN): void {
    this.pos.set(x, y, z);
    this.vy = 0;
    this.landed = !Number.isNaN(y);
  }

  key(code: string, down: boolean): void {
    if (down && code === "KeyK" && !this.keys.has(code)) this.helmetOff = !(this.helmetOff ?? this.atHome);
    if (down) this.keys.add(code);
    else this.keys.delete(code);
  }

  /** All keys up (the page lost the focus). */
  release(): void {
    this.keys.clear();
  }

  /** The mouse moved by (dx, dy) pixels while dragging. */
  look(dx: number, dy: number): void {
    if (this.view === "top") return; // that view does not turn
    const k = THREE.MathUtils.degToRad(this.opts.sensitivity) / 100;
    this.yaw -= dx * k;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * k, -1.45, 1.3);
  }

  /**
   * The wheel turned by `delta` (pixels, > 0 = out). In third person the camera
   * comes nearer, then goes into the head (first person); out of first person,
   * third person. Returns true when the camera is already the farthest and the
   * user keeps zooming out: time for the satellite view.
   */
  zoom(delta: number): boolean {
    if (this.view === "top") {
      this.top.zoom(delta);
      return false;
    }
    if (delta < 0) {
      this.push = 0;
      if (this.view === "third") {
        if (this.dist <= NEAR * 1.01) this.view = "first";
        else this.dist = Math.max(NEAR, this.dist * Math.exp(delta * ZOOM));
      }
      return false;
    }
    if (this.view === "first") {
      this.view = "third";
      this.dist = NEAR;
      return false;
    }
    if (this.dist >= this.opts.far * 0.99) {
      // a little more push at the far end, so the satellite view does not come by mistake
      this.push += delta;
      if (this.push < PUSH) return false;
      this.push = 0;
      return true;
    }
    this.dist = Math.min(this.opts.far, this.dist * Math.exp(delta * ZOOM));
    return false;
  }

  setView(view: View): void {
    if (view === "top" && this.view !== "top") this.top.reset();
    this.view = view;
    if (view === "third") this.dist = Math.max(this.dist, 4);
  }

  /** Moves the player by the keys held, for `dt` seconds. */
  update(dt: number, ground: Ground): void {
    const h = this.opts.size, k = this.keys;
    if (this.view === "top") this.yaw = 0; // screen up is -z: the keys follow the screen
    let g = ground(this.pos.x, this.pos.z);
    // the ground is not loaded yet (a new world, back from far): wait for it
    if (!g) return this.animate(dt, false);
    if (!this.landed) {
      // first time on this ground: on the nearest dry tile
      if (!g.dry && !this.boat) g = this.nearestDry(ground) ?? g;
      this.pos.y = g.y;
      this.landed = true;
    }
    // keys by place on the keyboard: WASD on QWERTY is ZQSD on AZERTY
    const fwd = +(k.has("KeyW") || k.has("ArrowUp")) - +(k.has("KeyS") || k.has("ArrowDown"));
    const side = +(k.has("KeyD") || k.has("ArrowRight")) - +(k.has("KeyA") || k.has("ArrowLeft"));
    const running = k.has("ShiftLeft") || k.has("ShiftRight");
    let moving = false;
    if (fwd || side) {
      // forward is where the camera looks, on the ground
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
      const len = Math.hypot(fwd, side);
      const dx = (fx * fwd - fz * side) / len, dz = (fz * fwd + fx * side) / len;
      const step = this.boat ? this.opts.speed * this.boat.pace * dt : this.opts.speed * this.pace * (running ? this.opts.run : 1) * (this.wading ? WADE_PACE : 1) * dt;
      // whole move, else along one axis only: the player slides along walls and shores
      moving = this.tryMove(dx * step, dz * step, ground) || this.tryMove(dx * step, 0, ground) ||
        this.tryMove(0, dz * step, ground) ||
        // face to face with a trunk: round it, by the side that is free
        [0.9, -0.9, 1.35, -1.35].some((a) => this.tryMove((dx * Math.cos(a) - dz * Math.sin(a)) * step, (dx * Math.sin(a) + dz * Math.cos(a)) * step, ground));
      const body = this.char?.root;
      if (body) {
        const want = Math.atan2(dx, dz);
        const turn = ((want - body.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        body.rotation.y += turn * Math.min(1, dt * 12);
      }
    }
    const under = ground(this.pos.x, this.pos.z);
    if (this.onGround && k.has("Space") && !this.boat) {
      this.vy = Math.sqrt(2 * GRAVITY * h * this.opts.jump);
      this.onGround = false;
    }
    this.vy -= GRAVITY * h * dt;
    this.pos.y += this.vy * dt;
    if (under) {
      // down a small step: keep the feet on the ground instead of a little fall
      const snap = this.onGround && this.vy <= 0 && this.pos.y - under.y < h * 0.5;
      if (this.pos.y <= under.y || snap) {
        this.pos.y = under.y;
        this.vy = 0;
        this.onGround = true;
      } else this.onGround = false;
    }
    this.wading = !this.boat && !!under?.wade && this.onGround;
    this.splash.update(dt, this.pos, this.wading && moving);
    // aboard, the legs rest: the boat moves
    this.animate(dt, moving && !this.boat, running);
  }

  /** Moves the player to the nearest loaded dry tile (rings up to 96 tiles away) and returns its ground. */
  private nearestDry(ground: Ground): { y: number; dry: boolean } | null {
    const x0 = Math.round(this.pos.x), z0 = Math.round(this.pos.z);
    for (let r = 1; r <= 96; r++) {
      for (let i = -r; i <= r; i++) {
        for (const [x, z] of [[x0 + i, z0 - r], [x0 + i, z0 + r], [x0 - r, z0 + i], [x0 + r, z0 + i]]) {
          const g = ground(x, z);
          if (!g?.dry) continue;
          this.pos.x = x;
          this.pos.z = z;
          return g;
        }
      }
    }
    return null;
  }

  /** Moves by (dx, dz) if the ground there is loaded, walkable and not a step too high. */
  private tryMove(dx: number, dz: number, ground: Ground): boolean {
    if (!dx && !dz) return false;
    const { x, z } = pushOut(this.solids(this.pos.x, this.pos.z), this.pos.x + dx, this.pos.z + dz, BODY);
    if (Math.hypot(x - this.pos.x, z - this.pos.z) < Math.hypot(dx, dz) * 0.25) return false;
    const g = ground(x, z);
    if (this.boat ? !g || !this.boat.wet(x, z) : !g || !(g.dry || g.wade) || g.y - this.pos.y > this.opts.step * this.opts.size) return false;
    this.pos.x = x;
    this.pos.z = z;
    return true;
  }

  private animate(dt: number, moving: boolean, running = false): void {
    const c = this.char;
    if (!c) return;
    let name = !this.onGround && this.landed ? (this.vy > 0 ? "Jump" : "Fall") : moving ? (running || this.opts.speed > BRISK * this.opts.size ? "Run" : "Walk") : "Idle";
    if (this.actLeft > 0) {
      this.actLeft -= dt;
      if (name === "Idle") name = this.acting;
    }
    // aboard he sits down on the deck
    if (name === "Idle" && this.boat) name = "Sit";
    if (name === "Idle") {
      // standing: calm Idle, and now and then a short gesture
      this.idleTime += dt;
      if (this.idleAnim && this.idleTime >= GESTURE_TIME) {
        this.idleAnim = "";
        this.idleTime = 0;
        this.nextGesture = GESTURE_EVERY[0] + Math.random() * (GESTURE_EVERY[1] - GESTURE_EVERY[0]);
      } else if (!this.idleAnim && this.idleTime >= this.nextGesture) {
        this.idleAnim = GESTURES[Math.floor(Math.random() * GESTURES.length)];
        this.idleTime = 0;
      }
      if (this.idleAnim) name = this.idleAnim;
    } else {
      this.idleAnim = "";
      this.idleTime = 0;
    }
    this.anim = name;
    // walking: one cycle = one stride (2 steps); the cadence follows the speed, so the feet do not slide
    const speed = this.opts.speed * (running ? this.opts.run : 1);
    const stride = running ? c.stride.Run : c.stride.Walk;
    this.animTime += dt * (moving ? Math.min(7.5, speed / (stride * this.opts.size)) : PLAYBACK.DEFAULT_FPS / 4);
    c.bare?.(this.helmetOff ?? this.atHome);
    c.animate(name, this.animTime);
    c.root.position.set(this.pos.x, (Number.isNaN(this.pos.y) ? 0 : this.pos.y) + (this.boat?.deck ?? 0) - c.feet * this.drawnSize, this.pos.z);
    c.tick(dt); // the cape follows the move
    // in first person the camera is in the head: the body is not drawn
    c.root.visible = !(this.view === "first" && this.eyes > 0.7) && this.landed;
  }

  /** The camera where the player looks from, `ground` keeps it above the terrain. */
  place(camera: THREE.PerspectiveCamera, ground: Ground): void {
    const h = this.opts.size, y = Number.isNaN(this.pos.y) ? 0 : this.pos.y;
    const dir = new THREE.Vector3(
      -Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * Math.cos(this.pitch),
    );
    // drawn 1.25 times bigger in the top view, so it reads at the game's zoom
    const grown = this.view === "top" ? TOP_GROWN : 1;
    if (this.char && this.grown !== grown) {
      this.grown = grown;
      this.char.root.scale.setScalar(this.char.fit * this.opts.size * grown);
    }
    if (this.view === "top") {
      this.top.place(camera, new THREE.Vector3(this.pos.x, y + h * 0.4, this.pos.z));
      return;
    }
    if (camera.near !== 0.05) {
      camera.near = 0.05;
      camera.updateProjectionMatrix();
    }
    const now = performance.now() / 1000, dt = Math.min(0.1, now - this.placedAt);
    this.placedAt = now;
    const want = this.view === "first" ? 1 : 0;
    this.eyes += Math.max(-dt / EYES_TIME, Math.min(dt / EYES_TIME, want - this.eyes));
    const k = this.eyes * this.eyes * (3 - 2 * this.eyes);
    const head = new THREE.Vector3(this.pos.x, y + h * 0.75, this.pos.z);
    const eye = new THREE.Vector3(this.pos.x, y + h * EYE, this.pos.z);
    camera.position.copy(head).addScaledVector(dir, -this.dist * h);
    const g = ground(camera.position.x, camera.position.z);
    if (g) camera.position.y = Math.max(camera.position.y, g.y + h * 0.3);
    camera.position.lerp(eye, k);
    camera.lookAt(head.lerp(eye.add(dir), k));
    if (camera.fov !== this.opts.fov) {
      camera.fov = this.opts.fov;
      camera.updateProjectionMatrix();
    }
  }

  /** Where the view turns around: the player's head. */
  get focus(): THREE.Vector3 {
    const y = Number.isNaN(this.pos.y) ? 0 : this.pos.y;
    return new THREE.Vector3(this.pos.x, y + this.opts.size * 0.75, this.pos.z);
  }
}
