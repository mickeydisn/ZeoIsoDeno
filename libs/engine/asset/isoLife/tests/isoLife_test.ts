import { assert, assertEquals, assertNotEquals } from "jsr:@std/assert@1";
import { assetCellName, assetImageCells } from "../../sheetConfig.ts";
import { effectCells, EFFECTS, FX_FRAMES } from "../effects.ts";
import { BEAST_CELL, beastAnims, BEASTS } from "../animals.ts";
import { NATURE, orePicture, regrowPicture } from "../nature.ts";
import { cargoPlane, porter } from "../machines.ts";
import { beltCell, railCell, roadCell } from "../track.ts";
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
