/** A scene where nothing visible changes draws nothing (render/scene/sceneDrawer.ts), and a still view copies its ground. */
import { assert, assertEquals } from "@std/assert";
import type { SceneSprite, SceneThing } from "../protocol/scene.ts";
import { LAND_SIDE, type LandSquare } from "../render/scene/ground/land.ts";
import { SceneDrawer } from "../render/scene/sceneDrawer.ts";
import { SceneSheets } from "../render/scene/sheets/sheets.ts";
import { allKnown } from "../render/scene/light/mood.ts";
import { turnedName } from "@iso-engine/iso/turn.ts";
import { toScreen } from "@iso-engine/iso/view.ts";
import type { PictureAt } from "../protocol/sceneMessages.ts";
import { SceneScreen } from "../render/scene/camera/screen.ts";

/** A canvas that draws nothing and counts its pictures. */
class FakeCanvas {
  drawn = 0;
  constructor(public width: number, public height: number) {}
  ctx: Record<string, unknown> = new Proxy({} as Record<string, unknown>, {
    get: (kept, name: string) =>
      name === "canvas" ? this : kept[name] ?? (name === "getImageData" ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8Array(w * h * 4).fill(255) }) : () => void (name === "drawImage" && this.drawn++)),
    set: (kept, name: string, v) => (kept[name] = v, true),
  });
  getContext = () => this.ctx;
  transferToImageBitmap = () => ({ width: this.width, height: this.height });
}
const wide = globalThis as unknown as Record<string, unknown>;

async function scene(run: (d: SceneDrawer, at: { now: number }, canvas: FakeCanvas, frames: (ms: number, step?: number) => number) => void | Promise<void>) {
  const kept = { OffscreenCanvas: wide.OffscreenCanvas, createImageBitmap: wide.createImageBitmap, fetch: wide.fetch, Path2D: wide.Path2D }, clock = performance.now, at = { now: 1000 };
  performance.now = () => at.now;
  wide.OffscreenCanvas = FakeCanvas;
  wide.Path2D = class {
    moveTo() {}
    lineTo() {}
    closePath() {}
  };
  wide.fetch = () => Promise.resolve(new Response("x"));
  wide.createImageBitmap = () => Promise.resolve({ width: 256, height: 512, close() {} });
  try {
    const canvas = new FakeCanvas(1, 1), todo: [number, number][] = [], n = LAND_SIDE * LAND_SIDE;
    const sheets = new SceneSheets("", { loaded: () => d.sheetsLoaded(), missing() {}, outline() {} });
    const image = (label: string, frames?: number) => ({ group: label, mgroup: "m", src: `${label}.png`, imgWidth: 64, imgHeight: 64, imgType: frames ? "anim4" : undefined, images: [{ label, row: 0, frames }] });
    sheets.learn([image("man"), image("house")] as never);
    const d: SceneDrawer = new SceneDrawer(canvas as never, (x, y) => todo.push([x, y]), sheets, true);
    d.size(1200, 700, 1), d.look({ x: 0, y: 0, z: 0, zoom: 1 });
    const frames = (ms: number, step = 1000 / 120) => {
      let drawn = 0;
      for (const end = at.now + ms; at.now < end; at.now += step) if (d.frame(at.now)) drawn++;
      return drawn;
    };
    for (let i = 0; i < 300 && d.next !== Infinity; i++) {
      frames(17), await new Promise((r) => setTimeout(r));
      for (const [cx, cy] of todo.splice(0)) d.land.receive({ cx, cy, levels: new Float32Array(n), colors: new Uint32Array(n), kinds: new Uint8Array(n).fill(3), things: [], low: 0, high: 0 } as LandSquare);
    }
    await run(d, at, canvas, frames);
    await new Promise((r) => setTimeout(r, 5));
  } finally {
    Object.assign(wide, kept);
    performance.now = clock;
  }
}
const man = (x: number, more: Partial<SceneSprite> = {}): SceneSprite => ({ kind: "sprite", id: "man", label: "man", x, y: 0, w: 1, h: 1, dir: "S", ...more });

Deno.test("nothing changed: no picture, for as long as it lasts", () =>
  scene((d, _at, _c, frames) => {
    assertEquals([d.next, frames(10_000)], [Infinity, 0]);
  }));

Deno.test("each picture that shows the land elsewhere says where, once drawn", () =>
  scene((d, _at, _c, frames) => {
    const told: PictureAt[] = [];
    d.onDrawn = (at) => told.push(at);
    d.size(1200, 700, 2);
    for (const turn of [0, 1]) {
      const view = { x: 5.3, y: -2.1, z: 1.5, zoom: 0.7, turn }, at = toScreen(view, { w: 1200, h: 700 }, 0, 0, 0);
      told.length = 0;
      d.look({ ...view, calm: true });
      assertEquals(told.length, 0, "not before its picture");
      frames(100);
      assertEquals([told.length, told[0].zoom, told[0].turn], [1, 0.7, turn]);
      assert(Math.abs(told[0].x - at.sx) <= 0.5 && Math.abs(told[0].y - at.sy) <= 0.5, `${told[0].x} ${told[0].y} for ${at.sx} ${at.sy}`);
    }
  }));

Deno.test("a walk on the screen is drawn until it ends; off the screen it asks for nothing", () =>
  scene((d, at, _c, frames) => {
    d.change({ put: [man(0, { move: { x: 2, y: 0, ms: 500 } })] }, at.now);
    const drawn = frames(500);
    assert(drawn >= 58, `${drawn}`);
    frames(50);
    assertEquals(frames(2000), 0, "arrived");
    d.change({ put: [man(300, { fps: 8, move: { x: 302, y: 0, ms: 500 } })] }, at.now);
    assert(frames(100) <= 1, "it left the screen: once, no more");
    d.change({ put: [man(302)] }, at.now);
    assertEquals(frames(1000), 0);
    d.change({ drop: ["man"] }, at.now);
    assertEquals(frames(1000), 0);
  }));

Deno.test("what lies on the ground or changes the land always gives a picture, a thing taken away too", () =>
  scene((d, at, _c, frames) => {
    const path: SceneThing = { kind: "ground", id: "p", x: 1, y: 1, look: "road", joins: 0 };
    for (const go of [() => d.change({ put: [path] }, at.now), () => d.change({ drop: ["p"] }, at.now), () => d.changeLand({ level: [{ x: 1, y: 1, level: 2 }] }), () => d.change({ put: [man(0)] }, at.now), () => d.change({ drop: ["man"] }, at.now)]) {
      go();
      assert(frames(200) >= 1);
      assertEquals(frames(500), 0);
    }
  }));

Deno.test("a pause: the falling leaves stand still, a change is drawn; then they fall again", () =>
  scene((d, at, _c, frames) => {
    d.change({ mood: { kind: "mood", night: 0, lights: [], season: 2 } }, at.now);
    assert(frames(500) >= 58, "leaves");
    d.setPace(30, true);
    frames(20);
    assertEquals(frames(3000), 0);
    d.change({ put: [man(0)] }, at.now);
    assertEquals(frames(500), 1);
    d.setPace(30, false);
    assert(frames(500) >= 58);
  }));

Deno.test("a still view copies its ground in one picture, and paints it again when a tile changes", () =>
  scene((d, at, c, frames) => {
    d.change({ mood: { kind: "mood", night: 0, lights: [], season: 2 } }, at.now);
    frames(100), c.drawn = 0;
    const n = frames(100);
    assertEquals(c.drawn, n, "one drawImage a picture");
    d.look({ x: 1, y: 0, z: 0, zoom: 1 }), c.drawn = 0;
    frames(8);
    assert(c.drawn > 1, "the camera moved: the squares themselves");
    // deno-lint-ignore no-explicit-any
    const { version } = (d as any).ground;
    frames(100), d.changeLand({ paint: [{ x: 1, y: 1, color: [1, 2, 3] }] });
    // deno-lint-ignore no-explicit-any
    assert((d as any).ground.version > version);
  }));

Deno.test("the town and what grows are asked of the sheets as the view shows them, turned or not", () =>
  scene((d, at) => {
    const told: string[] = [];
    // deno-lint-ignore no-explicit-any
    const sheets = (d as any).sheets as SceneSheets;
    sheets.expect = (names) => void told.push(`town ${[...names]}`), sheets.bring = (names) => void told.push(`grows ${[...names]}`);
    const stand = () => d.changeLand({ things: [{ owner: "grow-1", things: [{ key: "house_NE", x: 1, y: 1, up: 0, full: true }] }] });
    const tile = { x: 1, y: 1, solid: "house" as const, items: [{ key: "house_NE", up: 0, ox: 0, oy: 0 }] };
    stand(), d.look({ x: 0, y: 0, z: 0, zoom: 1, turn: 1, calm: true }), stand();
    d.change({ put: [{ kind: "mark", id: "g", shape: "growth", x: 1, y: 1, from: [], to: [tile], seed: 1 }] }, at.now);
    const side = turnedName(1, "house_NE");
    assert(side !== "house_NE");
    assertEquals(told, ["town house_NE", `town ${side}`, `town ${side}`, `grows ${side}`]);
  }));

Deno.test("the sheets of all the kits are known, none is fetched before something is drawn from it", async () => {
  const asked: string[] = [], real = globalThis.fetch;
  globalThis.fetch = (u) => (asked.push(String(u)), Promise.reject(new Error("no")));
  try {
    wide.OffscreenCanvas = FakeCanvas;
    const dir = new URL("../../iso-config/asset-manager/", import.meta.url), sheets = new SceneSheets("", { loaded() {}, missing() {}, outline() {} });
    const all = [...Deno.readDirSync(dir)].filter((f) => f.name.endsWith(".json")).map((f) => JSON.parse(Deno.readTextFileSync(new URL(f.name, dir)))).filter((g) => g.group);
    sheets.learn(all);
    assertEquals([asked, sheets.count, all.length > 500], [[], 0, true]);
    for (const f of Deno.readDirSync(new URL("../../iso-config/building-config/", import.meta.url))) {
      if (f.name.endsWith(".json")) assert(!Deno.readTextFileSync(new URL(`../../iso-config/building-config/${f.name}`, import.meta.url)).includes("store3_"), f.name);
    }
  } finally {
    globalThis.fetch = real;
    delete wide.OffscreenCanvas;
  }
});

Deno.test("the clouds of the unknown map are drawn only when one is on the screen", () => {
  const n = 7, areas = (known: (i: number, j: number) => boolean) => ({ size: 16, cx: -3, cy: -3, n, areas: Array.from({ length: n * n }, (_, k) => known(Math.floor(k / n), k % n) ? "1" : "0").join("") });
  const at = (x: number, y: number, zoom: number) => new SceneScreen({ x, y, z: 0, zoom }, 1200, 700, 1), all = areas(() => true);
  assertEquals(allKnown(at(8, 8, 1), all), true);
  assertEquals(allKnown(at(60, 8, 1), all), false, "past the areas kept");
  assertEquals(allKnown(at(8, 8, 1), areas((i, j) => i !== 3 || j !== 3)), false);
  assertEquals(allKnown(at(8, 8, 1), areas((i, j) => i !== 0 || j !== 0)), true, "a cloud far away");
});

Deno.test("sails: a picture at each step of their pace and none between; still without a pace", () =>
  scene(async (d, at, _c, frames) => {
    const sail = (more: Partial<SceneSprite>): SceneSprite => ({ kind: "sprite", id: "sail", label: "man", cycle: ["man", "house", "", "man"], x: 0, y: 0, w: 1, h: 1, dir: "NE", fades: false, lift: 2, ...more });
    d.change({ put: [sail({ fps: 2 })] }, at.now);
    // their sheets are fetched
    for (let i = 0; i < 20; i++) frames(50), await new Promise((r) => setTimeout(r));
    const drawn = frames(5000);
    assert(drawn >= 9 && drawn <= 12, `${drawn} pictures in 5 s`);
    d.change({ put: [sail({})] }, at.now);
    frames(100);
    assertEquals(frames(5000), 0);
  }));

Deno.test("sheets: what is brought ahead is let go but for what is shown, and a sheet that fails blocks nothing", async () => {
  const kept = { OffscreenCanvas: wide.OffscreenCanvas, createImageBitmap: wide.createImageBitmap, fetch: wide.fetch }, asked: string[] = [];
  wide.OffscreenCanvas = FakeCanvas;
  wide.fetch = (url: string) => (asked.push(url), Promise.resolve(new Response("x", { status: url.includes("lost") ? 404 : 200 })));
  wide.createImageBitmap = () => Promise.resolve({ width: 256, height: 512, close() {} });
  try {
    const sheets = new SceneSheets("", { loaded() {}, missing() {}, outline() {} });
    const image = (label: string) => ({ group: label, mgroup: "m", src: `${label}.png`, imgWidth: 64, imgHeight: 64, images: [{ label, row: 0 }] });
    sheets.learn([image("man"), image("house"), image("lost")] as never);
    const told: number[] = [];
    // drawn without a preload, as in the game: a release takes nothing of it
    sheets.named("man_NE"), await new Promise((r) => setTimeout(r, 20));
    const own = sheets.cellBytes;
    sheets.release(new Set());
    assertEquals(sheets.cellBytes, own);
    await sheets.bringAll(["man_NE", "house_NE", "lost_NE"], (done, total) => told.push(done / total));
    assertEquals(told.at(-1), 1);
    assert(sheets.cellBytes > own && sheets.named("house_NE") && !sheets.named("lost_NE"));
    sheets.release(new Set(["man_NE"]));
    assert(sheets.named("man_NE"), "shown: kept");
    assertEquals(sheets.cellBytes, own);
    // the file of the house was let go: fetched again
    const before = asked.length;
    await sheets.bringAll(["house_NE"], () => {});
    assert(asked.length > before && sheets.named("house_NE"));
  } finally {
    Object.assign(wide, kept);
  }
});
