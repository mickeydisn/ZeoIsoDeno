/**
 * "Envoyer du monde" on screen: the game of age 5 kept by the robot (shortcuts of the trial: the map is all
 * found and the camera is moved), the window "Ville", the button, the group on the road, the village that rose.
 *   deno run -A --no-lock villages.ts <port> <folder of the pictures>
 */
import { gunzipSync } from "node:zlib";
import { checker, launch, wait } from "./lib.ts";
const [port, out] = Deno.args, t = checker("villages"), W = new URL("../../../", import.meta.url).href;
const game = JSON.parse(JSON.parse(new TextDecoder().decode(gunzipSync(Deno.readFileSync(new URL(W + "apps/game-rules/tests/checkpoints/age5.json.gz"))))).save);
game.world.id = "bois-vallee-vallee495";
for (let x = -12; x <= 12; x++) for (let y = -12; y <= 12; y++) (game.seen_areas ??= {})[`${x},${y}`] = true;
const key = "zeoiso-partie-bois-vallee-vallee495-1";
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (x: any) => (t.fail(), console.log("RATE page", x.message)));
  await p.goto(`http://127.0.0.1:${port}/game-3d/`, { waitUntil: "load" });
  await p.evaluate((k: string, v: string) => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1"), localStorage.setItem(k, v)), key, JSON.stringify(game));
  await p.reload({ waitUntil: "load" });
  const click = async (text: string) => {
    await p.waitForFunction((t: string) => [...document.querySelectorAll("button")].some((x) => x.offsetParent && x.textContent!.includes(t)), { timeout: 120000 }, text);
    await p.evaluate((t: string) => [...document.querySelectorAll("button")].find((x) => x.offsetParent && x.textContent!.includes(t))!.click(), text);
  };
  await click("Continuer");
  await p.waitForFunction("globalThis.__jeu?.session && globalThis.__w3d.mode === 'player'", { timeout: 150000 });
  await wait(5000);
  const run = <T>(code: string) => p.evaluate(code) as Promise<T>;
  const idle = () => run<number>("__jeu.session.state.citizens.filter((z) => z.job === null).length");
  const goto = (x: number, y: number, px = 30) => run(`(__w3d.player.pos.x = ${x}, __w3d.player.pos.z = ${y}, __w3d.player.top.px = ${px})`);
  await click("Ville");
  await wait(1000);
  await run(`[...document.querySelectorAll(".dk-row")].find((r) => r.textContent.includes("Envoyer du monde"))?.scrollIntoView()`);
  await wait(500);
  await p.screenshot({ path: `${out}/1-fenetre.png` });
  const before = await idle();
  await click("Envoyer 5");
  await wait(700);
  const after = await idle();
  t.check("five jobless left with the button", before - after >= 4, { before, after });
  await p.screenshot({ path: `${out}/2-envoyes.png` });
  await p.keyboard.press("Escape");
  const camp = await run<{ x: number; y: number }>("__jeu.session.state.home ?? { x: 0, y: 0 }");
  await goto(camp.x, camp.y, 36);
  await wait(9000);
  await p.screenshot({ path: `${out}/3-depart.png` });
  // the village as a full town, its cart to the camp on the way
  const at = await run<{ x: number; y: number }>(`(() => { const s = __jeu.session.state, id = Object.keys(s.neighbours).find((k) => s.neighbours[k].people);
    s.neighbours = { ...s.neighbours, [id]: { ...s.neighbours[id], people: 20, sentAt: s.time, gift: s.time + 24 } };
    const v = s.spots?.[id]; return v ?? null; })()`);
  const spot = at;
  console.log("village", JSON.stringify(spot), "camp", JSON.stringify(camp));
  await wait(3000);
  await p.screenshot({ path: `${out}/4-charrette.png` });
  if (spot) {
    await goto(spot.x, spot.y, 30);
    await wait(14000);
    await p.screenshot({ path: `${out}/5-village.png` });
  }
} finally {
  await b.close();
  t.finish();
}
