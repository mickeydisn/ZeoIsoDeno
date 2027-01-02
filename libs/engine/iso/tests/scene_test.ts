/** The scene of game-iso2: projection, camera, depth of large footprints, picking. deno test -A libs/engine/iso */
import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import { SceneCamera } from "../camera.ts";
import { cellAnchor } from "../cell.ts";
import { firstStrip, isBehind, lastStrip, stripDepth } from "../depth.ts";
import { type LevelAt, outlineOf, pickSprite, pickTile } from "../pick.ts";
import { type IsoView, softLevel, toLand, toScreen } from "../view.ts";

const win = { w: 1280, h: 720 };
const view: IsoView = { x: 10.3, y: -4.2, z: 6, zoom: 1.3 };

Deno.test("screen and land are each other's way back, at any level", () => {
  for (const [x, y, z] of [[0, 0, 0], [12.5, -7.25, 9], [-30, 41, 3]]) {
    const s = toScreen(view, win, x, y, z), p = toLand(view, win, s.sx, s.sy, z);
    assertAlmostEquals(p.x, x, 1e-6);
    assertAlmostEquals(p.y, y, 1e-6);
  }
});

/** What is really seen at a px: every tile's top and walls, the nearest wins. */
function seenAt(sx: number, sy: number, level: LevelAt): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null;
  for (let x = -25; x < 45; x++) {
    for (let y = -40; y < 30; y++) {
      const z = level(x, y), p = toLand(view, win, sx, sy, z);
      let hit = Math.floor(p.x) === x && Math.floor(p.y) === y;
      // the walls: the front edges, from the top down to the neighbour
      const across = view.x - view.y + (sx - win.w / 2) / (32 * view.zoom);
      const edge = across >= x - y ? { x: across + y, y } : { x, y: x - across };
      const other = across >= x - y ? level(x, y - 1) : level(x - 1, y);
      if (!hit && Math.abs(across - (x - y)) < 1 && other < z) {
        const top = toScreen(view, win, edge.x, edge.y, z).sy, foot = toScreen(view, win, edge.x, edge.y, other).sy;
        hit = sy >= top && sy <= foot;
      }
      if (hit && (!best || x + y < best.x + best.y)) best = { x, y };
    }
  }
  return best;
}

Deno.test("the tile under the mouse is the one seen, on flat land, slopes and cliffs", () => {
  const lands: LevelAt[] = [() => 6, (x, y) => 6 + Math.round(Math.sin(x / 2) * 3 + Math.cos(y / 3) * 2), (x, y) => (x + 2 * y) % 5 === 0 ? 14 : 4, (x, y) => 6 + (x - y) * 0.4];
  for (const level of lands) {
    for (let i = 0; i < 300; i++) {
      const sx = 200 + (i * 137.3) % 880 + 0.21, sy = 100 + (i * 71.7) % 520 + 0.37;
      assertEquals(pickTile(view, win, sx, sy, level), seenAt(sx, sy, level), `px ${sx}, ${sy}`);
    }
  }
});

Deno.test("beside a building of any footprint, a person is painted on the right side of every strip he touches", () => {
  for (const [w, h] of [[1, 1], [2, 1], [1, 3], [2, 3], [3, 3], [4, 4], [5, 5], [5, 2]]) {
    const b = { x: 10, y: 20, w, h };
    // all around, by quarters of tile, a person of one tile
    for (let x = 8; x <= 10 + w + 1; x += 0.25) {
      for (let y = 18; y <= 20 + h + 1; y += 0.25) {
        const p = { x, y, w: 1, h: 1 };
        const apart = x >= b.x + w || y >= b.y + h || x + 1 <= b.x || y + 1 <= b.y;
        if (!apart) continue;
        const behind = isBehind(p, b), front = isBehind(b, p);
        if (behind === front) continue; // off the corner on the left or right: they do not overlap on the screen
        for (let i = firstStrip(h); i <= lastStrip(w); i++) {
          const left = b.x - b.y + i, mid = x - y; // half tiles
          if (left + 1 <= mid - 1 || left >= mid + 1) continue; // not the same px
          const d = stripDepth(b.x, b.y, i);
          assert(behind ? x + y > d : x + y < d, `${w}x${h}, person ${x},${y}, strip ${i}: ${x + y} against ${d}`);
        }
      }
    }
  }
});

Deno.test("the front corner in a cell: centred by default, moved for a long footprint, or from the given middle", () => {
  assertEquals(cellAnchor({ cw: 192, ch: 224 }, 1, 1), [96, 216]);
  assertEquals(cellAnchor({ cw: 384, ch: 288 }, 3, 1), [128, 280]);
  assertEquals(cellAnchor({ cw: 200, ch: 152, centre: [100, 107] }, 1, 1), [100, 139]);
});

Deno.test("a click on a roof gives the building, a click in the empty corner of its picture does not", () => {
  // a cell of 16 x 16 squares whose middle columns are full
  const cols = 24, rows = 28, alphas = Array.from({ length: cols * rows }, (_, i) => i % cols > 7 && i % cols < 16 ? 255 : 0);
  const outline = outlineOf({ cw: 192, ch: 224 }, 8, cols, alphas), near = { id: "near", x: 10, y: -4, w: 1, h: 1, z: 6, outline };
  const at = toScreen(view, win, 10, -4, 6);
  assertEquals(pickSprite(view, win, at.sx, at.sy - 90 * view.zoom, [near])?.id, "near");
  assertEquals(pickSprite(view, win, at.sx + 40 * view.zoom, at.sy - 20, [near]), null);
  // one tile behind: the nearer one wins where both are drawn
  assertEquals(pickSprite(view, win, at.sx, at.sy - 50, [{ ...near, id: "far", x: 11, y: -3 }, near])?.id, "near");
});

Deno.test("camera: the wheel zooms round the player he follows, at the mouse once a drag freed it; back() takes it back", () => {
  const c = new SceneCamera(), pin = { sx: 900, sy: 200 };
  const settle = () => { for (let i = 0; i < 120; i++) c.step(1 / 60, win); };
  c.follow(5, 5, 2);
  c.zoomBy(1.5, pin);
  settle();
  assertEquals(c.view, { x: 5, y: 5, z: 2, zoom: 1.5 });
  c.follow(5.2, 5, 2.5); // he walks: the turn does not wait for the camera
  c.turnTo(1);
  assertEquals(c.view, { x: 5.2, y: 5, z: 2.5, zoom: 1.5, turn: 1 });
  assertEquals(c.free, false);
  c.turnTo(0);

  const held = toLand(c.view, win, 400, 300, c.view.z);
  c.drag(60, -35);
  const now = toLand(c.view, win, 460, 265, c.view.z);
  assertAlmostEquals(now.x, held.x, 1e-6);
  assertAlmostEquals(now.y, held.y, 1e-6);
  c.follow(6, 5, 2);
  assert(c.free, "a drag stays where the player left it");
  const before = toLand(c.view, win, pin.sx, pin.sy);
  c.zoomBy(1.5, pin);
  settle();
  const after = toLand(c.view, win, pin.sx, pin.sy);
  assertAlmostEquals(after.x, before.x, 1e-6);
  assertAlmostEquals(after.y, before.y, 1e-6);
  c.back();
  for (let i = 0; i < 300; i++) c.step(1 / 60, win);
  assertAlmostEquals(c.view.x, 6, 0.01);
  assertEquals(c.step(1 / 60, win), false, "nothing moves any more: nothing to send");
});

Deno.test("softLevel: from one tile to the next without a step", () => {
  const level = (x: number, y: number) => x * 2 + y;
  assertEquals(softLevel(level, 3, 4), 10);
  assertAlmostEquals(softLevel(level, 3.5, 4.25), 11.25);
});

Deno.test("camera: small bumps under the player do not move the view up or down, a cliff does softly and to the end", () => {
  const c = new SceneCamera(), win = { w: 800, h: 600 }, dt = 1 / 60;
  c.follow(0, 0, 10);
  for (let i = 0; i < 120; i++) c.follow(i / 10, 0, 10 + (i >> 4) % 2), c.step(dt, win);
  assertEquals(c.view.z, 10);
  let speed = 0, jolt = 0;
  for (let i = 0; i < 300; i++) {
    const was = c.view.z;
    c.follow(12, 0, 0), c.step(dt, win);
    const now = c.view.z - was;
    assert(now <= 0, "it never goes back");
    jolt = Math.max(jolt, Math.abs(now - speed)), speed = now;
  }
  assert(jolt < 0.03, `no jolt at the start: ${jolt}`);
  assert(c.view.z < 2 && !c.step(dt, win), "it arrives, then rests");
});
