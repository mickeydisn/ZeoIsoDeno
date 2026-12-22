/**
 * Tells the sound what the 3D world is like: the player's and the near citizens' footsteps, the place looked at
 * (forest, water, village), the night and the age. The sounds themselves are in libs/web/gameUi/sound/.
 */
import { clockOf } from "@iso-engine/game/clock.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import type { ChunkWorld } from "@iso-game/3d/chunks.ts";
import { daylight } from "../../../libs/3d/look/daylight.ts";
import { groundKind, type MachineKind, machineKind, type Sound, StepMeter, workshopLoudness } from "../../../libs/web/gameUi/sound.ts";

/** Citizens are heard from this far, in tiles, and softly. */
const HEAR = 6, SOFT = 0.35;
/** Seconds between two looks around. */
const LOOK = 1.2;
const PLAYER = -1;

export class SoundScape {
  private steps = new StepMeter();
  private wait = 0;

  constructor(private sound: Sound, private world: ChunkWorld) {}

  /** `feet`: the player's feet in the scene; `me`: its place in the rules. */
  update(dt: number, state: GameState, rules: Rules, feet: { x: number; y: number; z: number }, me: { x: number; y: number }): void {
    const winter = clockOf(state.time, rules.settings).season === 3;
    const under = this.world.groundAt(feet.x, feet.z);
    // in the air (a jump, a fall): no foot on the ground
    if (this.steps.moved(PLAYER, feet.x, feet.z) && under && feet.y - under.y < 0.15) {
      this.sound.step(this.groundUnder(state, feet.x, feet.z, winter));
    }
    for (const z of state.citizens) {
      const far = Math.hypot(z.x - me.x, z.y - me.y);
      if (this.steps.moved(z.id, z.x, z.y) && far < HEAR) this.sound.step(this.groundUnder(state, z.x + 0.5, z.y + 0.5, winter), SOFT * (1 - far / HEAR));
    }
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = LOOK;
    const k = clockOf(state.time, rules.settings);
    this.sound.setNight(daylight(k.hour, k.season + k.seasonT).night);
    this.sound.setAge(state.age);
    this.sound.setPlace(this.around(state, feet.x, feet.z, me));
  }

  /** What works near the player: the buildings at work (`working`), the fires, the belts and the rails. */
  machines(state: GameState, rules: Rules, working: ReadonlySet<number>, me: { x: number; y: number }): void {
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
      if ((kind === "rail" || kind === "erail") && state.links?.length) add("train", tile(key));
    }
    this.sound.setMachines(Object.fromEntries(Object.entries(places).map(([kind, at]) => [kind, workshopLoudness(me, at)])));
  }

  private groundUnder(state: GameState, x: number, z: number, snow: boolean) {
    const at = this.world.groundAt(x, z);
    const path = !!state.paths[`${Math.floor(x)},${Math.floor(z)}`];
    return groundKind({ dry: at?.dry ?? true, path, snow, color: this.world.colorAt(x, z) });
  }

  /** Trees, water and buildings around the player, looked at on a coarse grid. */
  private around(state: GameState, x: number, z: number, me: { x: number; y: number }) {
    let trees = 0, water = 0, n = 0;
    for (let dy = -9; dy <= 9; dy += 3) {
      for (let dx = -9; dx <= 9; dx += 3) {
        n++;
        if (this.world.groundAt(x + dx, z + dy)?.dry === false) water++;
        if (this.world.plantAt(Math.round(x) + dx, Math.round(z) + dy, true)?.sheet === "VoxTree") trees++;
      }
    }
    const houses = state.placed.filter((p) => p.built && Math.hypot((p.cells[0]?.x ?? 0) - me.x, (p.cells[0]?.y ?? 0) - me.y) < 14).length;
    return { forest: Math.min(1, trees / n * 4), water: Math.min(1, water / n * 4), village: Math.min(1, houses / 8), height: 0 };
  }
}
