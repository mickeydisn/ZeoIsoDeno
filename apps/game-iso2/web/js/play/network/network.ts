/**
 * The living network of a state, as things to draw, by owner of the draw list: the ways and belts (made again only
 * when they change), the lines (stations, signals, poles, wires), and everything that moves, as motions. Pure.
 *
 *   const net = new NetworkScene(land);
 *   const { groups, items } = net.update(state, rules, now);
 *   for (const [owner, things] of Object.entries(groups)) list.set(owner, things);
 */
import type { SceneItems, SceneMark, SceneThing } from "../../../../../../iso-game/protocol/scene.ts";
import type { GameState, Rules } from "../../../../../../libs/engine/game/types.ts";
import { courtStamp } from "../../../../../../libs/engine/game/people/courts.ts";
import { footLift } from "./climb.ts";
import { courtsOf } from "./courtSides.ts";
import { PathCache } from "./pathCache.ts";
import { polesOf, wiresOf } from "../../../../../../libs/engine/game/machines/wires.ts";
import { armThings, BeltGoods, beltThings } from "./belts.ts";
import { key, xy } from "./geo.ts";
import { type MonoState, MonoThings } from "./mono.ts";
import { MonoTrainThings } from "./monoTrains.ts";
import { Gliders } from "./motion.ts";
import { Movers } from "./movers.ts";
import { type Earthworks, earthSides, type Land, type Ramp, rampsOf } from "./paths.ts";

/** Px at zoom 1 of the top of a pole. */
const WIRE_UP = 50;

export interface NetworkFrame {
  /** By owner of the draw list: only the owners that may have changed. */
  groups: Record<string, SceneThing[]>;
  /** The goods of the belts, when they must be sent again. */
  items: SceneItems | null;
}

export function wireThings(s: GameState, rules: Rules): SceneMark[] {
  return wiresOf(polesOf(s.placed, rules)).map(([a, b]) => (
    { kind: "mark", id: `net:wire:${a.x},${a.y}:${b.x},${b.y}`, shape: "wire", from: [a.x, a.y], to: [b.x, b.y], up: WIRE_UP }
  ));
}

export class NetworkScene {
  private gliders: Gliders;
  private movers: Movers;
  private mono = new MonoThings();
  private monoTrains: MonoTrainThings;
  private goods = new BeltGoods();
  private ramps = new Map<string, Ramp>();
  private laid = -1;
  private lines = "";
  private land: Land;
  private state?: GameState;

  /** `natural`: the levels of the map itself, before any earthwork. `sides`: false when the page draws the banks of the graded land itself. */
  constructor(private natural: Land, private sides = true) {
    this.land = natural;
    this.gliders = new Gliders(() => this.land);
    this.monoTrains = new MonoTrainThings(this.gliders);
    this.movers = new Movers(this.gliders, () => this.land, (x, y) => this.deck(x, y));
  }

  /** The lift of a cart or a robot over a bridge, in the state of the last update. */
  private deck(x: number, y: number): number {
    return this.state ? footLift(this.state, this.natural, x, y) : 0;
  }

  private madeFor: unknown[] = [];
  private madeWorks: Earthworks = new Map();

  /** The levels moved, for the sides drawn here (none when the page draws them); `land` and `line` follow. */
  private graded(s: GameState): Earthworks {
    this.state = s;
    if (s.earth === this.madeFor[0] && s.canals === this.madeFor[1]) {
      return this.madeWorks;
    }
    this.madeFor = [s.earth, s.canals];
    const { earth, canals } = s, natural = this.natural;
    this.land = { ...natural, level: (x, y) => canals?.[key(x, y)] ?? earth?.[key(x, y)] ?? natural.level(x, y) };
    if (!this.sides) return this.madeWorks;
    return this.madeWorks = new Map(Object.entries({ ...earth, ...canals }).map(([k, to]) => [k, { from: natural.level(...xy(k)), to }]));
  }

  private paths = new PathCache();
  private laidFrom: unknown[] = [];
  /** Counts the changes of what is laid. */
  private laidNow = 0;
  private belted = "";
  /** A number that changes when what is laid does. Its lists are replaced and not changed (clone.ts). */
  private laidOf(s: GameState): number {
    const from = [s.paths, s.age, s.bridges, s.placed.length, s.belts, s.earth, s.decks, s.canals, courtsOf(s, this.land)];
    if (from.every((v, i) => v === this.laidFrom[i])) return this.laidNow;
    this.laidFrom = from;
    this.ramps = rampsOf(s.paths, this.land, s.ramps);
    const belted = `${s.placed.length}|${s.belts?.map((b) => `${b.tiles.length}/${b.under?.join() ?? ""}`).join()}|${courtStamp(s)}`;
    if (this.paths.update(s, this.land, this.ramps) || belted !== this.belted) this.laidNow++;
    this.belted = belted;
    return this.laidNow;
  }

  /** `now`: the clock of the game (ms), which goes `speed` times as fast as the `real` one. */
  update(s: GameState, rules: Rules, now: number, speed = 1, real = now): NetworkFrame {
    this.gliders.pace(speed);
    const groups: Record<string, SceneThing[]> = {};
    const works = this.graded(s), laid = this.laidOf(s);
    if (laid !== this.laid) {
      this.laid = laid;
      groups["net:paths"] = [...this.paths.things(), ...beltThings(s, this.land), ...this.sides ? earthSides(works, this.land) : []];
    }
    // the wires of the links between towns
    const lines = `${laid}|${s.placed.filter((p) => p.built).length}`;
    if (lines !== this.lines) {
      this.lines = lines;
      groups["net:lines"] = wireThings(s, rules);
    }
    groups["net:arms"] = armThings(s, rules);
    Object.assign(groups, this.mono.update(s as MonoState, this.land));
    const moving = [...this.monoTrains.things(s as MonoState, now), ...this.movers.things(s, rules, now)];
    this.gliders.keep(moving.map((m) => m.id));
    groups["net:moving"] = moving;
    return { groups, items: this.goods.update(s, real, speed) };
  }
}
