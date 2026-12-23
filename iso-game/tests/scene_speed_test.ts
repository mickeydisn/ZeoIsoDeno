/** What keeps the scene of game-iso2 fast (render/scene): ground pictures repaired and not remade, sheets closed. deno test -A iso-game/tests */
import { assert, assertEquals, assertStrictEquals } from "@std/assert";
import { GroundPictures } from "../render/scene/groundPictures.ts";
import { LAND_SIDE, SceneLand, type LandSquare } from "../render/scene/land.ts";
import { SceneScreen } from "../render/scene/screen.ts";
import { SceneSheets } from "../render/scene/sheets.ts";

/** A canvas that draws nothing and counts its calls. */
class FakeCanvas {
  calls: Record<string, number> = {};
  constructor(public width: number, public height: number) {}
  ctx = new Proxy({} as Record<string, unknown>, {
    get: (kept, name: string) =>
      kept[name] ?? (name === "getImageData" ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8Array(w * h * 4).fill(255) }) : () => (this.calls[name] = (this.calls[name] ?? 0) + 1)),
    set: (kept, name: string, v) => (kept[name] = v, true),
  });
  getContext = () => this.ctx;
  transferToImageBitmap = () => ({ width: this.width, height: this.height });
}
const wide = globalThis as unknown as Record<string, unknown>;

/** Runs with false canvases and a clock moved by hand. */
async function pretend(run: (pass: (ms: number) => void) => void | Promise<void>) {
  const kept = { OffscreenCanvas: wide.OffscreenCanvas, createImageBitmap: wide.createImageBitmap, fetch: wide.fetch }, now = performance.now;
  let t = 1000;
  performance.now = () => t;
  wide.OffscreenCanvas = FakeCanvas;
  try {
    await run((ms) => t += ms);
  } finally {
    Object.assign(wide, kept);
    performance.now = now;
  }
}

function flatGround() {
  const painted: string[] = [];
  const land: SceneLand = new SceneLand({ ask: (cx, cy) => todo.push([cx, cy]), changed: (x, y, shape) => ground.tileChanged(x, y, shape) }), todo: [number, number][] = [];
  const ground: GroundPictures = new GroundPictures(land, (_c, label) => (painted.push(label), true), true);
  const n = LAND_SIDE * LAND_SIDE;
  const answer = () => {
    for (const [cx, cy] of todo.splice(0)) {
      const thing = (i: number) => ({ key: `bush_${i}`, x: cx * LAND_SIDE + i, y: cy * LAND_SIDE + i, z: 0, up: 0 });
      land.receive({ cx, cy, levels: new Float32Array(n), colors: new Uint32Array(n), kinds: new Uint8Array(n).fill(3), things: [thing(1), thing(14)], low: 0, high: 0 } as LandSquare);
    }
  };
  const ctx = new FakeCanvas(1, 1), look = (zoom: number) => ground.draw(ctx.ctx as never, new SceneScreen({ x: 0, y: 0, z: 0, zoom }, 1200, 700, 1));
  const settle = (zoom: number, pass: (ms: number) => void) => {
    look(zoom), answer(), pass(500);
    for (let i = 0; i < 200 && look(zoom); i++) answer();
  };
  // deno-lint-ignore no-explicit-any
  const pictures = (ground as any).pictures as Map<string, { canvas: FakeCanvas }>;
  return { land, ground, painted, look, settle, pictures };
}

Deno.test("far away, a plant cut repairs its corner of the picture: same picture, the plants far from it not painted again", () =>
  pretend((pass) => {
    const { land, ground, painted, look, settle, pictures } = flatGround();
    settle(0.5, pass);
    assert(ground.holds(0, 0));
    const before = pictures.get("0,0,0.5")!.canvas;
    painted.length = 0, ground.baked = 0;
    land.apply({ hide: [[1, 1]] });
    look(0.5);
    assertEquals(ground.baked, 1);
    assertStrictEquals(pictures.get("0,0,0.5")!.canvas, before);
    assert(before.calls.clearRect === 1 && before.calls.clip === 1);
    assertEquals(painted.filter((l) => l.startsWith("bush")), []);
  }));

Deno.test("while the zoom changes nothing is made for squares that have a picture; then the new scale comes", () =>
  pretend((pass) => {
    const { ground, look, settle, pictures } = flatGround();
    settle(0.5, pass);
    ground.baked = 0;
    for (const zoom of [0.6, 0.7, 0.8]) assert(look(zoom)), pass(16);
    assertEquals([ground.baked, [...pictures.keys()].some((k) => k.endsWith(",0.75"))], [0, false]);
    look(1.4), pass(16);
    assert(ground.holds(0, 0), "the far picture, stretched, holds its plants");
    settle(1.4, pass);
    assertEquals([ground.holds(0, 0), pictures.has("0,0,2")], [false, true]);
  }));

Deno.test("too many sheets open: those no longer cut from are closed, their cells stay, and they open again", () =>
  pretend(async (pass) => {
    let opened = 0;
    wide.fetch = () => Promise.resolve(new Response("x"));
    wide.createImageBitmap = (_from: unknown, small?: unknown) => {
      if (!small) opened++;
      return Promise.resolve({ width: 6000, height: 5000, close() {} });
    };
    const sheets = new SceneSheets("", { loaded() {}, missing() {}, outline() {} });
    const group = (name: string) => ({ group: name, mgroup: "m", src: `${name}.png`, imgWidth: 192, imgHeight: 224, images: [{ label: name, row: 0 }] });
    sheets.learn([group("a"), group("b")] as never);
    const later = () => new Promise((r) => setTimeout(r, 5));
    sheets.preload(["a", "b"]);
    await later();
    assertEquals([sheets.count, opened], [0, 0], "brought, not opened");
    sheets.cell("a", "NE"), sheets.cell("b", "NE");
    await later();
    assertEquals([sheets.count, Math.round(sheets.bytes / 1e6)], [2, 240]);
    const cell = sheets.cell("a", "NE");
    assert(cell);
    pass(5000);
    sheets.cell("b", "NE");
    sheets.tidy(performance.now());
    assertEquals([sheets.count, Math.round(sheets.bytes / 1e6)], [1, 120]);
    assertStrictEquals(sheets.cell("a", "NE"), cell);
    assertEquals(sheets.cell("a", "NW"), null);
    await later();
    assert(sheets.cell("a", "NW"));
    assertEquals(opened, 3);
  }));
