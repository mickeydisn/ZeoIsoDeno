/** One writer of the asset configs: no app writes iso-config/asset-composer or asset-manager on its own. */
import { assertEquals } from "jsr:@std/assert";
import { fromFileUrl } from "jsr:@std/path@1";

const root = fromFileUrl(new URL("../../", import.meta.url));
const DIRECT = /\.(write|remove)\(\s*"asset-(composer|manager)"/;

async function* sources(dir: string): AsyncGenerator<string> {
  for await (const e of Deno.readDir(root + dir)) {
    const path = `${dir}/${e.name}`;
    if (e.isDirectory && e.name !== "tests") yield* sources(path);
    else if (path.endsWith(".ts")) yield path;
  }
}

Deno.test("asset configs are written only through libs/server/assetWrites.ts", async () => {
  const found: string[] = [];
  for await (const path of sources("apps")) if (DIRECT.test(await Deno.readTextFile(root + path))) found.push(path);
  assertEquals(found, []);
});
