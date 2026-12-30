/**
 * Pictures and checks of the drawing: `deno run -A --no-lock agent-tools/browser-trials/scene/pictures.ts <folder>`
 * depth (people and wagons around every footprint), marks, night, hills, and the gestures of the mouse.
 */
import type { SceneChange, SceneSprite, SceneThing } from "@iso-game/protocol/scene.ts";
import { type Page, wait, withPage } from "./browser.ts";

const FOLDER = Deno.args[0] ?? ".";
// deno-lint-ignore no-explicit-any
type Trial = { trial: any };
let bad = 0;
const check = (name: string, ok: boolean, info: unknown = "") => (ok || bad++, console.log(ok ? "OK  " : "FAIL", name, info === "" ? "" : JSON.stringify(info)));

const change = (page: Page, c: SceneChange) => page.evaluate((c) => (globalThis as unknown as Trial).trial.change(c), c as never);
const camera = (page: Page, x: number, y: number, zoom: number) =>
  page.evaluate((x, y, zoom) => {
    const { camera } = (globalThis as unknown as Trial).trial.scene;
    camera.lookAt(x, y, 150);
    camera.zoomTo(zoom);
  }, x, y, zoom);
const shot = (page: Page, name: string) => page.screenshot({ path: `${FOLDER}/${name}.png` });
const screenOf = (page: Page, x: number, y: number, up = 0) =>
  page.evaluate((x, y, up) => (globalThis as unknown as Trial).trial.scene.screenOf(x, y, up), x, y, up) as Promise<{ sx: number; sy: number }>;
const events = (page: Page) => page.evaluate(() => (globalThis as unknown as Trial).trial.events.splice(0)) as Promise<string[]>;

const sprite = (id: string, label: string, x: number, y: number, w = 1, h = 1, dir: SceneSprite["dir"] = "NE"): SceneSprite => ({ kind: "sprite", id, label, x, y, w, h, dir });

/** A building with people on its four sides and corners, and a wagon in front and behind. */
function surrounded(id: string, x: number, y: number, w: number, h: number, dir: SceneSprite["dir"]): SceneThing[] {
  const out: SceneThing[] = [sprite(`b${id}`, `bld_t${dir === "NE" || dir === "SW" ? `${w}x${h}` : `${h}x${w}`}`, x, y, w, h, dir)];
  const cells: [number, number][] = [];
  for (let i = -1; i <= w; i++) for (let j = -1; j <= h; j++) if (i < 0 || j < 0 || i === w || j === h) cells.push([x + i, y + j]);
  out.push({ kind: "mark", id: `m${id}`, shape: "tiles", tiles: cells, color: "#ffffff", alpha: 0.18 });
  cells.forEach(([cx, cy], i) => out.push(sprite(`p${id}-${i}`, i % 2 ? "bld_man_blue" : "bld_man_red", cx + (i % 3 ? 0 : 0.3), cy)));
  return out;
}

await withPage({ width: 1200, height: 750 }, async (open) => {
  const page = await open("case=depth");
  const things = [
    ...surrounded("1", -9, 4, 3, 3, "NE"),
    ...surrounded("2", 0, 4, 5, 5, "NW"),
    ...surrounded("3", -9, -4, 2, 3, "SW"),
    ...surrounded("4", -3, -4, 3, 2, "SE"),
    ...surrounded("5", 3, -4, 2, 1, "NE"),
    ...surrounded("6", 8, -4, 1, 1, "SE"),
    sprite("wagon1", "bld_wagon", -9, 8.6, 2, 1),
    sprite("wagon2", "bld_wagon", 1.4, 2, 2, 1),
  ];
  await change(page, { put: things, drop: [] });
  await camera(page, -1.5, 0.5, 0.95);
  await wait(4000);
  await shot(page, "depth");

  // the player behind a tall building
  await change(page, { put: [sprite("player", "bld_man_red", -8, 7)] });
  await camera(page, -7.5, 5.5, 1.6);
  await wait(1200);
  await shot(page, "behind");
  await change(page, { put: [sprite("player", "bld_man_red", 13, 13)] });

  // marks, a hill in front of things, roads, belts, rails
  await page.evaluate(() => {
    const { raise } = (globalThis as unknown as Trial).trial;
    for (const [x, y, l] of [[-12, 3, 153], [-11, 3, 155], [-10, 3, 153], [-11, 2, 152]]) raise(x, y, l);
  });
  const lying: SceneThing[] = [];
  const put = (look: "road" | "belt" | "rail" | "cover", x: number, y: number, joins: number, dir?: "NE" | "NW") => lying.push({ kind: "ground", id: `${look}${x},${y}`, look, x, y, joins, dir });
  for (let v = -8; v <= 8; v++) {
    put("road", v, 0, v === 0 ? 15 : 5);
    put("belt", v, 1, 5, "NE");
    put("rail", v, 2, v === 8 ? 4 | 2 : 5);
  }
  for (let v = 3; v < 8; v++) put("rail", 8, v, 10);
  for (let v = -3; v < 0; v++) put("road", 0, v, 10);
  for (const [x, y] of [[6, 4], [6, 5], [7, 4], [7, 5]]) put("cover", x, y, 0);
  await change(page, {
    drop: things.filter((t) => t.id.endsWith("4") || t.id.startsWith("p4") || t.id.startsWith("p3")).map((t) => t.id),
    put: [
      ...lying,
      { kind: "mark", id: "ghost1", shape: "ghost", label: "bld_t3x3", x: -7, y: -4, w: 3, h: 3, dir: "NE", ok: true },
      { kind: "mark", id: "ghost2", shape: "ghost", label: "bld_t2x3", x: -3, y: -4, w: 2, h: 3, dir: "NE", ok: false },
      { kind: "mark", id: "circle", shape: "radius", x: 1.5, y: -7, r: 2.5, color: "#ffd166" },
      { kind: "mark", id: "way", shape: "route", tiles: [[4, -7], [6, -7], [6, -5], [9, -5]], color: "#6fd3ff", arrow: true, dashed: true },
      { kind: "mark", id: "alert", shape: "sign", x: 0, y: 4, w: 5, h: 5, up: 150, text: "!", color: "#e0483a", bob: true },
      { kind: "mark", id: "work", shape: "bar", x: 3, y: -4, w: 2, h: 1, up: 70, value: 0.6, color: "#7be08a" },
      { kind: "mark", id: "name", shape: "text", x: -9, y: 4, w: 3, h: 3, up: 190, text: "Forge" },
    ],
  });
  await camera(page, -1.5, 0.5, 0.95);
  await wait(1500);
  await shot(page, "marks");
  const lights = [[-7.5, 3.5], [2.5, 3.5], [0.5, 0.5], [6.5, -3.5]].map(([x, y]) => ({ x, y, r: 3.5, up: 20 }));
  await change(page, { mood: { kind: "mood", night: 0.95, lights, rain: 0.5 } });
  await wait(600);
  await shot(page, "night");
  await change(page, { mood: { kind: "mood", night: 0, lights: [] } });

  // the mouse: a click on a roof, on the ground, on a hill; wheel; drag; right click
  await events(page);
  const click = async (x: number, y: number, up = 0) => {
    const p = await screenOf(page, x, y, up);
    await page.mouse.click(p.sx, p.sy);
    return (await events(page))[0];
  };
  const roof = await click(-7.5, 5.5, 100);
  check("a click on the roof of a 3 x 3 gives the building", roof?.includes('"id":"b1"'), roof);
  const free = await click(-12.5, -8.5);
  check("a click on the ground gives the tile", free === 'tap {"tile":{"x":-13,"y":-9},"id":null}', free);
  const hill = await click(-10.5, 3.5);
  check("a click on top of a hill gives its tile", !!hill?.includes('"tile":{"x":-11,"y":3}'), hill);
  const under = await screenOf(page, 5.5, -8.5), at = { x: under.sx, y: under.sy };
  await page.mouse.move(at.x, at.y);
  await page.mouse.wheel({ deltaY: -300 });
  await wait(900);
  const after = await screenOf(page, 5.5, -8.5), zoom = await page.evaluate(() => (globalThis as unknown as Trial).trial.scene.camera.view.zoom);
  check("the wheel zooms at the mouse", zoom > 1.3 && Math.hypot(after.sx - at.x, after.sy - at.y) < 1.5, { zoom, after, at });
  await page.mouse.down();
  await page.mouse.move(at.x - 150, at.y + 60, { steps: 6 });
  await page.mouse.up();
  await wait(100);
  const moved = await screenOf(page, 5.5, -8.5);
  check("a drag moves the land with the mouse", Math.hypot(moved.sx - after.sx + 150, moved.sy - after.sy - 60) < 6, moved);
  check("a drag is not a click", (await events(page)).length === 0);
  await page.mouse.click(300, 300, { button: "right" });
  await wait(1500);
  const home = await screenOf(page, 13.5, 13.5);
  check("a right click cancels (here: back to the player)", (await events(page))[0] === "cancel" && Math.hypot(home.sx - 600, home.sy - 375) < 3, home);

  const line = await open("case=depth&line=1");
  await wait(800);
  const a = await screenOf(line, -3.5, -3.5), b = await screenOf(line, 4.5, -3.5);
  await line.mouse.move(a.sx, a.sy);
  await line.mouse.down();
  await line.mouse.move(b.sx, b.sy, { steps: 5 });
  await line.mouse.up();
  const drawn = await events(line);
  check("a tool that draws lines gets the two ends", drawn[0] === 'line done [{"x":-4,"y":-4},{"x":4,"y":-4}]', drawn);
  // the real sheets: near, far, and the plain colours of the map
  const real = await open("case=real");
  await camera(real, 0, 0.5, 1);
  await wait(6000);
  await shot(real, "real");
  await camera(real, 0, 0.5, 0.45);
  await wait(4000);
  await shot(real, "real-far");
  await camera(real, 0, 0.5, 2);
  await wait(2000);
  await shot(real, "real-near");
  const lost = await real.evaluate(() => (globalThis as unknown as Trial).trial.missing) as string[];
  check("every label of the village has a sheet", lost.length === 0, lost);
  const out = await real.evaluate(() => (globalThis as unknown as Trial).trial.failures) as string[];
  check("no failure in the worker", out.length === 0, out);
});
console.log(bad ? `${bad} FAILED` : "ALL GOOD");
if (bad) Deno.exitCode = 1;
