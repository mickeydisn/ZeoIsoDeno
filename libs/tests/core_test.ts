import { assertEquals } from "@std/assert";
import { crc32 } from "../engine/core/crc32.ts";
import { zipStore } from "../web/zip.ts";
import { clampNum, typedNum } from "@iso-engine/core/num.ts";
import { cleanRel, filesIn, safeFileName } from "../web/fsAccess.ts";
import { isPng, pngHeaderSize } from "@iso-engine/raster/png.ts";
import { readPngSize } from "../server/files.ts";

Deno.test("crc32 matches the reference value", () => {
  assertEquals(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
});

Deno.test("zipStore writes local headers, central directory and end record", async () => {
  const data = new TextEncoder().encode("hello");
  const bytes = new Uint8Array(
    await zipStore([{ name: "a.txt", data }]).arrayBuffer(),
  );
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
  const files = new Map([["x.png", f("x")], ["sub/y.png", f("y")], [
    "sub/deep/z.png",
    f("z"),
  ], ["sub/n.json", f("n")]]);
  const png = (n: string) => n.endsWith(".png");
  assertEquals(filesIn(files, "", png).map((e) => e.name), ["x.png"]);
  assertEquals(filesIn(files, "sub", png).map((e) => e.name), ["y.png"]);
});

Deno.test("fixedSheet: names and the sheets the Row Composer reads", async () => {
  const { fixedName, isFixedName, originalName, sourceSheets } = await import(
    "@iso-engine/asset/fixedSheet.ts"
  );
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

Deno.test("pngHeaderSize reads the IHDR size, null for anything else", () => {
  const head = new Uint8Array([
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
    0,
    0,
    0,
    13,
    0x49,
    0x48,
    0x44,
    0x52,
    0,
    0,
    0,
    192,
    0,
    0,
    1,
    0xc0,
  ]);
  assertEquals(isPng(head), true);
  assertEquals(pngHeaderSize(head), { width: 192, height: 448 });
  assertEquals(pngHeaderSize(head.subarray(0, 20)), null);
  assertEquals(isPng(new TextEncoder().encode("not a png")), false);
  assertEquals(pngHeaderSize(new Uint8Array(24)), null);
});

Deno.test("readPngSize reads a file's header; null if it is not a PNG", async () => {
  const dir = await Deno.makeTempDir();
  try {
    const png = new Uint8Array([
      0x89,
      0x50,
      0x4e,
      0x47,
      0x0d,
      0x0a,
      0x1a,
      0x0a,
      0,
      0,
      0,
      13,
      0x49,
      0x48,
      0x44,
      0x52,
      0,
      0,
      0,
      2,
      0,
      0,
      0,
      3,
      8,
      6,
    ]);
    await Deno.writeFile(`${dir}/a.png`, png);
    await Deno.writeTextFile(`${dir}/b.png`, "x");
    assertEquals(await readPngSize(`${dir}/a.png`), { width: 2, height: 3 });
    assertEquals(await readPngSize(`${dir}/b.png`), null);
  } finally {
    await Deno.remove(dir, { recursive: true });
  }
});

Deno.test("fetchJson: JSON answer, server { error } message, HTTP status fallback", async () => {
  const { fetchJson, jsonBody } = await import("../web/http.ts");
  const real = globalThis.fetch;
  const answers: Record<string, Response> = {
    "/ok": new Response(JSON.stringify({ a: 1 }), { status: 200 }),
    "/bad": new Response(JSON.stringify({ error: "Bad name" }), {
      status: 400,
    }),
    "/gone": new Response("not json", { status: 404, statusText: "Not Found" }),
  };
  let sent: RequestInit | undefined;
  globalThis.fetch = ((url: string, init?: RequestInit) => {
    sent = init;
    return Promise.resolve(answers[url]);
  }) as typeof fetch;
  try {
    assertEquals(await fetchJson("/ok", jsonBody("PUT", { b: 2 })), { a: 1 });
    assertEquals(sent?.method, "PUT");
    assertEquals(sent?.body, '{"b":2}');
    assertEquals(
      jsonBody("PUT", "raw").body,
      "raw",
      "a string body is sent as is",
    );
    await fetchJson("/bad").then(
      () => assertEquals("resolved", "rejected"),
      (e) => assertEquals(e.message, "Bad name"),
    );
    await fetchJson("/gone").then(
      () => assertEquals("resolved", "rejected"),
      (e) => assertEquals(e.message, "404 Not Found"),
    );
  } finally {
    globalThis.fetch = real;
  }
});

Deno.test("readLocal / writeLocal round-trip, {} for missing or bad JSON", async () => {
  const { readLocal, writeLocal } = await import("../web/dom.ts");
  const key = "isogameaddon-test-" + crypto.randomUUID();
  try {
    assertEquals(readLocal(key), {});
    writeLocal(key, { a: 1, b: [2] });
    assertEquals(readLocal(key), { a: 1, b: [2] });
    localStorage.setItem(key, "{oops");
    assertEquals(readLocal(key), {});
    localStorage.setItem(key, "[1,2]");
    assertEquals(readLocal(key), {});
  } finally {
    localStorage.removeItem(key);
  }
});

Deno.test("animFolder: folder and file names of an exported animation group", async () => {
  const { animFileIndex, animFileName, animFolderName, isAnimFolder } =
    await import("@iso-engine/asset/animFolder.ts");
  assertEquals(animFolderName("Perso-Move"), "perso-move");
  assertEquals(animFileName(0), "anim-1.png");
  assertEquals(animFileIndex("anim-12.png"), 11);
  assertEquals(animFileIndex("anim-0.png"), -1);
  assertEquals(animFileIndex("Perso-Move.png"), -1);
  assertEquals(isAnimFolder(["anim-1.png", "anim-2.png"]), true);
  assertEquals(isAnimFolder(["anim-1.png", "Wall.png"]), false);
  assertEquals(isAnimFolder([]), false);
});
