/**
 * The page and the worker of game-iso2 speak the same protocol (protocol/sceneMessages.ts), a sprite is at the same place
 * for both, and the creation mode does not know any of it. deno test -A iso-game/tests
 */
import { assertEquals } from "@std/assert";
import type { SceneSprite } from "../protocol/scene.ts";
import { dirAt, isMoving, placeAt } from "../protocol/sceneMotion.ts";

const read = (path: string) => Deno.readTextFile(new URL(path, import.meta.url));

Deno.test("each message of the page is played by the worker, each message of the worker is heard by the page", async () => {
  const types = await read("../protocol/sceneMessages.ts"), worker = await read("../runtime/sceneWorker.ts"), page = await read("../protocol/sceneClient.ts");
  const names = (name: string) => {
    const body = types.slice(types.indexOf(`export interface ${name} {`));
    return [...body.slice(0, body.indexOf("\n}")).matchAll(/^ {2}(\w+):/gm)].map((m) => m[1]);
  };
  const toWorker = names("SceneToWorker"), toPage = names("SceneToPage");
  assertEquals(toWorker.length > 5 && toPage.length > 3, true);
  assertEquals(toWorker.filter((n) => n !== "start" && !worker.includes(`case "${n}":`)), []);
  assertEquals(toPage.filter((n) => !page.includes(`${n}: (m)`)), []);
});

Deno.test("the creation mode loads nothing of the scene", async () => {
  for (const file of ["../render/canvasMapDrawer.ts", "../runtime/gameWorker.ts", "../protocol/index.ts"]) {
    assertEquals(/scene/i.test(await read(file)), false, file);
  }
});

Deno.test("a move: at its start, half way, arrived and staying there", () => {
  const s: SceneSprite = { kind: "sprite", id: "a", label: "l", x: 2, y: 5, w: 1, h: 1, dir: "NE", move: { x: 4, y: 5, ms: 1000 } };
  const at = (now: number) => placeAt({ s, since: 100 }, now);
  assertEquals([at(100), at(600), at(5000)], [{ x: 2, y: 5 }, { x: 3, y: 5 }, { x: 4, y: 5 }]);
});

Deno.test("a whole way: each bend at its time, turned to where it goes", () => {
  const s: SceneSprite = { kind: "sprite", id: "a", label: "l", x: 0, y: 0, w: 1, h: 1, dir: "NE", move: { x: 2, y: 0, ms: 1000, then: [{ x: 2, y: 4, ms: 500, dir: "NW" }] } };
  const m = { s, since: 0 };
  assertEquals([placeAt(m, 500), placeAt(m, 1250), placeAt(m, 9000)], [{ x: 1, y: 0 }, { x: 2, y: 2 }, { x: 2, y: 4 }]);
  assertEquals([dirAt(m, 500), dirAt(m, 1250), isMoving(m, 1400), isMoving(m, 1600)], ["NE", "NW", true, false]);
});
