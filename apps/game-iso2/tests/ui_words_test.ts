/** The words and pictures of the menus of this app: drawn icons only, and the shared code left as the 3D game has it. */
import { assertEquals } from "@std/assert";
import { ICON_NAMES } from "../web/js/ui/icons.ts";
import { MapCanvas } from "../../../libs/web/gameUi/map/mapCanvas.ts";

const WEB = new URL("../web/", import.meta.url);

function* sources(dir: URL): Generator<URL> {
  for (const e of Deno.readDirSync(dir)) {
    if (e.isDirectory) yield* sources(new URL(`${e.name}/`, dir));
    else if (e.name.endsWith(".ts")) yield new URL(e.name, dir);
  }
}

Deno.test("menus: no emoji and no icon font, only the drawn icons", () => {
  const bad: string[] = [], known = new Set<string>(ICON_NAMES);
  for (const dir of ["js/menu/", "js/hud/", "js/ui/"]) {
    for (const file of sources(new URL(dir, WEB))) {
      const text = Deno.readTextFileSync(file).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
      const name = file.pathname.slice(WEB.pathname.length);
      if (/\p{Emoji_Presentation}/u.test(text)) bad.push(`${name}: emoji`);
      if (/fa-(solid|regular)/.test(text)) bad.push(`${name}: icon font`);
      for (const m of text.matchAll(/svg: "([^"]+)"/g)) if (!known.has(m[1])) bad.push(`${name}: no icon ${m[1]}`);
    }
  }
  assertEquals(bad, []);
});

Deno.test("the shared map stays as the 3D game has it until a page asks for the snug one", () => assertEquals(MapCanvas.snug, false));
