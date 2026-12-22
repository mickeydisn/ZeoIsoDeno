/**
 * Browser trial of the player build (`deno task build:player` first): served as plain files under a sub folder, the
 * title screen opens, a new game starts, the world is drawn, and the game is found again after a reload. Times them.
 * deno run -A --config <worktree>/deno.json joueur.ts <port> <shots folder>
 */
import { checker, launch, wait } from "./lib.ts";

const [port, out] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const DIST = new URL("../../../dist-player/", import.meta.url);
const TYPES: Record<string, string> = { html: "text/html; charset=utf-8", js: "text/javascript", css: "text/css", json: "application/json" };

// a plain static host, the game in a sub folder
const server = Deno.serve({ hostname: "127.0.0.1", port: Number(port), onListen: () => {} }, async (req) => {
  const path = new URL(req.url).pathname;
  if (!path.startsWith("/un/dossier/")) return new Response("", { status: 404 });
  const file = path.slice("/un/dossier/".length) || "index.html";
  try {
    return new Response(await Deno.readFile(new URL(file, DIST)), { headers: { "content-type": TYPES[file.split(".").pop()!] ?? "application/octet-stream" } });
  } catch {
    return new Response("", { status: 404 });
  }
});

const c = checker();
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  const errors: string[] = [], missing: string[] = [];
  p.on("pageerror", (e: any) => errors.push(e.message));
  p.on("console", (m: any) => m.type() === "error" && errors.push(m.text().slice(0, 300)));
  p.on("response", (r: any) => r.status() >= 400 && !r.url().endsWith("favicon.ico") && missing.push(r.url()));
  const click = (label: string) => p.evaluate((label: string) => {
    const el = [...document.querySelectorAll("button")].find((x) => x.textContent?.trim().startsWith(label) && !x.disabled);
    el?.click();
    return !!el;
  }, label);
  const has = (label: string) => p.waitForFunction((l: string) => [...document.querySelectorAll("button")].some((x) => x.textContent?.trim().startsWith(l)), { timeout: 60000 }, label);
  // in the game: every menu is put away and the screen of the game is there (the build shows no inner object)
  const inGame = () => document.documentElement.classList.contains("jeu-pret") && !([...document.querySelectorAll(".zm-layer")] as HTMLElement[]).some((x) => x.offsetParent || x.getClientRects().length) && !!document.querySelector("[class^=jeu-]");
  const playing = () => p.waitForFunction(inGame, { timeout: 90000, polling: 500 });
  const url = `http://127.0.0.1:${port}/un/dossier/`;

  let t = performance.now();
  await p.goto(url, { waitUntil: "domcontentloaded" });
  await has("Nouvelle partie");
  const title = (performance.now() - t) / 1000;
  await p.screenshot({ path: `${out}/1-titre.png` as any });
  c.check("title screen", title < 5, `${title.toFixed(1)} s`);
  // where the start goes: the script, then the world behind the title
  const marks = await p.evaluate(() => Object.fromEntries(performance.getEntriesByType("resource").map((e: any) => [e.name.split("/").pop(), Math.round(e.responseEnd)])));
  await p.waitForFunction(() => document.documentElement.classList.contains("jeu-pret"), { timeout: 90000, polling: 200 });
  console.log("loaded (ms after the page asked):", JSON.stringify(marks), "world drawn at", ((performance.now() - t) / 1000).toFixed(1), "s");
  t = performance.now();
  await click("Nouvelle partie");
  await has("Partie normale");
  await click("Partie normale");
  await has("Commencer");
  await click("Commencer");
  // the story of a first game, when it shows, is skipped
  await p.waitForFunction(() => {
    const skip = ([...document.querySelectorAll(".zm-skip")] as HTMLElement[]).find((x) => x.getClientRects().length);
    skip?.click();
    return !skip;
  }, { timeout: 90000, polling: 200 });
  await playing();
  const start = (performance.now() - t) / 1000;
  c.check("new game drawn", start < 8, `${start.toFixed(1)} s`);
  await wait(4000);
  await p.screenshot({ path: `${out}/2-jeu.png` as any });
  // the game saves by itself when the page closes: reload and find it
  await p.reload({ waitUntil: "domcontentloaded" });
  await has("Continuer");
  t = performance.now();
  await click("Continuer");
  await playing();
  c.check("saved game found again", true, `${((performance.now() - t) / 1000).toFixed(1)} s`);
  c.check("no missing file", !missing.length, missing.slice(0, 5));
  c.check("no page error", !errors.length, errors.slice(0, 5));
} finally {
  await b.close();
  await server.shutdown();
}
c.finish();
