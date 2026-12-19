import { assertEquals } from "@std/assert";
import { switchItemsToVoxel } from "../mapSwitch.ts";

Deno.test("map switch: keys with a vox_ asset switch, the rest and every other field stay", () => {
  const items = {
    version: 1,
    items: [
      { b: ["-10"], key: "rockLarge_NE#C110_B110", cFilter: "C110_B110", flore: { mod: 128, eq: 0 } },
      { b: ["2"], key: "tree_oak_SW#C80", cFilter: "C80" },
      { b: ["3"], key: "house_NE#C1", cFilter: "C1" },
      { b: ["4"], key: "vox_tree_oak_NE#C1", cFilter: "C1" },
      { b: ["8"], key: "tree_oak_NE#undefined" },
    ],
  };
  const { items: out, switched } = switchItemsToVoxel(items, new Set(["vox_rockLarge", "vox_tree_oak"]));
  assertEquals(switched, 3);
  assertEquals(out.items.map((i) => i.key), ["vox_rockLarge_NE#C110_B110", "vox_tree_oak_SW#C80", "house_NE#C1", "vox_tree_oak_NE#C1", "vox_tree_oak_NE#undefined"]);
  assertEquals(out.items[0].flore, items.items[0].flore);
  assertEquals(out.items[0].cFilter, "C110_B110");
  // Twice is the same as once.
  assertEquals(switchItemsToVoxel(out, new Set(["vox_rockLarge", "vox_tree_oak"])).switched, 0);
});
