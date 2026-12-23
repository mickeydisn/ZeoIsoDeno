import { assert, assertEquals, assertNotEquals } from "jsr:@std/assert@1";
import { assetCellName, assetImageCells } from "../../sheetConfig.ts";
import { effectCells, EFFECTS, FX_FRAMES } from "../effects.ts";
import { BEAST_CELL, beastAnims, BEASTS } from "../animals.ts";
import { NATURE, orePicture, regrowPicture } from "../nature.ts";
import { ROCK_CELL, rockLook, rockPicture, ROCKS } from "../rocks.ts";
import { cargoPlane, porter } from "../machines.ts";
import { beltCell, BELTS, railCell, roadCell, ROADS, GAUGE, RIM, ROAD_HALF } from "../track.ts";
import { LEVEL, RAMP_CELL, rampCell, SIDE_CELL, sideImages } from "../relief.ts";
import { Raster } from "../../../raster/raster.ts";
import { arm } from "../works.ts";
import { astronautAnims, PERSON_CELL, tradeAnims, TRADES } from "../people.ts";
import { type Anim, type Cell, headingOf, lifeGroup, onlyNew, renderCell } from "../sheet.ts";

/** Every frame draws something that stays inside its cell. */
function fits(anims: Anim[], size: Cell, rows: number[]) {
  for (const a of anims) {
    for (let f = 0; f < a.frames; f++) {
      const faces = a.draw(f);
      for (const r of rows) {
        const cell = renderCell(faces, headingOf(r), size);
        let drawn = 0, edge = 0;
        for (let y = 0; y < size.h; y++) {
          for (let x = 0; x < size.w; x++) {
            if (!cell.data[(y * size.w + x) * 4 + 3]) continue;
            drawn++;
            if (x === 0 || y === 0 || x === size.w - 1 || y === size.h - 1) edge++;
          }
        }
        assert(drawn > 300, `${a.label} frame ${f} row ${r}: empty`);
        assertEquals(edge, 0, `${a.label} frame ${f} row ${r}: leaves its cell`);
      }
    }
  }
}

Deno.test("the astronaut and every trade keep every frame inside the cell", () => {
  fits(astronautAnims(), PERSON_CELL, [0, 1, 2, 3, 4, 5, 6, 7]);
  for (const t of TRADES) for (const female of [true, false]) fits(tradeAnims(t, female), PERSON_CELL, [1, 6]);
});

Deno.test("the animals stand, walk, eat and lie inside their cell", () => {
  for (const b of BEASTS) fits(beastAnims(b), BEAST_CELL, [1, 3, 5, 7]);
});

Deno.test("the group of a sheet cuts as many frames as each gesture has", () => {
  const group = lifeGroup("life_man_astronaut", astronautAnims(), PERSON_CELL);
  const walk = group.images[1];
  assertEquals([walk.label, walk.row, walk.frames], ["man_astronaut_walk", 8, 6]);
  assertEquals(assetImageCells(group.imgType, walk, 1).length, 8 * 6);
});

Deno.test("a sheet is the same from one bake to the next", () => {
  const draw = () => renderCell(astronautAnims()[1].draw(2), 45, PERSON_CELL).data;
  assertEquals(draw(), draw());
});

Deno.test("a rock of the map: stones of five shapes a size, dressed for the ground; ores of their own", () => {
  const grounds = [[206, 188, 132], [90, 150, 60], [236, 242, 248], [128, 124, 120]];
  assertEquals(grounds.map(rockLook), ["sand", "moss", "snow", "grey"]);
  for (const size of ["stone_smallC", "stone_largeD", "stone_tallA", "rockSmall", "rockLarge", "rocksTall", "rocks"]) {
    const drawn = new Set(Array.from({ length: 40 }, (_, seed) => rockPicture(`vox_${size}`, "moss", seed)!));
    assert(drawn.size >= 5, size);
    drawn.forEach((label) => assert(label in ROCKS, label));
  }
  for (const ore of ["stone", "coal", "iron", "copper", "clay", "oil"]) {
    for (const state of ["", "_mid", "_low"]) {
      for (const ground of grounds) assert(rockPicture(`vox_ore_${ore}${state}`, rockLook(ground), 3)! in ROCKS, ore + state);
    }
  }
  assertEquals(rockPicture("vox_young_rock", "grey", 1), null);
  assertEquals(rockPicture("vox_tree_oak", "grey", 1), null);
  // nothing is cut by the sides of its cell
  for (const [label, draw] of Object.entries(ROCKS)) {
    const { data, width, height } = renderCell(draw(), 90, ROCK_CELL), solid = (x: number, y: number) => data[(y * width + x) * 4 + 3] > 0;
    for (let i = 0; i < width; i++) assert(!solid(i, 0) && !solid(i, height - 1) && !solid(0, i) && !solid(width - 1, i), label);
  }
});

Deno.test("a cut plant, a mined deposit: each state has a drawing", () => {
  assertEquals(regrowPicture("VoxTree", "vox_tree_oak", 0), "vox_stump");
  assertEquals(regrowPicture("VoxTree", "vox_tree_pineTallB", 0.7), "vox_young_pine");
  assertEquals(regrowPicture("VoxFlower", "vox_plant_bush", 0.2), "vox_cut");
  for (const label of ["vox_stump", "vox_young_pine", "vox_cut", "vox_young_bush", "vox_field_ripe"]) assert(label in NATURE, label);
  assertEquals([1, 0.4, 0.1].map((s) => orePicture("vox_ore_iron", s)), ["vox_ore_iron", "vox_ore_iron_mid", "vox_ore_iron_low"]);
});

Deno.test("two pieces of way meet: the same pixels on the sides they share", () => {
  // the middle of the NE side of a tile, seen from a piece joined NE and from the SW side of the next
  const lit = (mask: number, x: number, y: number) => roadCell("stone", mask).data[(y * 144 + x) * 4 + 3] > 0;
  assert(lit(1, 103, 24) && lit(4, 40, 56));
  assert(!lit(4, 103, 24), "a piece does not reach a side it is not joined by");
  for (const kind of ["rail", "erail"] as const) assert(railCell(kind, 5).data.some((v) => v > 0));
});

Deno.test("every join of a path covers the same 88 % of the sides it is joined by, for every kind", () => {
  // along each side of the diamond, just inside it: u towards NE, v towards NW
  const at: ((t: number) => [number, number])[] = [(t) => [0.985, t], (t) => [t, 0.985], (t) => [0.015, t], (t) => [t, 0.015]];
  for (const kind of ROADS) {
    for (let mask = 1; mask < 16; mask++) {
      const cell = roadCell(kind, mask);
      const lit = (u: number, v: number) => cell.data[(Math.floor(72 - 32 * (u + v)) * 144 + Math.floor(72 + 64 * (u - v))) * 4 + 3] > 0;
      at.forEach((side, i) => {
        if (mask & (1 << i)) assert([0.1, 0.3, 0.5, 0.7, 0.9].every((t) => lit(...side(t))), `${kind} ${mask} side ${i}`);
      });
    }
  }
});

Deno.test("a belt runs: its four frames differ and come back to the first", () => {
  const at = (f: number) => beltCell("belt", "left", 1, f).data;
  assertNotEquals(at(0), at(1));
  assertEquals(at(0), at(4));
});

Deno.test("a load keeps only what it changes on its car", () => {
  const car = renderCell(tradeAnims("none", false)[0].draw(0), 0, PERSON_CELL);
  assert(onlyNew(car, car).data.every((v) => v === 0));
});

Deno.test("the arm, the robot and the plane move", () => {
  for (const draw of [(f: number) => arm(true, f), porter, cargoPlane]) assertNotEquals(draw(0), draw(1));
});

Deno.test("a row of frames is cut as one direction, frame by frame", () => {
  const cells = assetImageCells("default", { label: "fx_smoke", row: 0, frames: FX_FRAMES }, 0);
  assertEquals([cells.length, assetCellName("fx_smoke", cells[2])], [FX_FRAMES, "fx_smoke_NE_2"]);
});

Deno.test("every effect draws and moves", () => {
  for (const name of Object.keys(EFFECTS)) {
    const [first, , third] = effectCells(name);
    assert(first.data.some((v) => v > 0), name);
    assertNotEquals(first.data, third.data, name);
  }
});

Deno.test("a rail climbs from one level to the next without a break, the 4 ways", () => {
  for (let up = 0; up < 4; up++) {
    const [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][up];
    const out = new Raster(640, 480), x0 = 320, y0 = 300;
    // flat, low half, high half, flat one level up: tile n along the way up
    const pieces = [-1, 0, 1, 2].map((n) => ({
      cell: n === 0 || n === 1 ? rampCell("rail", n, up) : railCell("rail", up % 2 ? 10 : 5),
      front: n === 0 || n === 1 ? RAMP_CELL.anchor : [72, 72],
      x: x0 + 64 * (dx - dy) * n,
      y: y0 - 32 * (dx + dy) * n - (n === 2 ? LEVEL : 0),
    })).sort((a, b) => a.y - b.y);
    for (const p of pieces) {
      for (let y = 0; y < p.cell.height; y++) {
        for (let x = 0; x < p.cell.width; x++) {
          const k = (y * p.cell.width + x) * 4;
          if (p.cell.data[k + 3]) out.data.set(p.cell.data.subarray(k, k + 4), ((y + p.y - p.front[1]) * out.width + x + p.x - p.front[0]) * 4);
        }
      }
    }
    for (let t = -0.8; t < 2.8; t += 0.03) {
      for (const side of [-GAUGE, GAUGE]) {
        const x = 0.5 + dx * (t - 0.5) - dy * side, y = 0.5 + dy * (t - 0.5) + dx * side;
        const sx = Math.round(x0 + 64 * (x - y)), sy = Math.round(y0 - 32 * (x + y) - Math.max(0, Math.min(2, t)) * LEVEL / 2);
        const steel = [-2, -1, 0, 1, 2].some((e) => [0xe4, 0x6a].includes(out.data[((sy + e) * out.width + sx) * 4]));
        assert(steel, `way ${up}: the rail breaks at ${t.toFixed(2)}`);
      }
    }
  }
});

Deno.test("the sides and stairs of the relief: a face under the near edges, a lip on the far ones", () => {
  const labels = sideImages().map((i) => i.label);
  for (const kind of [...ROADS, ...BELTS]) assert(labels.includes(`path_${kind}_step`) && labels.includes(`path_${kind}_step2`), kind);
  for (const kind of ROADS) assert(labels.includes(`path_${kind}_step_fill`) && labels.includes(`path_${kind}_step2_fill`), kind);
  assert(labels.includes("ground_fill") && labels.includes("ground_cut_grass"));
  const rows = (c: Raster) => Array.from({ length: c.height }, (_, y) => y).filter((y) => Array.from({ length: c.width }, (_, x) => c.data[(y * c.width + x) * 4 + 3]).some((a) => a));
  for (const image of sideImages()) {
    const [ne, , sw] = image.cells;
    // the lip stays on the top of the tile, the face hangs one level (two for `_step2`) under its front vertex at most
    const levels = image.label.includes("_step2") ? 2 : 1;
    assert(Math.max(...rows(ne)) < SIDE_CELL.anchor[1], image.label);
    assert(Math.max(...rows(sw)) >= SIDE_CELL.anchor[1] && Math.max(...rows(sw)) < SIDE_CELL.anchor[1] + levels * LEVEL, image.label);
  }
});

Deno.test("the stairs of a path carry its two side lines down, in one and in two levels", () => {
  const stairs = sideImages().filter((i) => /^path_stone_step2?$/.test(i.label));
  assertEquals(stairs.length, 2);
  for (const [n, image] of stairs.entries()) {
    const se = image.cells[3], column = (s: number) => {
      const x = Math.floor(72 + 64 * s), found: number[] = [];
      for (let y = 0; y < se.height; y++) if (se.data[(y * se.width + x) * 4 + 3]) found.push(se.data[(y * se.width + x) * 4]);
      return found;
    };
    // the line of the side: one colour from the top of the flight to its foot
    const line = column(0.5 + ROAD_HALF - RIM / 2);
    assert(line.length >= (n + 1) * LEVEL - 2, `${image.label} ${line.length}`);
    assertEquals(new Set(line).size, 1, image.label);
  }
});
