/**
 * Tells the sound what the world is like: the player's and the near citizens' footsteps, the place looked at
 * (forest, water, village), the night and the age. The sounds themselves are in ../sound/.
 */
import { clockOf } from "@iso-engine/game/clock.ts";
import type { GameState, Point, Rules } from "@iso-engine/game/types.ts";
import { bestTool } from "@iso-engine/game/tools.ts";
import { townTransport } from "@iso-engine/game/townTransport.ts";
import { alertsOf } from "../alerts.ts";
import { flowsNow } from "../flowsNow.ts";
import { GESTURE_TOOLS, type ToolTiers } from "../sound/toolHeads.ts";
import type { Life } from "../sound/wild.ts";
import type { GameScene } from "./scene.ts";
import { groundKind, type MachineKind, machineKind, newCauses, type Sound, StepMeter, workshopLoudness } from "../sound.ts";

/** Citizens are heard from this far, in tiles, and softly. */
const HEAR = 6, SOFT = 0.35;
/** Seconds between two looks around. */
const LOOK = 1.2;
const PLAYER = -1;

export class SoundScape {
  private steps = new StepMeter();
  private wait = 0;
  /** The causes already shouted, and the time to the next look at the village. */
  private heard: Set<string> | null = null;
  private listenIn = 0;

  constructor(private sound: Sound, private scene: GameScene) {}

  /** `me`: the player's place in the rules; `height`: how far above the ground it is heard from. */
  update(dt: number, state: GameState, rules: Rules, me: Point, height = 0): void {
    const feet = this.scene.player.pos;
    const winter = clockOf(state.time, rules.settings).season === 3;
    // in the air (a jump, a fall): no foot on the ground
    if (this.steps.moved(PLAYER, feet.x, feet.y) && this.scene.player.grounded) {
      this.sound.step(this.groundUnder(state, feet.x, feet.y, winter));
    }
    for (const z of state.citizens) {
      const far = Math.hypot(z.x - me.x, z.y - me.y);
      if (this.steps.moved(z.id, z.x, z.y) && far < HEAR) this.sound.step(this.groundUnder(state, z.x + 0.5, z.y + 0.5, winter), SOFT * (1 - far / HEAR), this.sound.side(z.x - me.x, z.y - me.y));
    }
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = LOOK;
    const k = clockOf(state.time, rules.settings);
    this.sound.setNight(this.scene.mood.night(k.hour, k.season + k.seasonT));
    this.sound.setAge(state.age);
    const place = { ...this.around(state, feet.x, feet.y, me), height: Math.max(height, this.sound.high()) };
    this.sound.setPlace(place);
    this.sound.setLife(this.life(state, rules, place, me, k.season));
    this.sound.setTools(this.tools(state, rules));
  }

  /** What comes from the village, looked at now and then: a new stuck cause, a workshop at work near by. */
  village(dt: number, state: GameState, rules: Rules, me: Point): void {
    this.listenIn -= dt;
    if (this.listenIn > 0) return;
    this.listenIn = LOOK;
    const stuck = alertsOf(state, rules, (code) => code).filter((a) => a.level === "stuck").map((a) => a.code);
    if (newCauses(this.heard, stuck).length) this.sound.play("alert");
    this.heard = new Set(stuck);
    const working = flowsNow(state, rules).buildings.filter((f) => f.status === "ok" && rules.builds.find((b) => b.id === f.build)?.workshop);
    this.machines(state, rules, new Set(working.map((f) => f.id)), me);
  }

  /** Another game: its alerts were not heard yet. */
  forget(): void {
    this.heard = null;
  }

  /** What works near the player: the buildings at work (`working`), the fires, the belts and the rails. */
  private machines(state: GameState, rules: Rules, working: ReadonlySet<number>, me: { x: number; y: number }): void {
    const places: Partial<Record<MachineKind, { x: number; y: number }[]>> = {};
    const add = (kind: MachineKind, at: { x: number; y: number } | undefined) => at && (places[kind] ??= []).push(at);
    for (const b of state.placed) {
      if (!b.built) continue;
      const fire = b.build === "campfire";
      if (fire || working.has(b.id)) add(machineKind(b.build), b.cells[0]);
      else if (rules.builds.find((d) => d.id === b.build)?.power?.gives) add(machineKind(b.build), b.cells[0]);
    }
    const tile = (key: string) => {
      const [x, y] = key.split(",").map(Number);
      return { x, y };
    };
    for (const belt of state.belts ?? []) for (const t of belt.tiles) add("belt", tile(t));
    // the trains run where the rails are
    for (const [key, kind] of Object.entries(state.paths)) {
      if ((kind === "rail" || kind === "erail") && townTransport(rules) && state.links?.length) add("train", tile(key));
    }
    this.sound.setMachines(Object.fromEntries(Object.entries(places).map(([kind, at]) => [kind, workshopLoudness(me, at)])));
  }

  /** People and beasts around, and the boats on the water (the player's, and those of the links). */
  private life(state: GameState, rules: Rules, place: { forest: number; water: number; height: number }, me: { x: number; y: number }, season: number): Life {
    const near = state.citizens.filter((c) => Math.hypot(c.x - me.x, c.y - me.y) < 16).length;
    const aboard = state.sail?.aboard;
    const beasts = state.placed.filter((p) => p.built && /pasture|stable|barn|coop|sheepfold|farm/.test(p.build));
    const boats = { hull: aboard ? 1 : 0, sail: aboard === "voilier" ? 0.8 : 0, paddle: 0, engine: 0 };
    // the cargo boats of the links pass when there is water around: sails, then paddle wheels, then engines
    if (place.water > 0 && townTransport(rules) && state.links?.length) {
      const loud = 0.6 * place.water;
      if (state.age >= 6) boats.engine = loud;
      else if (state.age >= 5) boats.paddle = loud;
      else boats.sail = Math.max(boats.sail, loud);
    }
    return {
      people: Math.min(1, near / 10),
      cattle: workshopLoudness(me, beasts.flatMap((p) => p.cells[0] ?? [])),
      forest: place.forest,
      water: place.water,
      height: place.height,
      boats,
      season,
    };
  }

  /** The tier of the best tool of each gesture. */
  private tools(state: GameState, rules: Rules): ToolTiers {
    return Object.fromEntries(Object.entries(GESTURE_TOOLS).map(([gesture, family]) => [gesture, bestTool(state, rules, family)?.use?.tier]));
  }

  private groundUnder(state: GameState, x: number, y: number, snow: boolean) {
    const path = !!state.paths[`${Math.floor(x)},${Math.floor(y)}`], { land } = this.scene;
    return groundKind({ dry: land.dryAt(x, y) ?? true, path, snow, color: land.colorAt(x, y) });
  }

  /** Trees, water and buildings around the player, looked at on a coarse grid. */
  private around(state: GameState, x: number, y: number, me: Point) {
    const { land } = this.scene;
    let trees = 0, water = 0, n = 0;
    for (let dy = -9; dy <= 9; dy += 3) {
      for (let dx = -9; dx <= 9; dx += 3) {
        n++;
        if (land.dryAt(x + dx, y + dy) === false) water++;
        if (land.plantAt(Math.round(x) + dx, Math.round(y) + dy, true)?.sheet === "VoxTree") trees++;
      }
    }
    const houses = state.placed.filter((p) => p.built && Math.hypot((p.cells[0]?.x ?? 0) - me.x, (p.cells[0]?.y ?? 0) - me.y) < 14).length;
    return { forest: Math.min(1, trees / n * 4), water: Math.min(1, water / n * 4), village: Math.min(1, houses / 8), height: 0 };
  }
}
