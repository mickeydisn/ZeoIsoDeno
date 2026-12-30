/** Without a file every building is exactly as written; an edit changes its drawing; back to the original restores it. */
import { assert, assertEquals } from "jsr:@std/assert";
import { emptyEdit } from "../../../libs/engine/generator/voxelBuilding/model/edits.ts";
import { editable, editedData, setEdit } from "@iso-engine/generator/voxelBuilding/placeable/buildingEdits.ts";
import { PLACEABLE_DATA, PLACEABLES } from "@iso-engine/generator/voxelBuilding/placeable/placeableData.ts";
import { placeable } from "../../../iso-game/3d/placeable.ts";

const at = { x: 0, y: 0, r: 0, seed: 1 };

Deno.test("no edit: every building reads the recipe's own data", () => {
  for (const { id } of PLACEABLES) assert(editedData(PLACEABLE_DATA, id) === PLACEABLE_DATA, id);
});

Deno.test("every building lists roles to edit", () => {
  for (const { id } of PLACEABLES) assert(editable(PLACEABLE_DATA, id).roles.length > 0, id);
});

Deno.test("an edit is in the drawing, and removing it gives the original back", () => {
  const before = placeable("hutte", at), { role } = editable(PLACEABLE_DATA, "hutte").roles[0];
  setEdit("hutte", { ...emptyEdit(), colors: { [role]: "#ff00ff" } });
  const edited = placeable("hutte", at);
  assert(edited.colors.some((v, i) => v !== before.colors[i]));
  setEdit("hutte", emptyEdit());
  assertEquals(placeable("hutte", at).colors, before.colors);
});
