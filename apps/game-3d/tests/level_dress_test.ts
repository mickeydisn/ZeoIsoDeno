/** The look of levels 2 and 3, through its states without a browser. */
import { assert, assertEquals } from "@std/assert";
import { placeable, footprintSize } from "@iso-game/3d/placeable.ts";
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { levelGeometry, placePieces } from "../web/levelDress.ts";
import { type Family, piecesOf } from "@iso-engine/generator/voxelBuilding/placeable/levelPieces.ts";

function model(id: string): THREE.BufferGeometry {
  const m = placeable(id, { x: 0, y: 0, r: 0, seed: 1 }), g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(m.positions, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(m.normals, 3));
  g.setAttribute("color", new THREE.BufferAttribute(m.colors, 3));
  g.setAttribute("aFx", new THREE.BufferAttribute(m.fx, 4));
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  return g;
}

const CASES: [string, Family][] = [["hutte_mammouth", "house"], ["charpentier", "workshop"], ["tas_de_bois", "depot"], ["poste_cueilleur", "post"]];

Deno.test("levels: more at each level, in one mesh shared by all, never past the cells", () => {
  for (const [id, family] of CASES) {
    const source = model(id), { w, h } = footprintSize(id);
    const two = levelGeometry(source, 2, w, h, family), three = levelGeometry(source, 3, w, h, family);
    assert(two.getAttribute("position").count >= source.getAttribute("position").count, id);
    assertEquals(levelGeometry(source, 2, w, h, family), two);
    const p = three.getAttribute("position"), before = source.getAttribute("position");
    const reach = (a: typeof p, c: number, read: (i: number) => number) => Math.max(...Array.from({ length: a.count }, (_, i) => Math.abs(read(i) - c)));
    assert(reach(p, (w - 1) / 2, (i) => p.getX(i)) <= Math.max(w / 2, reach(before, (w - 1) / 2, (i) => before.getX(i))) + 1e-3, id);
    for (const i of Array.from(three.index!.array as Uint32Array)) assert(i < p.count);
    console.log(id, "pieces placed", placePieces(source, piecesOf(family, 3), w, h).length, "of", piecesOf(family, 3).length);
  }
});
