/** The scale table, and what the main drawings measure today beside it (printed, in P). */
import { assert } from "@std/assert";
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { placeable } from "@iso-game/3d/placeable.ts";
import { IN_P, P, SIZE } from "@iso-engine/generator/voxelBuilding/kits/scaleTable.ts";
import { locomotiveCar, wagonCar } from "../web/trainModels.ts";

/** Height of a drawn building without its smoke, in tiles (y is up). */
function height(id: string): number {
  const p = placeable(id, { seed: 1, r: 0, split: true }).positions;
  let lo = Infinity, hi = -Infinity;
  for (let i = 1; i < p.length; i += 3) (lo = Math.min(lo, p[i]), hi = Math.max(hi, p[i]));
  return hi - lo;
}

Deno.test("scale: the table holds together", () => {
  assert(IN_P.door > 1 && IN_P.door < IN_P.storey && IN_P.storey < IN_P.shopStorey, "a person goes through a door, a door fits in a storey");
  assert(IN_P.hut < IN_P.streetTreeMin && IN_P.streetTreeMax <= IN_P.forestTreeMax);
  assert(IN_P.wagonLength * P <= 2.45 && SIZE.door === +(IN_P.door * P).toFixed(3));
});

Deno.test("scale: today's main drawings, in P", () => {
  for (const id of ["hutte", "cabane_a", "charpentier", "forge", "machine_vapeur", "centrale"]) {
    const h = height(id);
    console.log(`${id}: high ${(h / P).toFixed(1)}`);
    assert(h > 0.8 * P, id);
  }
  for (const [name, car] of [["engine", locomotiveCar()], ["wagon", wagonCar()]] as const) {
    const s = new THREE.Box3().setFromObject(car.group).getSize(new THREE.Vector3());
    console.log(`${name}: ${(s.z / P).toFixed(1)} long, high ${(s.y / P).toFixed(1)}`);
  }
});
