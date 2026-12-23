/** The Sound Workshop: in the apps menu, and every file its page loads is served. */
import { assert, assertEquals } from "@std/assert";
import { Application } from "https://deno.land/x/oak/mod.ts";
import { APP_LINKS } from "../../../libs/web/appNav.ts";
import { SOUND_MOUNT, soundRouter } from "../serve.ts";

Deno.test("the page and its files are served, and the menu links to it", async () => {
  assertEquals(APP_LINKS.find((a) => a.id === "generator-sound")?.path, `${SOUND_MOUNT}/`);
  const app = new Application().use(soundRouter.routes());
  const get = async (path: string) => (await app.handle(new Request(`http://x${SOUND_MOUNT}/${path}`)))!;
  const page = await (await get("")).text();
  const files = [...page.matchAll(/(?:src|href)="\.\/([^"]+\.(?:js|css))"/g)].map((m) => m[1]);
  assert(files.length >= 9, "the page loads its scripts and styles");
  for (const file of files) {
    const res = await get(file);
    assertEquals(res.status, 200, file);
    await res.body?.cancel();
  }
});
