/** The boxes of Alt go with the picture of the land: panning moves them as one, whatever is late or off the screen. */
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import type { IsoView } from "../../../libs/engine/iso/view.ts";
import { toScreen } from "../../../libs/engine/iso/view.ts";
import { checkRules } from "../../../libs/engine/game/rules.ts";
import { newGame } from "../../../libs/engine/game/state.ts";
import type { Placed } from "../../../libs/engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { DetailView } from "../../../libs/web/gameUi/play/screen/detailView.ts";
import type { Pinned } from "../../../libs/web/gameUi/play/world/scene.ts";
import { detailMode } from "../../../libs/web/gameUi/games/settings.ts";
import { type El, page } from "./stand_in_page.ts";

const rules = checkRules(JSON.parse(await readGameText())).rules;
const post = rules.builds.find((b) => b.extractor)!;
const win = { w: 1200, h: 700 };

Deno.test("Alt: the boxes keep their place on the land while the camera slides and the picture comes late", () => {
  page();
  Object.assign(globalThis, { innerWidth: win.w, innerHeight: win.h });
  Object.assign(detailMode, { stays: true, mode: "recipes" });
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  // a row close enough for the boxes to push one another up
  s.placed = Array.from({ length: 12 }, (_, x) => ({ id: x + 1, build: post.id, x, y: 0, r: 0, cells: [{ x, y: 0 }], progress: 1, built: true, store: [], input: [] }) as unknown as Placed);
  let camera: IsoView = { x: 3, y: 0, z: 0, zoom: 0.55 }, picture = camera;
  const origin = (v: IsoView) => ({ x: toScreen(v, win, 0, 0, 0).sx, y: toScreen(v, win, 0, 0, 0).sy, zoom: v.zoom });
  const pinned: Pinned = { camera: () => origin(camera), picture: () => origin(picture), onPicture: () => {} };
  const view = new DetailView(), root = view.root as unknown as El;
  view.on = true;
  const step = () => {
    view.update(0.016, s, rules, (p) => {
      const at = toScreen(camera, win, p.x, p.y, 0);
      return { x: at.sx, y: at.sy };
    }, pinned);
    for (const el of root.children as El[]) Object.assign(el, { offsetWidth: 60, offsetHeight: 40 });
  };
  const style = (el: El) => el.style as unknown as Record<string, string>;
  const places = () => (root.children as El[]).filter((el) => style(el).display !== "none").map((el) => `${style(el).left} ${style(el).top}`);
  const moved = () => style(root).transform.match(/-?[\d.]+/g)!.map(Number);
  // the stand-in has no layout: measured once it has a size
  step();
  for (const el of root.children as El[]) Object.assign(el.dataset, { w: "60", h: "40" });
  step();

  const first = places();
  assertEquals(first.length, 12);
  assert(new Set(first.map((p) => p.split(" ")[1])).size > 6, "some were moved up");
  // far enough for most of them to leave the screen
  for (let i = 0; i < 200; i++) {
    camera = { ...camera, x: camera.x + 0.137, y: camera.y - 0.061 };
    step();
    // a box that reaches an edge of the screen is held inside it (the test below); the others do not move
    const from = origin(camera), held = (at: string) => {
      const [x, y] = at.split("px ").map(parseFloat);
      return x + from.x < 4 || y + from.y < 4 || x + from.x + 60 > win.w - 4 || y + from.y + 40 > win.h - 4;
    };
    places().forEach((p, n) => held(p) || held(first[n]) || assertEquals(p, first[n], `step ${i}`));
    // the worker has not drawn yet: they stay on its picture, not on the camera
    assertAlmostEquals(moved()[0], origin(picture).x, 1e-6);
    if (i % 5) continue;
    picture = camera;
    pinned.onPicture();
    assertAlmostEquals(moved()[0], origin(camera).x, 1e-6);
    assertAlmostEquals(moved()[1], origin(camera).y, 1e-6);
  }
  // a zoom under way: laid for the camera, shown at the size of the picture
  camera = { ...camera, zoom: 1.1 };
  step();
  assertAlmostEquals(moved()[2], 0.5, 1e-6);
  Object.assign(detailMode, { stays: false, mode: "off" });
});

Deno.test("Alt: a box that shows only in part stays whole inside the screen, at every edge", () => {
  page();
  Object.assign(globalThis, { innerWidth: win.w, innerHeight: win.h });
  Object.assign(detailMode, { stays: true, mode: "recipes" });
  const s = newGame(rules, { seed: 1, start: { x: 0, y: 0 } });
  // against the four edges, and one far out of sight
  const at = [{ x: 2, y: 350 }, { x: win.w - 2, y: 350 }, { x: 600, y: 2 }, { x: 600, y: win.h - 2 }, { x: -500, y: 350 }];
  s.placed = at.map((_, x) => ({ id: x + 1, build: post.id, x, y: 0, r: 0, cells: [{ x, y: 0 }], progress: 1, built: true, store: [], input: [] }) as unknown as Placed);
  const view = new DetailView(), root = view.root as unknown as El;
  view.on = true;
  const pinned: Pinned = { camera: () => ({ x: 0, y: 0, zoom: 1 }), picture: () => ({ x: 0, y: 0, zoom: 1 }), onPicture: () => {} };
  const step = () => view.update(0.016, s, rules, (p) => at[p.id - 1], pinned);
  step();
  for (const el of root.children as El[]) Object.assign(el.dataset, { w: "60", h: "40" });
  step();
  const places = (root.children as El[]).filter((el) => (el.style as unknown as Record<string, string>).display !== "none")
    .map((el) => el.style as unknown as Record<string, string>).map((st) => ({ x: parseFloat(st.left), y: parseFloat(st.top) }));
  assertEquals(places.length, 5);
  const out = places.filter((p) => p.x < 0 || p.y < 0 || p.x + 60 > win.w || p.y + 40 > win.h);
  assertEquals(out.map((p) => p.x), [-530]);
  Object.assign(detailMode, { stays: false, mode: "off" });
});
