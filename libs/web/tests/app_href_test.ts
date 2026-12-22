/** Links between apps stay on the server of the page when it serves them, else they go to the main server. */
import { assertEquals } from "@std/assert";
import { SERVER_PORT } from "@iso-engine/config/paths.ts";
import { appHref } from "../appNav.ts";

const at = (port: string) => ({ protocol: "http:", hostname: "localhost", port });

Deno.test("appHref: same origin when it serves the apps, the main server only as fallback", () => {
  assertEquals(appHref("/game-world/", at(String(SERVER_PORT)), false), "/game-world/");
  assertEquals(appHref("/game-world/", at("8104"), true), "/game-world/");
  assertEquals(appHref("/game-world/", at("8101"), false), `http://localhost:${SERVER_PORT}/game-world/`);
});
