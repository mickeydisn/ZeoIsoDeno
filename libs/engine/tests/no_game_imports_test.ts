/**
 * libs/ (engine, server, web) must not import the game or an app: the
 * imports go apps -> iso-game -> libs/engine -> iso-config, never back.
 * (Only libs/engine until Phase 4 moved the server code out of the game.)
 * Comments may name game files; only import specifiers are checked.
 *
 *   deno test -A @iso-engine/tests
 */
import { assertEquals } from "@std/assert";
import { dirname, fromFileUrl, join, relative, resolve } from "jsr:@std/path@1";

const LIBS = resolve(dirname(fromFileUrl(import.meta.url)), "../..");
const ROOT = resolve(LIBS, "..");
const FORBIDDEN_DIRS = ["iso-game", "apps"];
const FORBIDDEN_ALIASES = ["@iso-game/", "@game-page/"];
const SPECIFIER = /(?:from|import)\s*\(?\s*["']([^"']+)["']/g;

async function* tsFiles(dir: string): AsyncGenerator<string> {
  for await (const e of Deno.readDir(dir)) {
    const p = join(dir, e.name);
    if (e.isDirectory) yield* tsFiles(p);
    else if (e.name.endsWith(".ts")) yield p;
  }
}

Deno.test("libs/ imports nothing from iso-game/ or apps/", async () => {
  const bad: string[] = [];
  for await (const file of tsFiles(LIBS)) {
    const text = await Deno.readTextFile(file);
    for (const [, spec] of text.matchAll(SPECIFIER)) {
      const where = `${relative(ROOT, file)}: ${spec}`;
      if (FORBIDDEN_ALIASES.some((a) => spec.startsWith(a))) bad.push(where);
      else if (spec.startsWith(".")) {
        const target = relative(ROOT, resolve(dirname(file), spec));
        if (
          FORBIDDEN_DIRS.some((d) => target === d || target.startsWith(d + "/"))
        ) bad.push(where);
      }
    }
  }
  assertEquals(bad, []);
});
