import { assert, assertEquals } from "jsr:@std/assert@1";
import { clampView, fitZoom, lookAt, ZOOM_MAX, zoomAt } from "../treeView.ts";

const tree = { w: 4000, h: 3000 }, port = { w: 800, h: 600 };

Deno.test("tree view: a zoom keeps the point under the pointer in place", () => {
  const w = zoomAt({ x: -500, y: -400, z: 1 }, 1.5, 300, 200, tree, port);
  assertEquals([(300 - w.x) / w.z, (200 - w.y) / w.z], [800, 600]);
});

Deno.test("tree view: from the whole tree to a close reading, never out of sight", () => {
  const v = { x: 0, y: 0, z: 1 };
  assertEquals(zoomAt(v, 100, 0, 0, tree, port).z, ZOOM_MAX);
  assertEquals(zoomAt(v, 0.001, 0, 0, tree, port).z, fitZoom(tree, port));
  assertEquals(clampView({ x: 900, y: -9000, z: 1 }, tree, port), { x: 0, y: -2400, z: 1 });
  // a tree smaller than the viewport is centred
  assertEquals(clampView({ x: -50, y: 0, z: 0.1 }, tree, port), { x: 200, y: 150, z: 0.1 });
  const l = lookAt(2000, 1500, 1, tree, port);
  assert(l.x + 2000 === 400 && l.y + 1500 === 300);
});
