/**
 * iso-game/ runs in the game's web worker: no `Deno.*` and no oak.
 * The server side lives in libs/server/ (asset/, world/...).
 * Test files and tools/ (run by hand with Deno) are skipped; comments are
 * skipped too, only code lines are checked.
 *
 *   deno test -A iso-game/tests
 */
import { assertEquals } from "@std/assert";
import { dirname, fromFileUrl, join, relative, resolve } from "jsr:@std/path@1";

const GAME = resolve(dirname(fromFileUrl(import.meta.url)), "..");
const ROOT = resolve(GAME, "..");
const SERVER_CODE = /\bDeno\.|from\s+["'][^"']*\boak\b/;

async function* tsFiles(dir: string): AsyncGenerator<string> {
  for await (const e of Deno.readDir(dir)) {
    const p = join(dir, e.name);
    if (e.isDirectory) {
      if (e.name !== "tests" && e.name !== "tools" && !e.name.startsWith(".")) yield* tsFiles(p);
    } else if (e.name.endsWith(".ts") && !e.name.endsWith("_test.ts")) yield p;
  }
}

Deno.test("iso-game/ holds no server code (Deno.*, oak)", async () => {
  const bad: string[] = [];
  for await (const file of tsFiles(GAME)) {
    const lines = (await Deno.readTextFile(file)).split("\n");
    lines.forEach((line, i) => {
      const code = line.trimStart();
      if (
        code.startsWith("//") || code.startsWith("*") || code.startsWith("/*")
      ) return;
      if (SERVER_CODE.test(line)) {
        bad.push(`${relative(ROOT, file)}:${i + 1}: ${code}`);
      }
    });
  }
  assertEquals(bad, []);
});
