/**
 * Browser trial: a colour set in Voxel Building is seen in the game.
 *   deno run -A couleur.ts <port> <shots folder>          (serveur.ts already running, from this worktree)
 * Given by the trial: a new game, a granary put at once beside the player; the edit is written as Voxel Building saves it, then removed.
 */
import { encodeBase64 } from "jsr:@std/encoding@1/base64";
import { checker, launch, wait } from "./lib.ts";

const [port = "8110", out = "."] = Deno.args;
const { check, finish, fail } = checker("couleur");
const config = new URL(`../../../${"iso-config"}/`, import.meta.url);
const dir = new URL("asset-voxel-building/", config), file = new URL("grenier.json", dir);
if (await Deno.stat(file).then(() => true, () => false)) throw new Error("grenier.json exists: a real edit, not touched");
const browser = await launch();
/** Share of blue pixels around the granary, in a new game. */
async function blue(name: string): Promise<number> {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720 });
  page.on("pageerror", (e: any) => (console.log("PAGE ERROR", e.message), fail()));
  const js = (code: string) => page.evaluate(code) as Promise<any>;
  const clickText = (text: string) =>
    page.evaluate((t: string) => ([...document.querySelectorAll("button")].find((x) => x.textContent?.trim() === t && (x as HTMLElement).offsetParent) as HTMLElement | undefined)?.click(), text);
  await page.goto(`http://localhost:${port}/game-3d/`, { waitUntil: "load" });
  await page.waitForSelector(".zm-title:not([hidden])", { timeout: 120000 });
  await js("localStorage.clear()");
  await clickText("Nouvelle partie");
  await clickText("Partie normale");
  await page.waitForSelector(".ng-go:not([disabled])", { timeout: 60000 });
  await page.$eval(".ng-code", (e: any) => (e.value = "V-7K4M2P", e.dispatchEvent(new Event("change"))));
  await page.waitForSelector(".ng-go:not([disabled])", { timeout: 60000 });
  await page.$eval(".ng-go", (e: any) => e.click());
  await page.$eval(".zm-skip", (e: any) => e.click());
  await page.waitForFunction("globalThis.__jeu?.session && globalThis.__w3d.mode === 'player' && !globalThis.__w3d.busy", { timeout: 90000 });
  await wait(1500);
  await clickText("Passer le tuto");
  await js(`(() => { const S = globalThis.__jeu.session, s = S.state, x = Math.floor(s.player.x) + 1, y = Math.floor(s.player.y) - 1;
    s.nextId = 500; s.age = 2;
    s.placed.push({ id: 100, build: "granary", x, y, r: 0, cells: [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => ({ x: x + a, y: y + b })), progress: 1, built: true, store: [], input: [], paid: [] });
    S.dispatch({ type: "tick", dt: 0.1 }); })()`);
  await wait(3500);
  await page.screenshot({ path: `${out}/${name}.png` as any });
  const shot = encodeBase64(await Deno.readFile(`${out}/${name}.png`));
  console.log(name, await js(`(async () => [JSON.stringify(await (await fetch("./api/building-edits")).json()), globalThis.__jeu.session.state.placed.map((p) => p.build), globalThis.__jeu.session.state.player])()`));
  const share = await page.evaluate(async (b64: string) => {
    const i = new Image();
    i.src = "data:image/png;base64," + b64;
    await i.decode();
    const c = document.createElement("canvas"), g = c.getContext("2d")!;
    c.width = 400, c.height = 300, g.drawImage(i, 440, 180, 400, 300, 0, 0, 400, 300);
    const d = g.getImageData(0, 0, 400, 300).data;
    let n = 0;
    for (let k = 0; k < d.length; k += 4) if (d[k + 2] > 60 && d[k + 2] > d[k] * 1.6 && d[k + 2] > d[k + 1] * 1.4) n++;
    return n / 120000;
  }, shot);
  await page.close();
  return share;
}
try {
  const before = await blue("1-sans");
  await Deno.mkdir(dir, { recursive: true });
  await Deno.writeTextFile(file, JSON.stringify({ colors: { thatch: "#2255ff", thatchB: "#2255ff" } }, null, 2) + "\n");
  const after = await blue("2-avec");
  check("the colour of Voxel Building is on the granary of the game", after > before + 0.01, { before, after });
} catch (e) {
  console.log("STOPPED", (e as Error).message);
  fail();
} finally {
  await Deno.remove(file).catch(() => {});
  await Deno.remove(dir).catch(() => {}); // only when empty
  await browser.close();
}
finish();
