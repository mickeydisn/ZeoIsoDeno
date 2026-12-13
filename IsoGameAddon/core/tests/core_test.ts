import { assertEquals } from "@std/assert";
import { crc32, zipStore } from "../web/zip.ts";
import { clampNum, typedNum } from "../web/num.ts";
import { cleanRel, filesIn, safeFileName } from "../web/fsAccess.ts";

Deno.test("crc32 matches the reference value", () => {
  assertEquals(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
});

Deno.test("zipStore writes local headers, central directory and end record", async () => {
  const data = new TextEncoder().encode("hello");
  const bytes = new Uint8Array(await zipStore([{ name: "a.txt", data }]).arrayBuffer());
  const view = new DataView(bytes.buffer);
  assertEquals(view.getUint32(0, true), 0x04034b50);
  assertEquals(bytes.length, 30 + 5 + 5 + 46 + 5 + 22);
  const end = bytes.length - 22;
  assertEquals(view.getUint32(end, true), 0x06054b50);
  assertEquals(view.getUint16(end + 10, true), 1);
  assertEquals(view.getUint32(end + 16, true), 40, "central directory offset");
});

Deno.test("clampNum / typedNum", () => {
  const r = { min: 0, max: 10, integer: true };
  assertEquals(clampNum("12", r, 5), 10);
  assertEquals(clampNum("x", r, 5), 5);
  assertEquals(clampNum(undefined, r, 5), 5);
  assertEquals(clampNum(1.236, { min: 0, max: 3 }, 1), 1.24);
  assertEquals(typedNum("1.", r, 7), 7);
  assertEquals(typedNum("-", r, 7), 7);
  assertEquals(typedNum("3", r, 7), 3);
});

Deno.test("path helpers", () => {
  assertEquals(cleanRel("a\\b/./../c/"), "a/b/c");
  assertEquals(safeFileName(' a:b  "c" '), "a_b _c_");
  assertEquals(safeFileName("  ", "group"), "group");
  const f = (n: string) => new File([], n);
  const files = new Map([["x.png", f("x")], ["sub/y.png", f("y")], ["sub/deep/z.png", f("z")], ["sub/n.json", f("n")]]);
  const png = (n: string) => n.endsWith(".png");
  assertEquals(filesIn(files, "", png).map((e) => e.name), ["x.png"]);
  assertEquals(filesIn(files, "sub", png).map((e) => e.name), ["y.png"]);
});

Deno.test("fixedSheet: names and the sheets the Row Composer reads", async () => {
  const { fixedName, isFixedName, originalName, sourceSheets } = await import("../web/fixedSheet.ts");
  assertEquals(fixedName("a.png"), "a_fixed.png");
  assertEquals(isFixedName("a_fixed.PNG"), true);
  assertEquals(isFixedName("a.png"), false);
  assertEquals(originalName("a_fixed.png"), "a.png");
  assertEquals(sourceSheets(["b.png", "a_fixed.png", "a.png", "c_fixed.png"]), [
    { name: "a.png", file: "a_fixed.png", fixed: true },
    { name: "b.png", file: "b.png", fixed: false },
    { name: "c.png", file: "c_fixed.png", fixed: true },
  ]);
});
