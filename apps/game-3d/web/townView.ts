/**
 * The second towns as true places on the map: houses that rise around a fire, the cart of the settlers,
 * the building of their speciality, and their people walking. Only the drawing (townLife.ts holds them).
 */
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { SPECIALITY, townHomes, townPeople, townRank } from "@iso-engine/game/townLife.ts";
import type { GameState, Rules } from "@iso-engine/game/types.ts";
import { placeable } from "@iso-game/3d/placeable.ts";
import { Crowd } from "./crowd.ts";
import { geometryOf, modelOf } from "./works.ts";

const MOST_WALKERS = 40, TRADES = ["none", "farmer", "builder", "cook"] as const;
/** Where the houses stand around the middle, the nearest first. */
const SPOTS: [number, number][] = [-2, -1, 0, 1, 2].flatMap((y) => [-2, -1, 0, 1, 2].map((x): [number, number] => [x * 4, y * 4]))
  .filter(([x, y]) => x || y).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));

export class TownView {
  readonly group = new THREE.Group();
  private key = "";
  private walkers = new Crowd(MOST_WALKERS);
  private houses = new THREE.Group();
  private at = new THREE.Vector3();

  constructor(private height: (x: number, z: number) => number | null, private material: THREE.Material) {
    this.group.add(this.houses, ...this.walkers.meshes);
    for (const m of this.walkers.meshes) m.frustumCulled = false;
  }

  private put(rules: Rules, build: string, x: number, z: number, age: number): boolean {
    const def = rules.builds.find((b) => b.id === build), seed = Math.abs(x * 7 + z), y = this.height(x, z);
    // the drawing of a build is not always its `building` (huts have variants): the same choice as at the camp
    const model = def && modelOf(def, seed, age);
    if (!model || y === null) return false;
    const mesh = new THREE.Mesh(geometryOf(placeable(model, { x: 0, y: 0, r: 0, seed })), this.material);
    mesh.position.set(x + 0.5, y + 0.03, z + 0.5);
    this.houses.add(mesh);
    return true;
  }

  update(s: GameState, rules: Rules): void {
    const towns = s.towns ?? [];
    const key = towns.map((t) => `${t.id}:${townHomes(t)}:${townRank(t)}`).join(" ");
    if (key !== this.key) {
      for (const m of this.houses.children) (m as THREE.Mesh).geometry.dispose();
      this.houses.clear();
      let all = true;
      for (const t of towns) {
        all = this.put(rules, "campfire", t.x, t.y, s.age) && all;
        for (let i = 0; i < townHomes(t) && i < SPOTS.length; i++) {
          this.put(rules, townRank(t) >= 3 && i % 2 === 0 ? "timberhouse" : "hut", t.x + SPOTS[i][0], t.y + SPOTS[i][1], s.age);
        }
        this.put(rules, "carriage", t.x + 2, t.y + 1, s.age);
        this.put(rules, SPECIALITY[t.biome]?.build ?? "woodpile", t.x - 10, t.y + 2, s.age);
        if (townRank(t) >= 2) this.put(rules, "woodpile", t.x + 10, t.y - 2, s.age);
      }
      // the ground of a far town may not be loaded yet: tried again at the next look
      this.key = all ? key : "";
    }
    const now = performance.now() / 1000;
    let n = 0;
    for (const t of towns) {
      for (let i = 0; i < townPeople(t) && n < MOST_WALKERS; i++) {
        const a = now * 0.12 * (i % 2 ? 1 : -1) + i * 2.4, r = 2 + (i % 4) * 1.6;
        const x = t.x + 0.5 + Math.cos(a) * r, z = t.y + 0.5 + Math.sin(a) * r;
        const turn = Math.atan2(-Math.sin(a), Math.cos(a)) + (i % 2 ? 0 : Math.PI);
        this.walkers.put(n++, this.at.set(x, this.height(x, z) ?? 0, z), turn, 0.85, TRADES[i % TRADES.length], i + t.id, true);
      }
    }
    this.walkers.done(n, now);
  }
}
