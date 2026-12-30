/** What keeps the scene of game-iso2 fast (render/scene): ground pictures repaired and not remade, sheets closed. deno test -A iso-game/tests */
import { assert, assertEquals, assertStrictEquals } from "@std/assert";
import { Atlas } from "../render/scene/sheets/atlas.ts";
import { GroundPictures } from "../render/scene/ground/groundPictures.ts";
import { LAND_SIDE, SceneLand, type LandSquare } from "../render/scene/ground/land.ts";
import { SceneScreen } from "../render/scene/camera/screen.ts";
import { pngSize, SceneSheets } from "../render/scene/sheets/sheets.ts";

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
  const pictures = (ground as any).store.pictures as Map<string, { canvas: FakeCanvas }>;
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

Deno.test("after a zoom the ground changes scale in one picture, not square by square", () =>
  pretend((pass) => {
    const { ground, settle, pictures } = flatGround();
    settle(0.5, pass);
    const make = (ground as unknown as { make: (...a: unknown[]) => unknown }).make.bind(ground);
    // each picture takes more than the budget of a frame
    Object.assign(ground, { make: (...a: unknown[]) => (pass(20), make(...a)) });
    const scales = () => {
      const drawn: unknown[] = [], ctx = new FakeCanvas(1, 1);
      ctx.ctx.drawImage = (canvas: unknown) => drawn.push(canvas);
      ground.draw(ctx.ctx as never, new SceneScreen({ x: 0, y: 0, z: 0, zoom: 0.75 }, 1200, 700, 1));
      pass(200);
      return new Set(drawn.map((c) => [...pictures].find(([, p]) => p.canvas === c)![0].split(",")[2]));
    };
    const seen: string[] = [];
    for (let i = 0; i < 100 && seen.at(-1) !== "0.75"; i++) {
      const now = [...scales()];
      assertEquals(now.length, 1);
      seen.push(now[0]);
    }
    assert(seen.length > 2 && seen[0] === "0.5" && seen.at(-1) === "0.75", `${seen}`);
  }));

Deno.test("a cell the new size has no room for yet is taken from another one, and asked again", () =>
  pretend(() => {
    const atlas = new Atlas(1), cell = () => ({ image: {}, sx: 0, sy: 0, shape: { cw: 64, ch: 64 }, box: { x0: 0, y0: 0, x1: 64, y1: 64 } }) as never;
    const a = cell(), b = cell();
    atlas.begin(1, 0), atlas.slot(a);
    atlas.begin(1, 1), atlas.slot(b);
    atlas.begin(0.5, 1000);
    assertEquals([atlas.slot(a)!.level, atlas.slot(b)!.level, atlas.due], [0.5, 1, 0]);
    // what is not used any more gives its pixels back at once
    const { canvas } = atlas.slot(a)!;
    atlas.tidy(5000);
    assert(atlas.bytes > 0);
    atlas.tidy(7000);
    assertEquals([atlas.bytes, canvas.width], [0, 0]);
  }));

interface Fake { width: number; height: number; close(): void }
/** Sheets of 6000 x 5000 px (120 MB) unless a name says else, and how many are open. */
function fakeSheets(more: { size?: (url: string) => [number, number]; png?: boolean } = {}) {
  const seen = { opened: 0, closed: 0, most: 0, solids: [] as unknown[], cut: 0 }, size = more.size ?? (() => [6000, 5000]);
  let open = 0;
  wide.fetch = (url: string) => {
    const [w, h] = size(url), head = new DataView(new ArrayBuffer(24));
    head.setUint32(0, 0x89504e47), head.setUint32(16, w), head.setUint32(20, h);
    return Promise.resolve(new Response(more.png ? head.buffer : url));
  };
  wide.createImageBitmap = async (from: Blob, small?: { resizeWidth: number; resizeHeight: number }): Promise<Fake> => {
    if (small) return seen.solids.push([small.resizeWidth, small.resizeHeight]), { width: 1, height: 1, close() {} };
    let [width, height] = size(more.png ? "" : await from.text());
    if (more.png) [width, height] = [new DataView(await from.arrayBuffer()).getUint32(16), new DataView(await from.arrayBuffer()).getUint32(20)];
    seen.opened++, seen.most = Math.max(seen.most, open += width * height * 4 / 1e6);
    return { width, height, close: () => void (seen.closed++, open -= width * height * 4 / 1e6) };
  };
  const loaded: number[] = [], sheets = new SceneSheets("", { loaded: () => loaded.push(1), missing: (l) => assert(false, l), outline: () => void seen.cut++ });
  return { seen, sheets, loaded, open: () => open };
}
const sheetOf = (name: string, more: Record<string, unknown> = {}) => ({ group: name, mgroup: "m", src: `${name}.png`, imgWidth: 192, imgHeight: 224, images: [{ label: name, row: 0 }], ...more });
const later = (ms = 5) => new Promise((r) => setTimeout(r, ms));

Deno.test("a large sheet is closed as soon as what was asked of it is cut; its cells stay, another one opens it again", () =>
  pretend(async () => {
    const { seen, sheets, loaded } = fakeSheets();
    sheets.learn([sheetOf("a"), sheetOf("b")] as never);
    sheets.preload(["a", "b"]);
    await later();
    assertEquals([sheets.count, seen.opened], [0, 0], "brought, not opened");
    sheets.cell("a", "NE"), sheets.cell("b", "NE");
    await later();
    assertEquals([sheets.count, sheets.bytes, seen.opened, seen.closed, loaded.length], [0, 0, 2, 2, 2]);
    const cell = sheets.cell("a", "NE");
    assert(cell && sheets.cell("b", "NE"));
    assertEquals(seen.opened, 2, "cut, though its sheet is closed");
    assertEquals(sheets.cell("a", "NW"), null);
    await later();
    assert(sheets.cell("a", "NW"));
    assertStrictEquals(sheets.cell("a", "NE"), cell);
    assertEquals([seen.opened, sheets.cellBytes], [3, 3 * 192 * 224 * 4]);
  }));

Deno.test("small sheets stay open, up to a few megabytes", () =>
  pretend(async () => {
    const { seen, sheets } = fakeSheets({ size: () => [1000, 2500] }), names = [..."abcdefgh"];
    sheets.learn(names.map((n) => sheetOf(n)) as never);
    for (const n of names) sheets.cell(n, "NE");
    await later(30);
    for (const n of names) assert(sheets.cell(n, "NE"));
    assertEquals([seen.opened, sheets.count, sheets.bytes / 1e6], [8, 4, 40]);
  }));

Deno.test("a whole town asked at once never holds more than a few sheets", () =>
  pretend(async () => {
    const { seen, sheets, open } = fakeSheets({ size: () => [768, 25536] }), names = Array.from({ length: 40 }, (_, i) => `s${i}`);
    sheets.learn(names.map((n) => sheetOf(n, { images: [{ label: n, row: 113 }] })) as never);
    for (const n of names) sheets.cell(n, "NE");
    for (let i = 0; i < 40 && sheets.left; i++) await later();
    for (const n of names) assert(sheets.cell(n, "NE"), n);
    assertEquals([seen.opened, open()], [40, 0]);
    assert(seen.most <= 2 * 79, `${seen.most} MB open`);
  }));

Deno.test("what stands elsewhere in the town is cut with the rest, opens nothing by itself, and is not opened again for", () =>
  pretend(async () => {
    const { seen, sheets } = fakeSheets(), image = (label: string, row: number) => ({ label, row });
    sheets.learn([sheetOf("walls", { images: [image("w1", 0), image("w2", 1), image("w3", 2)] })] as never);
    sheets.expect(["w1_NE", "w2_NW", "w2_SE", "nothing_NE"]);
    await later();
    assertEquals(seen.opened, 0);
    assertEquals(sheets.named("w1_NE"), null);
    await later();
    assert(sheets.named("w1_NE") && sheets.named("w2_NW") && sheets.named("w2_SE"));
    assertEquals([seen.opened, seen.cut], [1, 3]);
    sheets.bring(["w3_NE", "w1_NE"]);
    await later();
    assert(sheets.named("w3_NE"));
    assertEquals([seen.opened, seen.cut], [2, 4]);
  }));

Deno.test("a step of a walk brings all of them, on every side", () =>
  pretend(async () => {
    const { seen, sheets } = fakeSheets();
    sheets.learn([sheetOf("man", { imgWidth: 144, imgHeight: 176, imgType: "anim", images: [{ label: "man", row: 0, frames: 4 }] })] as never);
    assertEquals(sheets.cell("man", "SE", 2), null);
    await later();
    for (const dir of ["NE", "NW", "SE", "SW"] as const) for (let f = 0; f < 4; f++) assert(sheets.named(`man_${dir}_${f}`), `${dir} ${f}`);
    assertEquals(seen.opened, 1);
  }));

Deno.test("how solid a sheet is comes from its size in the file, once, before the sheet is opened", () =>
  pretend(async () => {
    const { seen, sheets } = fakeSheets({ png: true, size: () => [768, 25530] });
    sheets.learn([sheetOf("a")] as never);
    sheets.cell("a", "NE"), await later();
    sheets.cell("a", "NW"), await later();
    assertEquals([seen.opened, seen.solids], [2, [[96, 3192]]]);
    assertEquals(await pngSize(new Blob(["x"])), null);
  }));

Deno.test("too many cells: those of the buildings not seen for two turns go, never one of this side nor of the people", () =>
  pretend(async () => {
    const { sheets } = fakeSheets({ size: () => [768, 224000] }), n = 1000, images = Array.from({ length: n }, (_, row) => ({ label: `w${row}`, row }));
    const names = (dir: string) => images.map((i) => `${i.label}_${dir}`);
    sheets.learn([sheetOf("walls", { images }), sheetOf("man")] as never);
    sheets.expect(names("NE")), sheets.named("w0_NE"), sheets.named("man_NE");
    await later();
    const mb = () => Math.round(sheets.cellBytes / 1e6);
    assertEquals(mb(), 172);
    const turn = async (dir: string) => {
      sheets.turned(), sheets.expect(names(dir));
      for (const name of names(dir)) sheets.named(name);
      await later();
      sheets.tidy();
    };
    await turn("NW");
    assertEquals(mb(), 344, "the side of before is kept: the player turns back");
    await turn("SW");
    assertEquals(mb(), 344);
    for (const dir of ["NW", "SW"]) for (const name of names(dir)) assert(sheets.named(name));
    assert(sheets.named("man_NE"));
  }));
