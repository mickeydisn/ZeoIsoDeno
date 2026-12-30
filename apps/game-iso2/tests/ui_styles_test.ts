/** The styles of the game page stay clean: every rule serves, the colours are all in the theme. */
import { assertEquals } from "@std/assert";
import { dirname, resolve } from "node:path";
import { walk } from "jsr:@std/fs@1/walk";

const WEB = resolve(import.meta.dirname!, "../web"), KIT_THEME = "theme.css";
const SOURCES = [resolve(WEB, "js/ui"), resolve(WEB, "js/play"), resolve(WEB, "../../../libs/web/gameUi")];

/** The sheets of the page, by their `@import`s. */
async function sheets(file: string, out = new Map<string, string>()): Promise<Map<string, string>> {
  const text = (await Deno.readTextFile(file)).replace(/\/\*[\s\S]*?\*\//g, "");
  out.set(file, text);
  for (const [, to] of text.matchAll(/@import url\("([^"]+)"\)/g)) await sheets(resolve(dirname(file), to.replace("../lib/gameUi/", "../../../../libs/web/gameUi/")), out);
  return out;
}
const css = await sheets(resolve(WEB, "styles/play.css"));

/** All the words of the code, and the starts of those it makes (`st-${state}`). */
const words = new Set<string>(), starts = new Set<string>();
for (const from of SOURCES) {
  for await (const { path } of walk(from, { exts: [".ts"], skip: [/tests/] })) {
    const text = (await Deno.readTextFile(path)).replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");
    for (const [w] of text.matchAll(/[\w-]+/g)) words.add(w);
    for (const [, w] of text.matchAll(/([\w-]+)\$\{/g)) starts.add(w);
  }
}
const ruled = new Set([...css.values()].flatMap((t) => [...t.replace(/url\([^)]*\)/g, "").matchAll(/\.([a-zA-Z][\w-]*)/g)].map(([, c]) => c)));

Deno.test("styles: no rule without its use", () => assertEquals([...ruled].filter((c) => !words.has(c) && ![...starts].some((w) => c.startsWith(w))).sort(), []));

Deno.test("styles: the colours are in the theme alone", () => {
  const found = [...css].filter(([file]) => !file.endsWith(KIT_THEME)).flatMap(([file, text]) => [...text.matchAll(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/gi)].map(([c]) => `${file.split("/").at(-1)} ${c}`));
  assertEquals(found.filter((c) => !/#(game|world)$/.test(c)), []);
});
