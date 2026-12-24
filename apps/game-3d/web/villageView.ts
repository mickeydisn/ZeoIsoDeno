/**
 * The neighbour villages that received people (engine: settlers.ts): each one grows like a second town
 * (townView.ts draws it), and the groups and carts on the road (villageTrips.ts). Only the drawing.
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { placeOf } from "@iso-engine/game/parts.ts";
import { villagePeople, villageRank } from "@iso-engine/game/settlers.ts";
import { PER_HOME, TOWN_RANKS } from "@iso-engine/game/townLife.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import type { Town } from "@iso-engine/game/worldTypes.ts";
import type { ChunkWorld } from "../../../iso-game/3d/chunks.ts";
import { Crowd } from "./crowd.ts";
import { TownView } from "./townView.ts";
import { onRoad } from "@iso-engine/game/roadTrips.ts";
import { type Block, blocksGeometry } from "./townProps.ts";
import { geometryOf, modelOf } from "./works.ts";
import { placeable } from "@iso-game/3d/placeable.ts";

const MOST = 64;
/** The bundles on the cart that leaves. */
const BUNDLES: Block[] = [[-0.45, 0.45, -0.2, 0.55, 0.45, 0.55, "#b9a06a"], [0.05, 0.45, 0.15, 0.5, 0.55, 0.5, "#a8553c"], [-0.2, 0.9, -0.05, 0.4, 0.3, 0.4, "#e0cfa0"]];

/** A village as a town of the same rank, for the drawing: ids from 1000, apart from the towns of the player. */
export function villagesAsTowns(s: GameState, rules: Rules): Town[] {
  return (rules.neighbours ?? []).flatMap((def, i) => {
    const rank = villageRank(villagePeople(s, def.id));
    if (!rank || s.planet) return [];
    const at = placeOf(s, rules, def), people = TOWN_RANKS[rank][1], choice = s.neighbours?.[def.id]?.choice;
    return [{ id: 1000 + i, name: def.name, biome: def.biome, x: Math.round(at.x), y: Math.round(at.y), level: 1, stock: [], grows: [], acc: 0, people, homes: Math.ceil(people / PER_HOME), ...(choice ? { choice } : {}) }];
  });
}

export class VillageView {
  readonly group = new THREE.Group();
  private towns: TownView;
  private walkers = new Crowd(MOST);
  private carts = new THREE.Group();
  private cart: THREE.BufferGeometry | null = null;
  private bundles = blocksGeometry(BUNDLES);
  private at = new THREE.Vector3();

  constructor(private height: (x: number, z: number) => number | null, private material: THREE.Material, world?: ChunkWorld, shadows = false) {
    this.towns = new TownView(height, material, world, shadows);
    this.group.add(this.towns.group, this.carts, ...this.walkers.meshes);
    for (const m of this.walkers.meshes) m.frustumCulled = false;
  }

  /** Tiles under the villages: their trees and bushes are hidden. */
  get covered(): Set<string> {
    return this.towns.covered;
  }

  update(s: GameState, rules: Rules, now = performance.now() / 1000, me?: { x: number; y: number }): void {
    this.towns.update({ ...s, towns: villagesAsTowns(s, rules), links: [] }, rules, now, me);
    let n = 0, c = 0;
    for (const p of onRoad(s, rules)) {
      const y = this.height(p.x, p.y);
      if (y === null) continue; // that ground is not loaded
      if (p.kind === "walker") this.walkers.put(n++, this.at.set(p.x, y, p.y), p.turn, 1.05, n % 2 ? "farmer" : "builder", n, true);
      else {
        const def = rules.builds.find((b) => b.id === "carriage"), model = def && modelOf(def, 0, Math.max(s.age, def.age));
        if (!model) continue;
        this.cart ??= geometryOf(placeable(model, { x: 0, y: 0, r: 0, seed: 0 }));
        let mesh = this.carts.children[c] as THREE.Mesh | undefined;
        if (!mesh) this.carts.add(mesh = new THREE.Mesh(this.cart, this.material).add(new THREE.Mesh(this.bundles, this.material)) as THREE.Mesh);
        mesh.children[0].visible = !!p.loaded;
        mesh.position.set(p.x, y + 0.03, p.y);
        mesh.rotation.y = p.turn;
        mesh.visible = true;
        c++;
      }
    }
    this.walkers.done(n, now);
    for (let i = c; i < this.carts.children.length; i++) this.carts.children[i].visible = false;
  }
}
