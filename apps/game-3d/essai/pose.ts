/**
 * Browser trial of the placing help and of the looks of the ages: the "no path near" warning, key N (the same one
 * next to it, linked by a path), a wall that keeps the age it was built in.
 * deno run -A --no-lock pose.ts <port> <shots folder>     (server of serveur.ts)
 */
import { checker, launch, wait } from "./lib.ts";

const [port, out] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const c = checker();
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  p.on("pageerror", (e: any) => console.log("PAGE ERROR", e.message));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && (globalThis as any).__w3d.player.view === "top", { timeout: 120000, polling: 500 });
  await wait(2500);
  // a rich player, and a way to place a build on the first free spot around it
  await p.evaluate(() => {
    const g = globalThis as any, jeu = g.__jeu, s = jeu.session.state;
    for (const id of ["wood", "stone", "fiber", "rope"]) s.inventory.slots.push({ id, n: 90 });
    g.put = (build: string, from = 2) => {
      const at = jeu.session.state.player;
      for (let r = from; r < from + 6; r++) {
        for (let dx = -r; dx <= r; dx++) {
          for (const dy of [-r, r]) {
            const x = Math.round(at.x) + dx, y = Math.round(at.y) + dy;
            const piece = jeu.place({ type: "place", build, x, y, r: 0, cells: [{ x, y }] });
            if (piece) return piece.id;
          }
        }
      }
      return null;
    };
  });
  const said = () => p.evaluate(() => document.querySelector(".jeu-msg")?.textContent ?? "");
  const state = () => p.evaluate(() => JSON.parse(JSON.stringify((globalThis as any).__jeu.session.state)));

  const builds: string[] = await p.evaluate(() => (globalThis as any).__jeu.rules.builds.filter((x: any) => x.age === 1 && x.role !== "decor" && !x.extractor && !x.near && !x.needWater && !x.stages && !x.salvage).map((x: any) => x.id));
  let first: number | null = null, build = "";
  for (const id of builds) {
    first = await p.evaluate((id: string) => (globalThis as any).put(id), id);
    if (first !== null) {
      build = id;
      break;
    }
  }
  await wait(600);
  c.check("placed with no path near: a warning, not a refusal", first !== null && /chemin/.test(await said()), `${build}: ${await said()}`);
  await p.screenshot({ path: `${out}/1-no-path.png` as any });

  await p.evaluate((id: number) => {
    const jeu = (globalThis as any).__jeu;
    jeu.hovered = () => jeu.session.state.placed.find((x: any) => x.id === id);
  }, first!);
  await p.keyboard.press("KeyN");
  await wait(400);
  c.check("key N takes the same one in hand", await p.evaluate((b: string) => (globalThis as any).__jeu.tool?.id === b, build), await said());
  const second = await p.evaluate((b: string) => (globalThis as any).put(b, 4), build);
  await wait(800);
  const linked = Object.keys((await state()).paths).length;
  c.check("the one placed next is linked by a path", second !== null && linked > 0, `${linked} path tiles, ${await said()}`);
  await p.screenshot({ path: `${out}/2-key-n.png` as any });

  const old = await p.evaluate(() => (globalThis as any).put("mur", 3));
  await p.evaluate(() => void ((globalThis as any).__jeu.session.state.age = 4));
  const young = await p.evaluate(() => (globalThis as any).put("mur", 3));
  await wait(2000);
  const walls = (await state()).placed.filter((x: any) => x.build === "mur").map((x: any) => x.age);
  c.check("each wall keeps the age it was built in", old !== null && young !== null && walls.join() === "1,4", walls);
  await p.screenshot({ path: `${out}/3-walls.png` as any });
} finally {
  await b.close();
}
c.finish();
