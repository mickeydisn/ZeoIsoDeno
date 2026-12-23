/**
 * Contact sheet of buildings, without the game: one picture with every asked building at `px` pixels a tile.
 *   deno run -A --no-lock sheet.ts <port> <out.png> <id[@fill],...|all> [px] [columns] [fit or ""] [person]
 * `person`: any word puts an inhabitant beside every drawing, for the scale.
 * The page (sheetPage.ts) is bundled from THIS copy of the repository and served on the port for the shot.
 */
import { launch } from "./lib.ts";
import { bundleTs, pathFrom } from "../../../libs/server/webApp.ts";
import { PLACEABLES } from "../../../iso-game/3d/placeable.ts";

const [port, out, list, px = "64", cols = "4", fit = "", person = ""] = Deno.args;
const ids = list === "all" ? PLACEABLES.map((p) => p.id).join(",") : list;
const js = await bundleTs(pathFrom(import.meta.url, "./sheetPage.ts"));
// the texture pack of the page (ZEO_PACK: another one, to try it)
const pack = Deno.env.get("ZEO_PACK") ?? pathFrom(import.meta.url, "../web/textures");
const server = Deno.serve({ hostname: "127.0.0.1", port: Number(port), onListen: () => {} }, async (req) =>
  new URL(req.url).pathname.startsWith("/textures/")
    ? await Deno.readFile(`${pack}/${new URL(req.url).pathname.split("/").pop()}`).then((b) => new Response(b), () => new Response("", { status: 404 }))
    : new URL(req.url).pathname === "/page.js"
    ? new Response(js, { headers: { "content-type": "application/javascript" } })
    : new Response(`<!doctype html><meta charset="utf-8"><body><script type="module" src="/page.js"></script>`, { headers: { "content-type": "text/html" } }));
const browser = await launch();
try {
  const page = await browser.newPage();
  page.on("pageerror", (e: any) => console.log("PAGE ERROR", e.message));
  // a shader that does not compile only shows on the console
  page.on("console", (m: any) => m.type() === "error" && console.log("PAGE CONSOLE", m.text().slice(0, 600)));
  await page.goto(`http://127.0.0.1:${port}/?ids=${ids}&px=${px}&cols=${cols}&fit=${fit}&person=${person}`);
  await page.waitForFunction(() => (globalThis as any).__done, { timeout: 90000 });
  const canvas = await page.$("canvas");
  await canvas!.screenshot({ path: out as any });
  console.log("sheet written:", out);
} finally {
  await browser.close();
  await server.shutdown();
}
Deno.exit(0);
