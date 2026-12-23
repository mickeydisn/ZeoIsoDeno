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
import { polesOf, wiresOf } from "../../../../../../libs/engine/game/wires.ts";
import { armThings, BeltGoods, beltThings } from "./belts.ts";
import { Gliders } from "./motion.ts";
import { Movers } from "./movers.ts";
import { type Earthworks, earthSides, familyOf, type Land, pathThings, type Ramp, rampsOf } from "./paths.ts";
import { lineThings, TrainThings } from "./trains.ts";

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
  private trains: TrainThings;
  private movers: Movers;
  private goods = new BeltGoods();
  private ramps = new Map<string, Ramp>();
  private laid = "";
  private lines = "";

  constructor(private land: Land, private works: () => Earthworks = () => new Map()) {
    this.gliders = new Gliders(() => this.land);
    this.trains = new TrainThings(this.gliders);
    this.movers = new Movers(this.gliders, () => this.land);
  }

  update(s: GameState, rules: Rules, now: number): NetworkFrame {
    const groups: Record<string, SceneThing[]> = {};
    const paths = Object.entries(s.paths).join(";"), works = this.works();
    const laid = `${paths}|${Object.keys(s.bridges).join()}|${s.placed.length}|${s.belts?.map((b) => `${b.tiles.length}/${b.under?.join() ?? ""}`).join()}|${works.size}`;
    if (laid !== this.laid) {
      this.laid = laid;
      this.ramps = rampsOf(s.paths, this.land);
      groups["net:paths"] = [...pathThings(s, this.land, this.ramps), ...beltThings(s, this.land), ...earthSides(works, this.land)];
    }
    // stations, signals (red while a train holds them), poles and wires
    const held = s.rail?.trains.map((t) => `${Math.floor(t.at)}:${t.clear}`).join() ?? "";
    const stations = s.rail?.stations.map((st) => `${st.name}${st.x},${st.y}`).join() ?? "";
    const rails = Object.values(s.paths).some((t) => familyOf(t) === "rail");
    const lines = `${laid}|${stations}|${rails ? held : ""}|${s.placed.filter((p) => p.built).length}`;
    if (lines !== this.lines) {
      this.lines = lines;
      groups["net:lines"] = [...lineThings(s, this.ramps), ...wireThings(s, rules)];
    }
    groups["net:arms"] = armThings(s, rules);
    const moving = [...this.trains.things(s, this.ramps, this.land, now), ...this.movers.things(s, rules, now)];
    this.gliders.keep(moving.map((m) => m.id));
    groups["net:moving"] = moving;
    return { groups, items: this.goods.update(s, now) };
  }
}
