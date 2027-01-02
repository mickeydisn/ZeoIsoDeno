import { assert, assertAlmostEquals, assertEquals } from "@std/assert";
import { presetById, SHEET_COL_DIRS, TILE_ISO, type TileIsoForm } from "../tileIsoConfig.ts";
import { project } from "../../../iso/tileOutline.ts";
import { canDerive, cellTurns, DERIVE_A_FIRST, DERIVE_B_FIRST, deriveFamily, deriveKindsOf, deriveLabels, derivePlan, derivedTileIso } from "../derive.ts";
import {
  deriveOfRow,
  derivedRows,
  setDeriveOfRow,
  setTileOfRow,
  sheetModsEmpty,
} from "../../sheet/model.ts";
import { emptySheetMods } from "../../sheet/mods.ts";
import { formatConfig, parseConfig, validateConfig } from "../../sheet/format.ts";
import { defaultTileIso } from "../model.ts";

const slope = (more: Partial<TileIsoForm> = {}): TileIsoForm => ({ ...presetById("roof")!.form, ...more });
const DIRS = SHEET_COL_DIRS.slice(0, 4);

/** Label of the pixel where map point (x, y, z) (tile origin) is drawn. */
function labelAt(labels: Uint8Array, x: number, y: number, z: number): number {
  const p = project({ x, y, z });
  return labels[Math.floor(p.y) * TILE_ISO.cellW + Math.floor(p.x)];
}

Deno.test("derive: a corner takes the slope turned k and k + 1 of its row", () => {
  const f = slope();
  assertEquals(DIRS.map((d) => cellTurns(f, d)), [0, 1, 2, 3]);
  assertEquals(cellTurns(f, "N"), null);
  const p0 = derivePlan(f, "roofCorner", DIRS, 0)!;
  assertEquals([p0.k, p0.a.col, p0.b.col, p0.a.mirror, p0.b.mirror], [0, 0, 1, false, false]);
  const p3 = derivePlan(f, "roofValley", DIRS, 3)!;
  assertEquals([p3.k, p3.a.col, p3.b.col], [3, 3, 0]);
  // 8-axes columns (half turns) give nothing.
  assertEquals(derivePlan(f, "roofCorner", SHEET_COL_DIRS, 4), null);
  // A row that does not turn: the missing turn is the cell's own mirror, at even turns only.
  const still = slope({ turn: false });
  const m = derivePlan(still, "roofCorner", DIRS, 2)!;
  assertEquals([m.a.col, m.a.mirror, m.b.col, m.b.mirror], [2, false, 2, true]);
  assertEquals(derivePlan(slope({ turn: false, rot: 1 }), "roofCorner", DIRS, 0), null);
  // Not a square slope: nothing.
  assert(!canDerive(slope({ w: 1, d: 0.5 })));
  assertEquals(derivePlan(slope({ d: 0.5 }), "roofCorner", DIRS, 0), null);
  assert(!canDerive(presetById("cube")!.form));
});

Deno.test("derive: an off-centre slope is shifted onto the corner's centre", () => {
  const p = derivePlan(slope({ x: 0.44 }), "roofCorner", DIRS, 0)!;
  assertEquals([p.a.dx, p.a.dy], [0, 0]);
  // B is turned once: its centre (0, 0.44) goes to (0.44, 0).
  assertAlmostEquals(p.b.dx, TILE_ISO.stepX * 0.88, 1e-9);
  assertAlmostEquals(p.b.dy, 0, 1e-9);
});

Deno.test("derive: even turns cut the cell on its centre line", () => {
  const f = slope();
  const W = TILE_ISO.cellW;
  const at = (labels: Uint8Array, x: number) => labels[100 * W + x];
  const outer0 = deriveLabels(f, derivePlan(f, "roofCorner", DIRS, 0)!);
  assertEquals([at(outer0, 10), at(outer0, 180)], [1, 2]);
  const valley0 = deriveLabels(f, derivePlan(f, "roofValley", DIRS, 0)!);
  assertEquals([at(valley0, 10), at(valley0, 180)], [2, 1]);
  const outer2 = deriveLabels(f, derivePlan(f, "roofCorner", DIRS, 2)!);
  assertEquals([at(outer2, 10), at(outer2, 180)], [2, 1]);
});

Deno.test("derive: odd turns follow the faces of the corner", () => {
  // Outer corner turned 1: A (rises to +y) is the front face, B (rises to -x) the back one.
  const steep = slope();
  const outer = deriveLabels(steep, derivePlan(steep, "roofCorner", DIRS, 1)!);
  assertEquals(labelAt(outer, 0.5, 0.2, 0.2), 1);
  // Far above the peak: empty (B's high side is not part of the corner).
  assertEquals(outer[10 * TILE_ISO.cellW + 96], 0);
  // A low slope shows its back face: B.
  const low = slope({ h: 0.2 });
  const lowOuter = deriveLabels(low, derivePlan(low, "roofCorner", DIRS, 1)!);
  assertEquals(labelAt(lowOuter, 0.75, 0.6, 0.05), 2);
  assertEquals(labelAt(lowOuter, 0.5, 0.2, 0.04), 1);
  // Inner corner turned 1: the higher face wins.
  const valley = deriveLabels(steep, derivePlan(steep, "roofValley", DIRS, 1)!);
  // Front (x + y < 1): B (rises to -x) is the higher one; back: A.
  assertEquals(labelAt(valley, 0.3, 0.3, 0.7), 2);
  assertEquals(labelAt(valley, 0.6, 0.8, 0.8), 1);
});

Deno.test("derive: the derived rows of a sheet, on disk and in order", () => {
  const s = emptySheetMods();
  assert(sheetModsEmpty(s));
  // Not a slope row: nothing.
  setDeriveOfRow(s, 2, ["roofCorner"]);
  assertEquals(deriveOfRow(s, 2), []);
  setTileOfRow(s, 2, { ...defaultTileIso("roof") });
  setTileOfRow(s, 0, { ...defaultTileIso("roof") });
  assertEquals(deriveOfRow(s, 2), ["roofCorner"]);
  assertEquals(setDeriveOfRow(s, 0, ["roofValley", "roofCorner"]), true);
  assertEquals(setDeriveOfRow(s, 0, ["roofCorner", "roofValley"]), false);
  assert(!sheetModsEmpty(s));
  const rows = derivedRows(s, 4);
  assertEquals(rows.map((r) => [r.from, r.kind, r.conf.form.kind]), [
    [0, "roofCorner", "roofCorner"],
    [0, "roofValley", "roofValley"],
    [2, "roofCorner", "roofCorner"],
  ]);
  // A row past the sheet: not drawn.
  assertEquals(derivedRows(s, 2).length, 2);
  const text = formatConfig({ version: 1, dir: "d", sheets: { "a.png": s } });
  assert(text.includes(`"derive": {\n        "0": ["roofCorner", "roofValley"],\n        "2": ["roofCorner"]\n      }`), text);
  const back = parseConfig(JSON.parse(text), "d").sheets["a.png"];
  assertEquals(back.derive, s.derive);
  assertEquals(formatConfig({ version: 1, dir: "d", sheets: { "a.png": back } }), text);
  // Once the row is no slope, its derive is dropped.
  setTileOfRow(s, 2, defaultTileIso());
  assertEquals(parseConfig(JSON.parse(formatConfig({ version: 1, dir: "d", sheets: { "a.png": s } })), "d").sheets["a.png"].derive, {
    "0": ["roofCorner", "roofValley"],
  });
  assertEquals(validateConfig("d", { dir: "d", sheets: { "a.png": { derive: { "1": ["pyramid"] } } } }).length, 1);
});

const wall = (more: Partial<TileIsoForm> = {}): TileIsoForm => ({ ...presetById("wall")!.form, ...more });

Deno.test("derive: a wall gives a wall corner", () => {
  const f = wall();
  assertEquals(deriveFamily(f), "wall");
  assertEquals(deriveKindsOf(f), ["wallCorner"]);
  assert(canDerive(f, "wallCorner") && !canDerive(f, "roofCorner") && !canDerive(slope(), "wallCorner"));
  assertEquals(deriveFamily(presetById("cube")!.form), null);
  // The corner is the Wall corner preset (an L on the back edges).
  const corner = derivedTileIso(defaultTileIso("wall"), "wallCorner").form;
  const l = presetById("wallCorner")!.form;
  assertEquals([corner.kind, corner.w, corner.d, corner.h, corner.t, corner.rot, corner.turn], [l.kind, l.w, l.d, l.h, l.t, l.rot, l.turn]);
  assertAlmostEquals(corner.x, 0, 1e-9);
  assertAlmostEquals(corner.y, 0, 1e-9);
  // Each wall where it stands: no shift.
  const p = derivePlan(f, "wallCorner", DIRS, 3)!;
  assertEquals([p.k, p.a.col, p.b.col], [3, 3, 0]);
  for (const v of [p.a.dx, p.a.dy, p.b.dx, p.b.dy]) assertAlmostEquals(v, 0, 1e-9);
  // A wall that does not turn: the turned one is its mirror, moved to the +v edge.
  const m = derivePlan(wall({ turn: false }), "wallCorner", DIRS, 0)!;
  assertEquals([m.b.col, m.b.mirror], [0, true]);
  assertAlmostEquals(m.b.dx, 0, 1e-9);
});

Deno.test("derive: a wall corner shows the wall each ray meets first", () => {
  const f = wall();
  const l0 = deriveLabels(f, derivePlan(f, "wallCorner", DIRS, 0)!);
  // The inner faces of the back walls (+x: A, +y: B); A first elsewhere.
  assertEquals(labelAt(l0, 0.87, 0.3, 0.5), DERIVE_A_FIRST);
  assertEquals(labelAt(l0, 0.3, 0.87, 0.5), DERIVE_B_FIRST);
  assertEquals(labelAt(l0, 0.3, 0.3, 0), DERIVE_A_FIRST);
  // Turned twice: the front walls (x = 0: A, y = 0: B).
  const l2 = deriveLabels(f, derivePlan(f, "wallCorner", DIRS, 2)!);
  assertEquals(labelAt(l2, 0.06, 0.6, 0.5), DERIVE_A_FIRST);
  assertEquals(labelAt(l2, 0.6, 0.06, 0.5), DERIVE_B_FIRST);
});

Deno.test("derive: a wall row's rows on disk", () => {
  const s = emptySheetMods();
  setTileOfRow(s, 1, defaultTileIso("wall"));
  setDeriveOfRow(s, 1, ["wallCorner"]);
  assertEquals(deriveOfRow(s, 1), ["wallCorner"]);
  assertEquals(derivedRows(s, 2).map((r) => [r.from, r.kind, r.conf.form.kind, r.source.kind]), [
    [1, "wallCorner", "corner", "box"],
  ]);
  const back = parseConfig(JSON.parse(formatConfig({ version: 1, dir: "d", sheets: { "a.png": s } })), "d").sheets["a.png"];
  assertEquals(back.derive, { "1": ["wallCorner"] });
  // A wall's kinds are dropped from a slope row.
  setTileOfRow(s, 1, defaultTileIso("roof"));
  assertEquals(deriveOfRow(s, 1), []);
  assertEquals(parseConfig(JSON.parse(formatConfig({ version: 1, dir: "d", sheets: { "a.png": s } })), "d").sheets["a.png"].derive, {});
});
