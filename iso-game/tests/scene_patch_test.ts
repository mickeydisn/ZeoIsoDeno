/** Far away the buildings are in the picture of the land: mended round a passer-by, it is the picture where all is drawn. */
import { assert, assertEquals } from "@std/assert";
import { SceneScreen } from "@iso-game/render/scene/camera/screen.ts";
import { inside, lyingPart, type Patch } from "../render/scene/ground/patches.ts";
import { SpritePass } from "../render/scene/spritePass.ts";
import { sidesOf } from "@iso-game/render/scene/marks.ts";

const W = 640, H = 480, ZOOM = 0.5;
interface Px {
  id: string;
  /** Sheet px shown there. */
  sx: number;
  sy: number;
}
type Man = { id: string; x: number; y: number };

/** A town block: walls of many heights on 8 x 8 tiles with a street, on the flat or with a hill in front. */
const walls = Array.from({ length: 64 }, (_, i) => ({ x: i % 8, y: i >> 3 })).filter((t) => t.x !== 4 && t.y !== 5)
  .map((t) => ({ key: `wall_${t.x}_${t.y}`, ...t, z: 0, up: 0, full: true, high: 60 + (t.x * 37 + t.y * 53) % 120, wide: 128 + (t.x * 5 + t.y * 3) % 60 }))
  // a tower in it, floor upon floor: it hides who passes far behind
  .concat([1, 2, 3, 4, 5].map((n) => ({ key: `tower_${n}`, x: 2, y: 2, z: 0, up: n * 64, full: true, high: 110, wide: 128 })));
/** Px the tower rises over a tile's own picture. */
const HIGHEST = 320;

function canvas() {
  const px: Px[] = Array.from({ length: W * H }, () => ({ id: "", sx: 0, sy: 0 }));
  let clip: Patch[] | null = null, rects: Patch[] = [];
  const fill = (l: number, t: number, r: number, b: number, at: (x: number, y: number) => Px) => {
    // a px is covered when its middle is
    for (let y = Math.max(0, Math.ceil(t - 0.5)); y < Math.min(H, b - 0.5); y++) {
      for (let x = Math.max(0, Math.ceil(l - 0.5)); x < Math.min(W, r - 0.5); x++) {
        if (!clip || clip.some((c) => x >= c.l && x < c.r && y >= c.t && y < c.b)) px[y * W + x] = at(x, y);
      }
    }
  };
  const ctx = {
    globalAlpha: 1,
    save() {},
    restore: () => void (clip = null),
    beginPath: () => void (rects = []),
    rect: (x: number, y: number, w: number, h: number) => void rects.push({ l: x, t: y, r: x + w, b: y + h }),
    clip: () => void (clip = rects),
    drawImage: (image: { id: string }, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number) =>
      fill(dx, dy, dx + dw, dy + dh, (x, y) => ({ id: image.id, sx: sx + (x + 0.5 - dx) * sw / dw, sy: sy + (y + 0.5 - dy) * sh / dh })),
  };
  return { px, ctx, fill };
}

function draw(on: ReturnType<typeof canvas>, men: Man[], far: boolean, hill: boolean, lamp?: { at: { x: number; y: number; r: number }; seen: string[] }) {
  Object.assign(globalThis, { OffscreenCanvas: class { getContext = () => ({ drawImage() {}, clearRect() {} }); } });
  const level = (x: number, y: number) => hill && x === 4 && y === 2 ? 4 : 0;
  const cell = (id: string, wide: number, high: number) => ({ box: { x0: 96 - wide / 2, y0: 300 - high, x1: 96 + wide / 2, y1: 300 }, shape: { cw: 192, ch: 308 }, image: { id }, sx: 0, sy: 0 });
  const land = { level, levelAt: level, square: (cx: number, cy: number) => cx || cy ? undefined : { things: walls } };
  const named = (key: string) => {
    const t = walls.find((w) => w.key === key)!;
    return cell(key, t.wide, t.high);
  };
  const sheets = { named, cell: (label: string) => cell(label, 40, 72), has: () => true, whole: () => false, anim: () => null, touch() {} };
  const screen = { zoom: ZOOM, w: W, h: H, x: (x: number, y: number) => W / 2 + (x - y) * 32 * ZOOM, y: (x: number, y: number, z = 0) => H - 60 - (x + y) * 16 * ZOOM - z * 16 * ZOOM, sees: () => true, eachSquare: SceneScreen.prototype.eachSquare, squares: () => ({ from: { cx: 0, cy: 0, sum: -9 }, to: { cx: 0, cy: 0, sum: 9 } }) };
  const paintOver = (_c: unknown, _s: unknown, x: number, y: number) => {
    const px = screen.x(x, y), top = screen.y(x, y, level(x, y)) - 16;
    on.fill(px - 16, top, px + 16, top + 48, () => ({ id: "hill", sx: 0, sy: 0 }));
  };
  const list = { sprites: new Map(men.map((m) => [m.id, { s: { kind: "sprite", ...m, label: m.id, w: 1, h: 1, dir: "NE" }, fade: 1, since: 0 }])), marks: new Map(), mood: { night: lamp ? 1 : 0, lights: lamp ? [lamp.at] : [] } };
  const pass = new SpritePass(land as never, { far, holds: () => far, highest: HIGHEST, paintOver } as never, sheets as never);
  if (lamp) pass.faces = { begin() {}, stand: (_s: unknown, c: { image: { id: string } }) => c.image, lay: (s: { id: string }) => void lamp.seen.push(s.id) } as never;
  // the pictures as the sheets have them
  (pass.atlas as unknown as { slot: () => null }).slot = () => null;
  pass.draw(on.ctx as never, screen as never, list as never, undefined, 0, 0);
}

/** Pictures where he is not wholly hidden. */
let seen = 0;

/** How many px differ between the mended picture and the one drawn whole. */
function wrong(men: Man[]): number {
  const mended = canvas(), whole = canvas();
  draw(mended, [], false, false), draw(mended, men, true, false);
  draw(whole, men, false, false);
  if (whole.px.some((p) => p.id === men[0].id)) seen++;
  return whole.px.filter((p, i) => {
    const q = mended.px[i];
    return p.id !== q.id || Math.abs(p.sx - q.sx) > 1e-6 || Math.abs(p.sy - q.sy) > 1e-6;
  }).length;
}

Deno.test("a passer-by in the street or beside the block: the building is whole round him", () => {
  for (let y = -1; y < 9; y += 0.37) assertEquals(wrong([{ id: "ada", x: 4, y }]), 0, `street, ${y}`);
  for (let x = -1; x < 9; x += 0.61) assertEquals(wrong([{ id: "ada", x, y: 8 }, { id: "bob", x: x + 0.3, y: 8.2 }]), 0, `behind, ${x}`);
  assert(seen >= 20, `${seen}`);
});

Deno.test("a hill before him: painted again over him, and nothing changes beside him", () => {
  for (let y = 3; y < 8; y += 0.37) {
    const before = canvas(), after = canvas(), l = W / 2 + (4 - y) * 16 - 5, b = H - 60 - (4 + y) * 8;
    for (const c of [before, after]) draw(c, [], false, true);
    draw(after, [{ id: "ada", x: 4, y }], true, true);
    const beside = after.px.filter((p, i) => (p.id !== before.px[i].id) && (i % W < l - 1 || i % W > l + 11 || Math.floor(i / W) < b - 19 || Math.floor(i / W) > b + 1));
    assertEquals(beside.length, 0, `${y}`);
  }
});

Deno.test("two people over one another, and one alone: nothing is drawn beside them", () => {
  assertEquals(wrong([{ id: "ada", x: 4, y: 3 }, { id: "bob", x: 4, y: 3.4 }, { id: "cleo", x: 6.5, y: 5 }]), 0);
});

Deno.test("the parts inside the patches: all of them, none over another", () => {
  const of = { l: 0.5, t: 0, r: 20, b: 20 }, patches = [{ l: -5, t: 2, r: 8, b: 9 }, { l: 4, t: 5, r: 12, b: 15 }, { l: 15, t: 0, r: 30, b: 3 }, { l: 40, t: 40, r: 50, b: 50 }];
  const parts = inside(of, patches), size = (p: Patch) => (p.r - p.l) * (p.b - p.t);
  const holds = (list: Patch[], x: number, y: number) => list.filter((p) => x > p.l && x < p.r && y > p.t && y < p.b).length;
  for (let x = 0.75; x < 20; x += 0.5) for (let y = 0.25; y < 20; y += 0.5) assertEquals(holds(parts, x, y), Math.min(1, holds(patches, x, y)), `${x} ${y}`);
  assert(parts.every((p) => size(p) > 0));
  assertEquals(inside(of, [patches[3]]), []);
});

Deno.test("far away the lamps still see what is in the picture of the land, the far ones first", () => {
  const near: string[] = [], away: string[] = [];
  draw(canvas(), [], true, false, { at: { x: 4.5, y: 4.5, r: 5 }, seen: near });
  assertEquals(new Set(near), new Set(walls.map((w) => w.key)));
  assert(near.indexOf("wall_7_7") < near.indexOf("wall_0_0"));
  draw(canvas(), [], true, false, { at: { x: -40, y: -40, r: 3 }, seen: away });
  assertEquals(away, []);
});

Deno.test("the part of the picture the marks on the ground touch: around the tile under the mouse, nothing for one out of sight", () => {
  const screen = new SceneScreen({ x: 0, y: 0, z: 0, zoom: 1 }, 800, 600, 1), land = { level: () => 0 };
  const of = (x: number, y: number) => lyingPart(screen, land, [{ kind: "mark", id: "aim", shape: "tiles", tiles: [[x, y]], color: "#fff" } as never]);
  const p = of(2, 1)!;
  for (const [x, y] of [[2, 1], [3, 1], [3, 2], [2, 2]]) {
    const [sx, sy] = screen.at(x, y, 0);
    assert(sx >= p.l && sx <= p.r && sy >= p.t && sy <= p.b);
  }
  assert(p.r - p.l < 100 && p.b - p.t < 60);
  assertEquals([of(200, 200), lyingPart(screen, land, [])], [null, null]);
});

Deno.test("the line round a group of tiles: its outer sides only", () => {
  const sides = sidesOf([[0, 0], [1, 0]]);
  assertEquals(sides.length, 6);
  assert(!sides.some(([x, , i]) => (x === 0 && i === 1) || (x === 1 && i === 3)), "none between the two");
});
