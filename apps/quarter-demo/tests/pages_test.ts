/** The demonstrator as plain files (pages.ts): its requests find their files wherever the site is, and its sheets are there. */
import { assertEquals } from "@std/assert";
import { dataFile, sheetsOf, SHIM } from "../pages.ts";

/** What a script of a site at this address really asks for, once the shim has run before it. */
function askedFrom(site: string, urls: string[]): string[] {
  const asked: string[] = [], page = { fetch: (u: string) => void asked.push(u) as unknown };
  new Function("globalThis", SHIM.replace("import.meta.url", JSON.stringify(`${site}quarter-demo/js/main.js`)))(page);
  for (const u of urls) page.fetch(u);
  return asked;
}

Deno.test("the requests of the scripts go to the files of the site, in a folder or at the root", () => {
  for (const site of ["https://someone.github.io/ZeoIsoDeno/", "http://localhost:8000/"]) {
    const origin = new URL(site).origin;
    // the page asks from the root of the host, the worker with the host before it
    assertEquals(askedFrom(site, ["/game-rules/api/state", `${origin}/api/asset-config`, `${origin}/img/asset-opti/life/ground.png`, "https://else.org/api/x"]),
      [`${site}${dataFile("/game-rules/api/state")}`, `${site}data/api_asset-config.json`, `${site}img/asset-opti/life/ground.png`, "https://else.org/api/x"]);
  }
});

Deno.test("the sheets kept: those a quarter names, turned or tinted, and the land's", () => {
  const group = (src: string, label: string) => ({ group: label, src, images: [{ label }] }) as never;
  const kept = sheetsOf([group("voxel-kit/a.png", "3d-a_wall_0"), group("voxel-kit/b.png", "3d-b_wall_0"), group("life/ground.png", "ground_grass_0"), group("banana3/x.png", "x")], [{ tiles: ["3d-a_wall_0_NE#hue(10)"] }] as never);
  assertEquals(kept.map((g) => g.src), ["voxel-kit/a.png", "life/ground.png"]);
});
