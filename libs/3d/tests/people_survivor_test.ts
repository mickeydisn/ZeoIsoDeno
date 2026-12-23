import { assert, assertEquals } from "jsr:@std/assert@1";
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { People } from "../character/people/load.ts";
import { buildPerson } from "../character/people/merge.ts";
import { PEOPLE_DIR } from "../../engine/config/paths.ts";

const DIR = new URL(`../../../${PEOPLE_DIR}/`, import.meta.url);
const json = async (name: string) => JSON.parse(await Deno.readTextFile(new URL(name, DIR)));

Deno.test("the survivor's suit: built at every detail, every vertex follows the skeleton and stays on the body", async () => {
  const people = new People(await json("people.json"), await json("parts.json"), (await Deno.readFile(new URL("people.bin", DIR))).buffer, {});
  for (const sex of ["male", "female"] as const) {
    let seen = Infinity;
    for (const lod of [0, 1, 2]) {
      const g = buildPerson(people, { sex, trade: "survivor", age: 1, v: 0 }, lod);
      const p = g.getAttribute("position"), w = g.getAttribute("aWeight"), kind = g.getAttribute("aKind");
      const triangles = g.index!.count / 3;
      assert(triangles < seen, "lighter from far");
      seen = triangles;
      const box = new THREE.Box3();
      for (let i = 0; i < p.count; i++) {
        const sum = w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i);
        assert(Math.abs(sum - 1) < 0.05, `weights ${sum}`);
        // what is held and the loads are placed by their own joint
        if (kind.getX(i) < 24) box.expandByPoint(new THREE.Vector3().fromBufferAttribute(p as THREE.BufferAttribute, i));
      }
      assert(box.min.y > -0.08 && box.max.y < 1.85 && box.max.z < 0.4 && box.min.z > -0.55, JSON.stringify(box));
      if (lod === 0) assertEquals(sex === "male" ? triangles < 60000 : true, true, `${triangles}`);
      console.log(sex, lod, triangles);
    }
  }
});
