/**
 * The page and the worker still speak the same protocol (Review_02, 4.7).
 *
 *  - every event of `protocol/toScreen.ts` has a screen handler (and no more);
 *  - every `msgToWorker.<name>` the page uses has a worker handler;
 *  - every `emit("<name>", …)` in the engine is an event of `ToScreen`.
 *
 *   deno test -A apps/game-iso2/tests
 */
import { assert, assertEquals } from "@std/assert";
import { dirname, fromFileUrl, join, resolve } from "jsr:@std/path@1";
import { indexGameHandler } from "@iso-game/handlers/handlers.ts";
import { indexScreenHandler } from "../web/js/page/screen/index.ts";

const ROOT = resolve(dirname(fromFileUrl(import.meta.url)), "../../..");
const ENGINE = join(ROOT, "iso-game");
const WEB_JS = join(ROOT, "apps/game-iso2/web/js");

async function* tsFiles(dir: string): AsyncGenerator<string> {
  for await (const e of Deno.readDir(dir)) {
    const p = join(dir, e.name);
    if (e.isDirectory) {
      if (e.name !== "tests" && !e.name.startsWith(".")) yield* tsFiles(p);
    } else if (e.name.endsWith(".ts") && !e.name.endsWith("_test.ts")) yield p;
  }
}

/** Every match of group 1 of `re` over the .ts files of `dir`. */
async function collect(dir: string, re: RegExp): Promise<Set<string>> {
  const out = new Set<string>();
  for await (const f of tsFiles(dir)) {
    for (const m of (await Deno.readTextFile(f)).matchAll(re)) out.add(m[1]);
  }
  return out;
}

/** Event names declared in `interface ToScreen { … }`. */
async function toScreenNames(): Promise<string[]> {
  const text = await Deno.readTextFile(join(ENGINE, "protocol/toScreen.ts"));
  // version 2 hears the news too (`ToScreenNews`)
  const body = [...text.matchAll(/interface ToScreen(?:News)? \{([\s\S]*?)\r?\n\}/g)].map((m) => m[1]).join("\n");
  // top-level keys only: two-space indent
  return [...body.matchAll(/^ {2}(\w+)\??:/gm)].map((m) => m[1]);
}

Deno.test("protocol: every ToScreen event has a screen handler, and no other", async () => {
  const events = (await toScreenNames()).sort();
  assert(events.length > 5, "could not read ToScreen");
  assertEquals(Object.keys(indexScreenHandler).sort(), events);
});

Deno.test("protocol: every message the page sends has a worker handler", async () => {
  const sent = await collect(WEB_JS, /\bmsgToWorker\.(\w+)/g);
  assert(sent.size > 5, "found no msgToWorker call");
  const known = new Set(Object.keys(indexGameHandler));
  assertEquals([...sent].filter((a) => !known.has(a)).sort(), []);
});

Deno.test("protocol: every event the engine emits is declared in ToScreen", async () => {
  const declared = new Set(await toScreenNames());
  const emitted = await collect(ENGINE, /\bemit(?:\(|News\([\w.]+,)\s*["'](\w+)["']/g);
  assert(emitted.size > 3, "found no emit call");
  assertEquals([...emitted].filter((a) => !declared.has(a)).sort(), []);
});
