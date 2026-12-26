/** The icons of the interface: well made drawings, one for each tab, and no emoji left in the words of the screens. */
import { assert, assertEquals } from "@std/assert";
import { ICON_NAMES, iconSvg } from "../web/js/ui/icons.ts";
import { TAB_DEFS } from "../web/js/ui/shell/tabs.ts";
import { BUILD_TABS } from "../web/js/ui/strips/buildStrip.ts";

Deno.test("each icon is a closed drawing in its box", () => {
  for (const name of ICON_NAMES) {
    const svg = iconSvg(name);
    assertEquals((svg.match(/<path /g) ?? []).length, (svg.match(/\/>/g) ?? []).length, name);
    for (const [, d] of svg.matchAll(/ d="([^"]+)"/g)) {
      assert(/^M/.test(d) && !/NaN|undefined/.test(d), name);
      for (const n of d.match(/-?\d+(\.\d+)?/g)!) assert(Number(n) >= 0 && Number(n) <= 48, `${name}: ${n} is out of the box`);
    }
  }
});

Deno.test("each tab and each tab of the build menu has its own icon", () => {
  for (const list of [TAB_DEFS, BUILD_TABS]) {
    assertEquals(new Set(list.map((t) => t.icon)).size, list.length);
    for (const t of list) assert(ICON_NAMES.includes(t.icon), t.id);
  }
});

Deno.test("no emoji in the interface", async () => {
  const root = new URL("../web/js/ui/", import.meta.url);
  const walk = async (dir: URL): Promise<void> => {
    for await (const e of Deno.readDir(dir)) {
      if (e.isDirectory) await walk(new URL(`${e.name}/`, dir));
      else assertEquals((await Deno.readTextFile(new URL(e.name, dir))).match(/\p{Extended_Pictographic}/gu), null, e.name);
    }
  };
  await walk(root);
});
