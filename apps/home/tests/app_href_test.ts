/** Links between apps stay on the server of the page when it serves them, else they go to the main server. */
import { assertEquals } from "@std/assert";
import { Application } from "https://deno.land/x/oak/mod.ts";
import { SERVER_PORT } from "@iso-engine/config/paths.ts";
import { appHref } from "../../../libs/web/appNav.ts";
import { appsAnswers } from "../../../libs/server/webApp.ts";

const at = (port: string) => ({ protocol: "http:", hostname: "localhost", port });

Deno.test("appHref: same origin when it serves the apps, the main server only as fallback", () => {
  assertEquals(appHref("/game-world/", at(String(SERVER_PORT)), false), "/game-world/");
  assertEquals(appHref("/game-world/", at("8104"), true), "/game-world/");
  assertEquals(appHref("/game-world/", at("8101"), false), `http://localhost:${SERVER_PORT}/game-world/`);
});

Deno.test("appsAnswers: the main server says so, an app alone does not, no 404", async () => {
  for (const main of [true, false]) {
    const app = new Application().use(appsAnswers(main));
    const server = await app.handle(new Request("http://x/apps/server.json"));
    assertEquals([server!.status, await server!.text()], main ? [200, '{"main":true}'] : [204, ""]);
    assertEquals((await app.handle(new Request("http://x/apps/menu-3d.json")))!.status, 204);
  }
});
