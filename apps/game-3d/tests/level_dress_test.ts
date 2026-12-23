/** The look of levels 2 and 3, through its states without a browser. */
import { assert, assertEquals } from "@std/assert";
// @ts-types="npm:@types/three@0.128.0"
import * as THREE from "three";
import { levelBlocks, levelGeometry, TALLER } from "../web/levelDress.ts";

const model = () => {
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.translate(0, 0.5, 0);
  g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count * 3).fill(0.5), 3));
  g.setAttribute("aFx", new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count * 4), 4));
  return g;
};

Deno.test("levels: the drawing gets taller and more at each level, in one mesh shared by all", () => {
  const source = model(), two = levelGeometry(source, 2, 2, 2), three = levelGeometry(source, 3, 2, 2);
  assert(two.getAttribute("position").count > source.getAttribute("position").count);
  assert(three.index!.count > two.index!.count);
  assertEquals(levelGeometry(source, 2, 2, 2), two);
  assert(TALLER[1] > TALLER[0]);
  assert(levelBlocks(3, 2, 2).length > levelBlocks(2, 2, 2).length);
  for (const i of two.index!.array) assert(i < two.getAttribute("position").count);
});
