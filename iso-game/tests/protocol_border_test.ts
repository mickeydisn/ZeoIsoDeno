/**
 * The border between the worker and the web app is `iso-game/protocol/`.
 *
 * - iso-game/ never imports the web app (`@iso-web` or apps/game-iso/web).
 * - apps/game-iso/web/js/ and apps/game-iso2/web/js/ import the engine only from
 *   `protocol/`; the one exception is the bundler entry `gameWorker.ts`, which
 *   loads the worker.
 *
 * - every message a page builds with `msgToWorker` has a handler in the worker
 *   (else a page that waits for the answer waits for ever).
 *
 * Only `import … from` / `import(…)` specifiers are checked, so comments that
 * name a path do not count.
 *
 *   deno test -A iso-game/tests
 */
import { assert, assertEquals } from "@std/assert";
import { dirname, fromFileUrl, join, relative, resolve, SEPARATOR } from "jsr:@std/path@1";

const GAME = resolve(dirname(fromFileUrl(import.meta.url)), "..");
const ROOT = resolve(GAME, "..");
const PAGES = ["game-iso", "game-iso2"].map((app) => join(ROOT, "apps", app, "web/js"));

/** Import specifiers of a file: `from "x"`, `import "x"`, `import("x")`. */
const SPECIFIER = /(?:\bfrom\s+|\bimport\s*\(?\s*)["']([^"']+)["']/g;

async function* tsFiles(dir: string): AsyncGenerator<string> {
  for await (const e of Deno.readDir(dir)) {
    const p = join(dir, e.name);
    if (e.isDirectory) {
      if (
        e.name !== "tests" && !e.name.startsWith(".") &&
        !e.name.startsWith("_")
      ) yield* tsFiles(p);
    } else if (e.name.endsWith(".ts") && !e.name.endsWith("_test.ts")) yield p;
  }
}

async function imports(file: string): Promise<string[]> {
  const text = await Deno.readTextFile(file);
  return [...text.matchAll(SPECIFIER)].map((m) => m[1]);
}

/** Absolute path of a relative specifier, or the specifier itself. */
function target(file: string, spec: string): string {
  return spec.startsWith(".") ? resolve(dirname(file), spec) : spec;
}

Deno.test("iso-game/ imports nothing from the web app", async () => {
  const bad: string[] = [];
  for await (const file of tsFiles(GAME)) {
    for (const spec of await imports(file)) {
      const t = target(file, spec);
      if (t.startsWith("@iso-web/") || t.startsWith(join(ROOT, "apps"))) {
        bad.push(`${relative(ROOT, file)}: ${spec}`);
      }
    }
  }
  assertEquals(bad, []);
});

Deno.test("web app imports the engine only from iso-game/protocol/", async () => {
  const protocol = join(GAME, "protocol");
  const bad: string[] = [];
  for (const web of PAGES) {
    const entries = ["gameWorker.ts", "sceneWorker.ts"].map((f) => join(web, f)); // the two workers a page starts
    for await (const file of tsFiles(web)) {
      if (entries.includes(file)) continue;
      for (const spec of await imports(file)) {
        // "/" on Linux, "\\" on Windows
        const t = spec.startsWith("@iso-game/") ? join(GAME, spec.slice(10)) : target(file, spec);
        if (t.startsWith(GAME + SEPARATOR) && !t.startsWith(protocol + SEPARATOR)) {
          bad.push(`${relative(ROOT, file)}: ${spec}`);
        }
      }
    }
  }
  assertEquals(bad, []);
});

Deno.test("every message of the pages has a handler in the worker", async () => {
  const handled = new Set<string>();
  for await (const file of tsFiles(GAME)) {
    for (const m of (await Deno.readTextFile(file)).matchAll(/gameAction\s*(?:<[^()]*>)?\s*\(\s*"(\w+)"/g)) handled.add(m[1]);
  }
  assert(handled.size > 20, "the handlers were not found");
  const bad: string[] = [];
  for (const web of PAGES) {
    for await (const file of tsFiles(web)) {
      for (const m of (await Deno.readTextFile(file)).matchAll(/\bmsgToWorker\.(\w+)\(/g)) {
        if (!handled.has(m[1])) bad.push(`${relative(ROOT, file)}: ${m[1]}`);
      }
    }
  }
  assertEquals(bad, []);
});
