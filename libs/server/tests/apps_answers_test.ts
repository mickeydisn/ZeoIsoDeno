/** What the apps menu asks the server of its page (webApp.ts appsAnswers). */
import { assertEquals } from "@std/assert";
import { Application } from "https://deno.land/x/oak/mod.ts";
import { appsAnswers } from "../webApp.ts";

Deno.test("appsAnswers: the main server says so, an app alone does not, no 404", async () => {
  for (const main of [true, false]) {
    const app = new Application().use(appsAnswers(main));
    const server = await app.handle(new Request("http://x/apps/server.json"));
    assertEquals([server!.status, await server!.text()], main ? [200, '{"main":true}'] : [204, ""]);
    assertEquals((await app.handle(new Request("http://x/apps/menu-3d.json")))!.status, 204);
  }
});
