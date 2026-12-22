/**
 * Picture of the people beside their reference, without the game: close, then at the game's distance by a hut.
 *   deno run -A --no-lock gens.ts <port> <out.png> <reference.png>
 */
import { launch } from "./lib.ts";
import { bundleTs, pathFrom } from "../../../libs/server/webApp.ts";

const [port, out, reference] = Deno.args;
const js = await bundleTs(pathFrom(import.meta.url, "./gensPage.ts"));
const data = pathFrom(import.meta.url, "../../../iso-config/3d-people");
const TYPES: Record<string, string> = { json: "application/json", webp: "image/webp", png: "image/png", bin: "application/octet-stream" };
const server = Deno.serve({ hostname: "127.0.0.1", port: Number(port), onListen: () => {} }, async (req) => {
  const path = new URL(req.url).pathname;
  const file = path === "/reference.png" ? reference : /^\/people\/[\w.]+$/.test(path) ? `${data}/${path.slice(8)}` : "";
  if (file) return new Response(await Deno.readFile(file), { headers: { "content-type": TYPES[file.split(".").pop()!] } });
  return path === "/page.js"
    ? new Response(js, { headers: { "content-type": "application/javascript" } })
    : new Response(`<!doctype html><meta charset="utf-8"><body style="margin:0"><script type="module" src="/page.js"></script>`, { headers: { "content-type": "text/html" } });
});
const browser = await launch();
try {
  const page = await browser.newPage();
  page.on("pageerror", (e: any) => console.log("PAGE ERROR", e.message));
  page.on("console", (m: any) => m.type() === "error" && console.log("CONSOLE", m.text()));
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForFunction(() => (globalThis as any).__done, { timeout: 90000 });
  const canvas = await page.$("canvas:not(#march)");
  await canvas!.screenshot({ path: out as any });
  console.log("picture written:", out);
  const march = await page.$("#march");
  await march!.screenshot({ path: out.replace(".png", "-marche.png") as any });
} finally {
  await browser.close();
  await server.shutdown();
}
