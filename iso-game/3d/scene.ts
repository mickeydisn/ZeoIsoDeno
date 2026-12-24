/// <reference lib="dom" />
/**
 * three.js view of a square world of chunks (`ChunkWorld`), with the city's
 * buildings and the characters on the centre area. One 3D unit = one tile;
 * tile (x, y) of the world is at 3D (x, z = y).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { type FpsLimit, IDLE_FPS, nextFrame } from "@iso-engine/core/pace.ts";
// @ts-types="npm:@types/three@0.128.0/examples/jsm/controls/OrbitControls.d.ts"
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { MapConf } from "@iso-engine/generator/map/types.ts";
import { Actors, type Ground } from "./actors.ts";
import { WATER_SKY } from "./groundFx.ts";
import { Weather, type WeatherKind } from "./weather.ts";
import { type LightPool, LightPools } from "./lights.ts";
import { FogOfWar, type Revealed } from "./fogOfWar.ts";
import { WALL_NIGHT } from "./night.ts";
import { Movers } from "./movers.ts";
import { Belts } from "./belts.ts";
import { Launch } from "./launch.ts";
import { ChunkWorld, GRAINS } from "./chunks.ts";
import { Effects } from "./effects.ts";
import { Player } from "./player.ts";
import { WALL_STRETCH } from "./buildings.ts";
import { type Fire, Fires } from "../../libs/3d/look/fire.ts";
import { Grass } from "../../libs/3d/look/grass.ts";
import { LIGHT, useFilmLight } from "../../libs/3d/look/light.ts";
import { HORIZON, Sky } from "../../libs/3d/look/sky.ts";
import { daylight } from "../../libs/3d/look/daylight.ts";
import { seasonLook } from "../../libs/3d/look/season.ts";
import { Fall } from "./fall.ts";
import { addWallTexture } from "./wallFx.ts";
import { paintWhenReady } from "./shaderWarm.ts";
import { gateShaders } from "./shaderGate.ts";
import { loadTexturePack } from "./texturePack.ts";

/** Wall colours of the buildings, picked by building number. */
const WALLS = [0xe8dcc4, 0xd9c7a7, 0xc9a27e, 0xf2efe6, 0xb88a6a, 0xd6d0c4];
const SKY = HORIZON;
/** Field of view of the free and satellite views. */
const FOV = 45;
/** Half of the full-screen transition, in ms (the CSS uses the same). */
const WARP_MS = 450;
/** Nobody walks in the grass. */
const HIGH = new THREE.Vector3(0, 1e4, 0);
/** At the coarsest grain the free and satellite views zoom out this much past the limit. */
const FAR_OUT = 1.5;

/**
 * free: the orbit view over the world. player: the user drives a character,
 * the camera follows it. satellite: high above, from the player; Escape goes back.
 */
export type Mode = "free" | "player" | "satellite";

export class Scene3D {
  readonly actors = new Actors();
  private renderer = new THREE.WebGLRenderer({ antialias: true });
  /** No frame waits for a shader: what is not linked yet is drawn a little later. */
  readonly shaders = gateShaders(this.renderer);
  private scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 8000);
  private controls: OrbitControls;
  readonly world = new ChunkWorld(this.camera);
  private houses: THREE.InstancedMesh | null = null;
  /** The city's real buildings (Voxel Building looks), one mesh each. */
  private real = new THREE.Group();
  /** The buildings' material (the game's own buildings use it too). */
  readonly realMaterial = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 6, specular: 0x0a0a0a });
  /** Earth under the world and around its edge. */
  private base: THREE.Mesh | null = null;
  private fog = new THREE.Fog(SKY, 1000, 3000);
  private box = new THREE.BoxGeometry(1, 1, 1);
  private waterLvl = 0;
  /** Where the view glides to after a click, and from where. */
  private glide: { from: THREE.Vector3; to: THREE.Vector3; t0: number } | null = null;
  private ray = new THREE.Raycaster();
  private sun = new THREE.DirectionalLight(LIGHT.sun, LIGHT.sunOff);
  private skyDome = new Sky();
  /** Leaves and snow that fall round the view. */
  private fall = new Fall();
  /** Warm light round the player in the dark. */
  private lamp = new THREE.PointLight(0xffdca8, 0, 9, 2);
  /** The clock of the game (hour, season) once the game gives it; until then the sliders of the page rule the sun. */
  private clock: { hour: number; season: number } | null = null;
  private exposureK = 1;
  private brightnessK = 1;
  readonly grass = new Grass();
  private fires = new Fires();
  private homeFires: Fire[] = [];
  readonly effects: Effects;
  readonly weather = new Weather();
  readonly lights = new LightPools();
  readonly fogOfWar = new FogOfWar();
  /** Vehicles, belts, rails and wires, from plain data. */
  readonly movers = new Movers(this.realMaterial);
  readonly belts = new Belts();
  readonly launch = new Launch();
  readonly player = new Player();
  mode: Mode = "free";
  /** Called after the mode changed (the page shows its buttons and hints). */
  onMode: (mode: Mode) => void = () => {};
  /** Called each frame in the player mode, after the player moved (the game's own work). */
  onFrame: (dt: number) => void = () => {};
  private warpEl = document.createElement("div");
  private hud = document.createElement("div");
  private warping = false;
  private lastFrame = 0;

  constructor(private host: HTMLElement) {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    // asking a shader for its errors waits for the graphics card: seconds of freeze when a town appears
    this.renderer.debug.checkShaderErrors = false;
    // the two slow shaders: plain at first, painted when their programs are linked (no freeze)
    paintWhenReady(this.renderer, this.scene, this.camera, this.realMaterial, addWallTexture);
    paintWhenReady(this.renderer, this.scene, this.camera, this.world.smoothGround, (m) => this.world.paintGround(m));
    // the pictures of the buildings come in behind the title (the drawn patterns stay until then)
    loadTexturePack(this.renderer, "textures"); // beside the page, on the site as in the player build
    host.appendChild(this.renderer.domElement);
    this.scene.background = new THREE.Color(SKY);
    useFilmLight(this.renderer);
    const sky = new THREE.HemisphereLight(LIGHT.sky, LIGHT.ground, LIGHT.skyOff);
    this.scene.add(this.weather.points, this.lights.group, this.fogOfWar.mesh, this.movers.group, this.belts.group, this.launch.group, this.launch.glow);
    this.scene.add(sky, this.skyDome.mesh, this.grass.mesh, this.fires.group, this.fall.points, this.lamp);
    // neither the scene nor the world's group moves: left automatic, they would have
    // every matrix under them made again at each frame
    this.scene.matrixAutoUpdate = this.world.group.matrixAutoUpdate = false;
    this.sun.position.set(1, 2, 0.5);
    this.scene.add(this.sun);
    this.effects = new Effects(this.renderer, this.scene, this.camera, this.sun, sky);
    this.scene.add(this.world.group, this.actors.group, this.player.group, this.player.splash.points);
    this.player.group.visible = false;
    this.warpEl.className = "warp";
    this.hud.className = "hud";
    this.hud.hidden = true;
    host.append(this.warpEl, this.hud);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI / 2.1;
    this.controls.minDistance = 10;
    this.home();
    this.world.onCentre = () => this.showCentre();
    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
    this.scene.fog = this.fog;
    this.listenClicks();
    this.listenPlayer();
    let due = 0;
    this.renderer.setAnimationLoop(() => {
      // hidden tab: nothing at all
      if (document.hidden) return;
      const idle = this.paused || !document.hasFocus() || (this.mode !== "player" && this.controls.autoRotate);
      const fps = idle ? IDLE_FPS : this.fpsLimit;
      const next = nextFrame(performance.now(), due, fps);
      if (next === null) return;
      due = next;
      const now = performance.now() / 1000;
      const dt = this.paused ? 0 : Math.min(0.1, this.lastFrame ? now - this.lastFrame : 0);
      this.lastFrame = now;
      if (this.mode === "player") {
        this.drive(dt);
        this.onFrame(dt);
      } else {
        this.step();
        this.zoomLimit();
        this.controls.update();
      }
      // the player stays in tiles: shown at grain 1 only
      this.player.group.visible = this.mode !== "free" && this.world.grain === 1;
      this.follow();
      // the haze starts past the world's far edge, wherever the camera is
      const dist = this.mode === "player" ? (this.player.view === "top" ? this.player.top.distance : 40) : this.camera.position.distanceTo(this.controls.target);
      this.fog.near = dist + this.world.side * 0.8;
      this.fog.far = dist + this.world.side * 2.5;
      this.world.update();
      this.actors.update(performance.now() / 1000, this.camera.position);
      this.sharpness(idle ? 0 : dt);
      this.effects.follow(this.controls.target, Math.min(this.world.side / 2 + 8, Math.max(dist * 0.9, 30)));
      this.applyClock(now);
      this.applyWeather(dist, now);
      this.skyDome.update(this.effects.sunDir, now);
      this.fires.update(this.controls.target, now);
      this.grass.feet(this.mode === "player" ? this.player.pos : HIGH);
      // through the long lens of the view from above, blades would only be specks
      this.grass.update(this.world, this.controls.target, this.camera.fov < 35 ? Infinity : this.camera.position.distanceTo(this.controls.target), now);
      this.filmLaunch(dt);
      this.effects.render();
    });
  }

  /** Pixels drawn per screen pixel: the screen's own at most, less when the frames take too long. */
  private ratio = Math.min(devicePixelRatio, 2);
  /** Menus : le temps s'arrête (le joueur, le jeu), la vue reste dessinée. */
  paused = false;
  /** Menus: images a second at most while playing (0: the screen's own rate). */
  fpsLimit: FpsLimit = 60;
  /** Menus: citizens drawn with their detailed model at most (the others are simple figures). */
  citizenDetail = 40;
  /** Menus : au plus tant de pixels par pixel d'écran (netteté). */
  private maxRatio = 2;
  /** Menus : luminosité (1 = comme dessiné). */
  set brightness(v: number) {
    this.brightnessK = v;
    this.renderer.toneMappingExposure = LIGHT.exposure * v * this.exposureK;
  }

  /** The game's clock: the hour of the light (`lightHour`) 0 to 24, season 0 (spring) to 3 (winter) with its fraction. */
  setClock(hour: number, season: number): void {
    this.clock = { hour, season };
  }

  /** Each frame: the light, the sky, the haze and the season of the hour. */
  private applyClock(now: number): void {
    const k = this.clock;
    if (!k) return;
    const d = daylight(k.hour, k.season);
    this.effects.setDaylight(d);
    this.skyDome.setColors(d.horizon, d.mid, d.top, d.sun, d.night);
    (this.scene.background as THREE.Color).copy(d.horizon);
    this.fog.color.copy(d.horizon);
    this.exposureK = d.exposure;
    this.renderer.toneMappingExposure = LIGHT.exposure * this.brightnessK * d.exposure;
    this.fires.night = WALL_NIGHT.value = d.night;
    // the village at night: a fire or a lit chimney close to him
    const { x, z } = this.player.pos;
    this.player.atHome = d.night > 0.5 && this.homeFires.some((f) => Math.hypot(f.x - x, f.z - z) < 10);
    WATER_SKY.copy(d.mid);
    // the lamp of his suit, at night: low and a little before him, so it throws a pool of light where he walks
    const way = this.player.facing;
    this.lamp.intensity = this.mode === "player" ? 3.4 * d.night : 0;
    this.lamp.position.set(this.player.pos.x + Math.sin(way) * 1.7, this.player.pos.y + 1.05, this.player.pos.z + Math.cos(way) * 1.7);
    seasonLook(Math.floor(k.season), k.season - Math.floor(k.season));
    this.fall.update(this.controls.target, this.camera.position.distanceTo(this.controls.target), now, this.mode === "player" ? this.player.pos : null);
  }
  /** The camera of the free view, kept while the launch borrows it. */
  private launchBase: THREE.Vector3 | null = null;

  private filmLaunch(dt: number): void {
    if (!this.launch.running) return void (this.launchBase = null);
    // the player's camera is placed again each frame; the free view's one is remembered
    const from = this.mode === "player" ? this.camera.position.clone() : (this.launchBase ??= this.camera.position.clone());
    this.launch.update(dt, this.camera, from, this.controls.target);
  }

  /** The weather of the view, `power` from 0 to 1 (the rules will call it). */
  setWeather(kind: WeatherKind, power = 1): void {
    this.weather.set(kind, power);
  }

  /** The buildings that light the night: their middle, ground height and radius (tiles). */
  setLights(pools: LightPool[]): void {
    this.lights.set(pools, (x, z) => this.world.groundAt(x, z)?.y);
  }

  /** Land not revealed lies under clouds; null: everything is seen. `revealed(x, y)` is in tiles. */
  setFogOfWar(revealed: Revealed | null): void {
    this.fogOfWar.set(revealed);
  }

  /** After the hour's light: the weather greys it, the launch darkens it. */
  private applyWeather(dist: number, now: number): void {
    const sky = this.scene.background as THREE.Color;
    if (!this.clock) sky.setHex(SKY), this.fog.color.setHex(SKY);
    this.weather.update(this.controls.target, now);
    this.weather.tint(sky);
    this.weather.tint(this.fog.color);
    const dark = this.launch.dark;
    // the clouds of the unknown step aside for the launch: the sky is the show
    const veiled = this.fogOfWar.active && !this.launch.running;
    if (dark > 0) {
      // up to space: the sky goes deep blue and the stars come
      const deep = (c: number) => new THREE.Color(c);
      sky.lerp(deep(0x0a1026), dark);
      this.fog.color.lerp(deep(0x1a2448), dark);
      this.skyDome.setColors(deep(0x1a2448).lerp(deep(HORIZON), 1 - dark), deep(0x0c1433).lerp(deep(0x9fc0dc), 1 - dark), deep(0x02030a).lerp(deep(0x4a7fb5), 1 - dark), deep(0x8899bb), dark);
    }
    this.skyDome.mesh.visible = this.weather.haze() > 0.6 && !veiled;
    const haze = this.weather.haze();
    if (haze < 1) {
      // in thick fog the haze starts near the one who looks
      const t = 1 - haze;
      // a veil already on the ground looked at, from above too
      this.fog.near += (Math.max(2, dist - 22) - this.fog.near) * t;
      this.fog.far += (dist + 30 - this.fog.far) * t;
    }
    this.lights.update(WALL_NIGHT.value);
    if (this.launch.running) this.fogOfWar.mesh.visible = false;
    else if (veiled) {
      // the unknown, the void round the map and the sky are one mist
      this.fogOfWar.color.copy(this.fog.color).lerp(new THREE.Color(0xdde4ec), 0.55).multiplyScalar(1 - 0.75 * WALL_NIGHT.value);
      sky.copy(this.fogOfWar.color);
    }
    this.fogOfWar.update(this.controls.target, this.world.top(this.world.centre?.lvl[0] ?? 0), dist, now);
  }

  /** Menus : règle la netteté (pixels dessinés par pixel d'écran, au plus). */
  setSharpness(v: number): void {
    this.maxRatio = v;
    this.ratio = Math.min(this.ratio, v);
    this.renderer.setPixelRatio(this.ratio);
    this.effects.resize(this.host.clientWidth, this.host.clientHeight);
  }
  private slow = 0;
  private fast = 0;
  private sharpness(dt: number): void {
    // while the world loads, the frames are slow for another reason
    if (dt <= 0 || dt >= 0.1 || this.world.progress().busy) {
      this.slow = 0;
      return;
    }
    const most = Math.min(devicePixelRatio, 2, this.maxRatio), least = Math.min(most, 0.8);
    // under 40 images a second for a second: fewer pixels; over 57 for five seconds: more again
    // (with a limit, the same shares of the limit: a capped frame is not a slow one)
    const slow = this.fpsLimit ? Math.max(1 / 40, 1.5 / this.fpsLimit) : 1 / 40;
    const fast = this.fpsLimit ? Math.max(1 / 57, 1.1 / this.fpsLimit) : 1 / 57;
    this.slow = dt > slow ? this.slow + dt : Math.max(0, this.slow - dt);
    this.fast = dt < fast ? this.fast + dt : 0;
    let to = this.ratio;
    if (this.slow > 1.5) to = Math.max(least, this.ratio * 0.85), this.slow = 0;
    else if (this.fast > 5) to = Math.min(most, this.ratio * 1.1), this.fast = 0;
    if (Math.abs(to - this.ratio) < 0.01) return;
    this.ratio = to;
    this.renderer.setPixelRatio(to);
    this.effects.resize(this.host.clientWidth, this.host.clientHeight);
  }

  /** The graphics chip's name, when the browser says it (menus: the first quality). */
  gpuName(): string {
    const gl = this.renderer.getContext(), info = gl.getExtension("WEBGL_debug_renderer_info");
    return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  }

  /** Sun shadows on the ground, the buildings and the characters. */
  set shadows(on: boolean) {
    this.effects.shadows = on;
    this.world.shadows = on;
    if (this.houses) this.houses.castShadow = this.houses.receiveShadow = on;
    this.real.traverse((o) => (o.castShadow = o.receiveShadow = on));
    this.actors.group.traverse((o) => (o.castShadow = on));
  }

  set spin(on: boolean) {
    this.controls.autoRotate = on;
  }

  // ---------- player ----------

  private ground = (x: number, z: number) => this.world.groundAt(x, z);

  /** One frame of the player: its moves, then the camera; the world follows it. */
  private drive(dt: number): void {
    this.player.update(dt, this.ground);
    this.controls.target.copy(this.player.focus);
    this.player.place(this.camera, this.ground);
  }

  /** The user takes the character, where the view looks (on the nearest dry land). */
  play(): void {
    if (this.mode !== "free" || this.warping) return;
    this.warp(() => {
      this.glide = null;
      this.setGrain(1);
      const t = this.controls.target;
      this.player.spawn(t.x, t.z);
      this.setMode("player");
      this.arrive();
    });
  }

  /** Back to the free view, above the player. */
  leave(): void {
    if (this.mode === "free" || this.warping) return;
    this.warp(() => {
      this.setGrain(1);
      const p = this.player.focus;
      this.setMode("free");
      this.controls.target.copy(p);
      this.camera.position.set(p.x + 60, p.y + 55, p.z + 60);
    });
  }

  /** High above the player, which stays where it is; zooming in stops at a height until Escape. */
  toSatellite(): void {
    if (this.mode !== "player" || this.warping) return;
    this.warp(() => {
      const p = this.player.focus;
      this.setMode("satellite");
      const h = this.limit() * 0.45;
      this.controls.target.set(p.x, p.y, p.z);
      this.camera.position.set(p.x, p.y + h, p.z + h * 0.3);
    });
  }

  /** From the satellite view back to the player, the view as it was. */
  backToPlayer(): void {
    if (this.mode !== "satellite" || this.warping) return;
    this.warp(() => {
      this.glide = null;
      this.setGrain(1);
      // back near the character, not at the far end where the satellite view started
      this.player.dist = Math.min(this.player.opts.far, 8);
      this.setMode("player");
    });
  }

  private setMode(mode: Mode): void {
    this.mode = mode;
    const player = mode === "player";
    this.controls.enabled = !player;
    // the satellite view does not come down to the ground
    this.controls.minDistance = mode === "satellite" ? Math.max(120, this.world.side * 0.25) : 10;
    if (mode === "player") this.controls.autoRotate = false;
    // the camera comes near the character's eyes
    this.camera.near = player ? 0.05 : 1;
    if (!player) this.camera.fov = FOV;
    this.camera.updateProjectionMatrix();
    this.hud.hidden = mode !== "satellite";
    this.hud.textContent = "Vue du ciel · le joueur attend · Échap : revenir";
    this.onMode(mode);
  }

  /** Coming into the world: the camera falls through clouds that open; the game's screen waits for the ground. */
  private arrive(): void {
    this.player.top.arrive();
    const clouds = document.createElement("div");
    clouds.className = "arrive";
    clouds.append(...Array.from({ length: 5 }, () => document.createElement("i")));
    this.host.append(clouds);
    this.host.classList.add("arriving");
    setTimeout(() => this.host.classList.remove("arriving"), 2300);
    setTimeout(() => clouds.remove(), 3000);
  }

  /** A change of view is under way: play() and leave() are ignored until it ends. */
  get busy(): boolean {
    return this.warping;
  }

  /** From one view to another: the picture sinks into the dark, `mid` changes it, it comes back. */
  private warp(mid: () => void): void {
    this.warping = true;
    this.host.classList.add("warping");
    setTimeout(() => {
      mid();
      this.host.classList.remove("warping");
      setTimeout(() => (this.warping = false), WARP_MS);
    }, WARP_MS);
  }

  /** Mouse and wheel of the player view: drag to look around, wheel to zoom. */
  private listenPlayer(): void {
    const el = this.renderer.domElement;
    let drag = false;
    el.addEventListener("pointerdown", (e) => {
      if (this.mode !== "player") return;
      drag = true;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener("pointermove", (e) => {
      if (drag && this.mode === "player") this.player.look(e.movementX, e.movementY);
    });
    const stop = () => (drag = false);
    el.addEventListener("pointerup", stop);
    el.addEventListener("pointercancel", stop);
    el.addEventListener("contextmenu", (e) => this.mode === "player" && e.preventDefault());
    el.addEventListener("wheel", (e) => {
      if (this.mode !== "player") return;
      e.preventDefault();
      // lines or pages (some mice) count as notches of 100 pixels
      const px = e.deltaMode ? Math.sign(e.deltaY) * 100 : e.deltaY;
      if (this.player.zoom(px)) this.toSatellite();
    }, { passive: false });
  }

  /** Camera back above the centre. */
  home(): void {
    this.glide = null;
    this.setGrain(1);
    this.world.moveTo(0, 0);
    this.controls.target.set(0, 0, 0);
    this.camera.position.set(100, 90, 100);
  }

  /** Straight above the world, high enough to see all of it. */
  satellite(): void {
    this.glide = null;
    // a little under the limit, so the grain stays
    const h = this.limit() * 0.92;
    const { ox, oy } = this.world;
    this.controls.target.set(ox, 0, oy);
    // a hair off the vertical, or the orbit loses its way
    this.camera.position.set(ox, h, oy + 0.01);
  }

  /** Farthest distance of the camera: straight above, the whole drawn world just fills the view. */
  private limit(): number {
    const fov = THREE.MathUtils.degToRad(this.camera.fov) / 2;
    const fit = Math.min(1, this.camera.aspect);
    return ((this.world.side / 2 + 8) / Math.tan(fov) / fit) * 1.08 + 40;
  }

  /**
   * The zoom stops at `limit`, so the view never goes past the drawn world. At
   * the limit the grain doubles (one unit = 2× more tiles, like the 2D fly menu's
   * mapGridMod): the world drawn covers 2× more ground, and the camera comes 2×
   * nearer to show the same picture. Zooming back in under 30 % of the limit halves it.
   */
  private zoomLimit(): void {
    if (!this.world.side) return; // no world yet
    const L = this.limit();
    const i = GRAINS.indexOf(this.world.grain);
    // past the coarsest grain the picture can't grow: the camera goes a little farther instead
    this.controls.maxDistance = i === GRAINS.length - 1 ? L * FAR_OUT : L;
    const dist = this.camera.position.distanceTo(this.controls.target);
    if (dist > L * 0.97 && i < GRAINS.length - 1) this.setGrain(GRAINS[i + 1]);
    else if (dist < L * 0.3 && i > 0) this.setGrain(GRAINS[i - 1]);
  }

  /**
   * Changes the grain and keeps the picture: the target, the camera and the
   * heights all shrink (or grow) by old / new grain around unit 0, so the same
   * place stays under the same pixel; the world recentres on the target.
   */
  setGrain(grain: number): void {
    const f = this.world.grain / grain;
    if (f === 1) return;
    this.controls.target.multiplyScalar(f);
    this.camera.position.multiplyScalar(f);
    if (this.glide) {
      this.glide.from.multiplyScalar(f);
      this.glide.to.multiplyScalar(f);
    }
    this.world.setGrain(grain, this.controls.target.x, this.controls.target.z);
  }

  /** A new world of `chunks` × `chunks` chunks around the view; the camera stays where it is. */
  start(conf: MapConf, chunks: number, city: boolean): void {
    this.waterLvl = conf.world.waterLvl;
    this.world.start(conf, chunks, city);
    const side = this.world.side;
    this.controls.maxDistance = this.limit();
    this.camera.far = side * 8;
    this.camera.updateProjectionMatrix();
    this.showBase(side);
    // a new terrain under the player: it lands on it again
    if (this.mode !== "free") this.player.spawn(this.player.pos.x, this.player.pos.z);
  }

  /** A drawing of the game that lives in the world by itself (the flocks). */
  add(drawing: THREE.Object3D): void {
    this.scene.add(drawing);
  }

  /** Lights that stay in the scene whatever group is hidden: when their number changes, every material is compiled again. */
  keepLights(lights: THREE.Light[]): void {
    this.scene.add(...lights);
  }

  /** The point the view looks at. */
  get viewPoint(): THREE.Vector3 {
    return this.controls.target;
  }

  /** Moves the camera and its target by (dx, dz) tiles, and dy up. */
  pan(dx: number, dz: number, dy = 0): void {
    const d = new THREE.Vector3(dx, dy, dz);
    this.controls.target.add(d);
    this.camera.position.add(d);
  }

  /** A click (not a drag) on the map glides the view to the clicked point. */
  private listenClicks(): void {
    const el = this.renderer.domElement;
    let down: { x: number; y: number; t: number } | null = null;
    el.addEventListener("pointerdown", (e) => {
      down = e.button === 0 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
    });
    el.addEventListener("pointerup", (e) => {
      if (!down || e.button !== 0 || this.mode === "player") return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      const long = performance.now() - down.t > 500;
      down = null;
      if (moved > 5 || long) return;
      const r = el.getBoundingClientRect();
      const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this.ray.setFromCamera(ndc, this.camera);
      const hit = this.world.pick(this.ray);
      if (hit) this.goTo(hit.x, hit.z, hit.y);
    });
  }

  /**
   * Glides the camera and its target to the point (x, y, z), on the ground, so
   * the rotation turns around it; the camera keeps its angle and distance. The
   * world follows and loads the chunks around it.
   */
  goTo(x: number, z: number, y = 0): void {
    this.glide = { from: this.controls.target.clone(), to: new THREE.Vector3(x, y, z), t0: performance.now() };
  }

  private step(): void {
    const g = this.glide;
    if (!g) return;
    const t = Math.min(1, (performance.now() - g.t0) / 450);
    const e = t * t * (3 - 2 * t);
    const now = g.from.clone().lerp(g.to, e).sub(this.controls.target);
    this.pan(now.x, now.z, now.y);
    if (t === 1) this.glide = null;
  }

  /** A slab of earth under the world, a little wider, so its edge has a border. */
  private showBase(side: number): void {
    if (this.base) {
      this.scene.remove(this.base);
      this.base.geometry.dispose();
      (this.base.material as THREE.Material).dispose();
    }
    const edge = 6, depth = 12;
    this.base = new THREE.Mesh(
      new THREE.BoxGeometry(side + 2 * edge, depth, side + 2 * edge),
      new THREE.MeshLambertMaterial({ color: 0x5a4330 }),
    );
    // tile x covers x - 0.5 .. x + 0.5, so the world spans -side/2 - 0.5 .. side/2 - 0.5
    this.base.position.set(-0.5, -depth / 2, -0.5);
    this.scene.add(this.base);
  }

  /** The world is centred on the chunk corner nearest the view's target, and its base under it. */
  private follow(): void {
    const t = this.controls.target;
    this.world.moveTo(t.x, t.z);
    if (this.base) this.base.position.set(this.world.ox - 0.5, this.base.position.y, this.world.oy - 0.5);
  }

  private resize(): void {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.effects?.resize(w, h);
  }

  /** Buildings and characters on the centre area (step 1, its city's changes in it). */
  private showCentre(): void {
    this.grass.reset();
    if (this.houses) {
      this.scene.remove(this.houses);
      (this.houses.material as THREE.Material).dispose();
      this.houses.dispose();
      this.houses = null;
    }
    for (const o of [...this.real.children]) {
      (o as THREE.Mesh).geometry.dispose();
      this.real.remove(o);
    }
    if (!this.real.parent) this.scene.add(this.real);
    const r = this.world.centre;
    // the city and the characters are tiles: shown at grain 1 only
    if (!r || !this.world.ready || this.world.grain !== 1) {
      this.fires.set(this.homeFires = []);
      this.actors.place({ size: 1, top: [0], lvl: [0], dry: [0], spawn: [] });
      return;
    }
    const n = r.size * r.size;
    const top = (i: number) => this.world.top(r.lvl[i]);
    const building = r.building;
    const m = new THREE.Matrix4();
    const color = new THREE.Color();

    // real buildings: their Voxel Building look, the floor on the top of their (flattened) level
    const meshes = this.world.city?.meshes ?? [];
    const realIds = new Set(meshes.map((b) => b.id + 1));
    const fires: Fire[] = [];
    for (const b of meshes) {
      for (let i = 0; i < b.fires.length; i += 4) {
        fires.push({ x: b.fires[i], y: this.world.top(b.lvl) + b.fires[i + 1], z: b.fires[i + 2], size: b.fires[i + 3] });
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(b.positions, 3));
      g.setAttribute("normal", new THREE.BufferAttribute(b.normals, 3));
      g.setAttribute("color", new THREE.BufferAttribute(b.colors, 3));
      g.setAttribute("aFx", new THREE.BufferAttribute(b.fx, 4));
      g.setIndex(new THREE.BufferAttribute(b.index, 1));
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, this.realMaterial);
      mesh.position.y = this.world.top(b.lvl);
      mesh.castShadow = mesh.receiveShadow = this.effects.shadows;
      mesh.name = b.look;
      this.real.add(mesh);
    }

    this.fires.set(this.homeFires = fires);

    // the other buildings (preview blocks): 2 to 4 tiles high, one colour per building
    const built = building ? building.reduce((a, b) => a + (b && !realIds.has(b) ? 1 : 0), 0) : 0;
    if (building && built) {
      const mat = new THREE.MeshPhongMaterial({ shininess: 0, specular: 0x000000 });
      addWallTexture(mat);
      this.houses = new THREE.InstancedMesh(this.box, mat, built);
      let k = 0;
      for (let i = 0; i < n; i++) {
        const b = building[i];
        if (!b || realIds.has(b)) continue;
        const h = (2 + ((b * 7) % 3)) * WALL_STRETCH, base = top(i);
        m.makeScale(1, h, 1).setPosition(r.x + (i % r.size), base + h / 2, r.y + Math.floor(i / r.size));
        this.houses.setMatrixAt(k, m);
        this.houses.setColorAt(k++, color.setHex(WALLS[b % WALLS.length]));
      }
      this.houses.frustumCulled = false;
      this.houses.castShadow = this.houses.receiveShadow = this.effects.shadows;
      this.scene.add(this.houses);
    }

    // characters walk on dry land (peak type 1 is a river) outside the buildings, and appear away from the edges.
    // The area is centred on tile 0, so the characters' "column - size / 2" is the world tile.
    const ground: Ground = {
      size: r.size,
      top: Float32Array.from({ length: n }, (_, i) => top(i)),
      lvl: Int32Array.from({ length: n }, (_, i) => Math.round(r.lvl[i])),
      dry: Uint8Array.from({ length: n }, (_, i) => +(Math.floor(r.fLvl[i]) >= this.waterLvl && r.peakType[i] !== 1 && !building?.[i] && !this.world.isTrunk(r.item[i]))),
      spawn: [],
      at: (x, z) => this.world.groundAt(x, z)?.y,
    };
    const margin = Math.floor(r.size / 8);
    for (let z = margin; z < r.size - margin; z++) {
      for (let x = margin; x < r.size - margin; x++) {
        if (ground.dry[z * r.size + x]) ground.spawn.push(z * r.size + x);
      }
    }
    this.actors.place(ground);
  }
}
