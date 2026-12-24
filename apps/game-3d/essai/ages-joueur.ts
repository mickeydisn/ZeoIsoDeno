/**
 * The audit of the ages as a player sees them: each game kept by the robot is opened with "Continuer", then the
 * build list (B) and the research (T) are opened with their keys; their squares are read and shot.
 *   deno run -A --no-lock ages-joueur.ts <port> <folder of the pictures> <ages, e.g. 2,3,4>
 */
import puppeteer from "npm:puppeteer-core@23";
import { gunzipSync } from "node:zlib";
import { wait } from "./lib.ts";

const [port, out, list] = Deno.args;
const born = Date.now();
const b = await puppeteer.launch({ executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true, timeout: 120000, protocolTimeout: 240000, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const p: any = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (e: any) => console.log("PAGE ERROR", e.message));
  await p.goto(`http://127.0.0.1:${port}/game-3d/`, { waitUntil: "domcontentloaded", timeout: 150000 });
  for (const age of list.split(",")) {
    const file = new URL(`../../game-rules/tests/checkpoints/age${age}.json.gz`, import.meta.url);
    const game = JSON.parse(JSON.parse(new TextDecoder().decode(gunzipSync(Deno.readFileSync(file)))).save);
    game.world.id = "bois-vallee-vallee495";
    await p.evaluate((v: string) => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1"), localStorage.setItem("zeoiso-partie-bois-vallee-vallee495-1", v)), JSON.stringify(game));
    await p.reload({ waitUntil: "domcontentloaded", timeout: 150000 });
    await p.waitForFunction(() => [...document.querySelectorAll("button")].some((x: any) => x.textContent.includes("Continuer") && !x.disabled), { timeout: 100000 });
    await p.evaluate(() => ([...document.querySelectorAll("button")].find((x: any) => x.textContent.includes("Continuer")) as any).click());
    await p.waitForFunction("globalThis.__jeu?.session && globalThis.__w3d.mode === 'player'", { timeout: 150000 });
    await wait(6000);
    console.log("AGE", age, "in game at", Math.round((Date.now() - born) / 1000), "s");
    await p.screenshot({ path: `${out}/age${age}-monde.png` });
    const card = await p.evaluate(() => (document.querySelector(".jeu-tuto") as any)?.innerText.replace(/\s*\n+\s*/g, " | "));
    console.log("LINE", card);
    for (const [code, name] of [["KeyB", "batir"], ["KeyT", "recherche"]]) {
      await p.keyboard.press(code);
      await wait(1500);
      await p.screenshot({ path: `${out}/age${age}-${name}.png` });
      const cells = await p.evaluate(() => {
        const open = [...document.querySelectorAll("[data-build],[data-closed],[data-start],[data-id]")].filter((e: any) => e.getClientRects().length);
        return open.map((e: any) => `${e.dataset.build ? "open:" + e.dataset.build : e.dataset.closed ? "closed:" + e.dataset.closed : "research:" + (e.dataset.start ?? e.dataset.id)}`);
      });
      console.log("CELLS", age, name, JSON.stringify(cells));
      await p.keyboard.press("Escape");
      await wait(600);
    }
  }
} finally {
  await b.close();
}
