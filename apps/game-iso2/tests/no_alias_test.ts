/**
 * Iso game 2 is a copy of apps/game-iso: `@game-page/` points to the ORIGINAL
 * (deno.json), so one such import would silently run the other game's code.
 *
 *   deno test -A apps/game-iso2/tests
 */
import { assertEquals } from "@std/assert";
import { dirname, fromFileUrl, relative, resolve } from "jsr:@std/path@1";

const APP = resolve(dirname(fromFileUrl(import.meta.url)), "..");

/** An import of the alias or of the original's folder: `from "x"`, `import "x"`, `import("x")`. */
const OTHER_GAME = /(?:\bfrom\s+|\bimport\s*\(?\s*)["'](?:@game-page\/|[^"']*game-iso\/)[^"']*["']/g;

async function* codeFiles(dir: string): AsyncGenerator<string> {
  for await (const e of Deno.readDir(dir)) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory) yield* codeFiles(p);
    else if (/\.(ts|js|html)$/.test(e.name)) yield p;
  }
}

Deno.test("iso game 2 imports nothing from apps/game-iso", async () => {
  const bad: string[] = [];
  for await (const file of codeFiles(APP)) {
    for (const found of (await Deno.readTextFile(file)).match(OTHER_GAME) ?? []) {
      bad.push(`${relative(APP, file)}: ${found}`);
    }
  }
  assertEquals(bad, []);
});
