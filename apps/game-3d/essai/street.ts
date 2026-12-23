/**
 * The shops of the paved street and the groups that leave, by real clicks: the game of age 7 kept by the robot.
 * Shortcuts of the trial: the map is all found, three shops and a paved street are set already built, a town is
 * added far away, the viaduct is set with its stages paid.
 *   deno run -A --no-lock street.ts <port> <folder of the pictures>
 */
import { gunzipSync } from "node:zlib";
import { checker, launch, wait } from "./lib.ts";
const [port, out] = Deno.args, t = checker("street"), W = new URL("../../../", import.meta.url).href;
const game = JSON.parse(JSON.parse(new TextDecoder().decode(gunzipSync(Deno.readFileSync(new URL(W + "apps/game-rules/tests/checkpoints/age7.json.gz"))))).save);
game.world.id = "bois-vallee-vallee495";
for (let x = -12; x <= 12; x++) for (let y = -12; y <= 12; y++) (game.seen_areas ??= {})[`${x},${y}`] = true;
const fire = game.placed.find((q: any) => q.build === "campfire" || q.build === "hearth") ?? { x: 0, y: 0 };
game.towns = [{ id: 1, name: "Beauport", biome: "forest", x: fire.x - 90, y: fire.y + 60, level: 1, stock: [], grows: [], acc: 0 }];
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
    await p.waitForFunction((t: string) => [...document.querySelectorAll("button")].some((x) => x.offsetParent && !x.disabled && x.textContent!.includes(t)), { timeout: 120000 }, text);
    const at: any = await p.evaluate((t: string) => {
      const el = [...document.querySelectorAll("button")].find((x) => x.offsetParent && !x.disabled && x.textContent!.includes(t))!;
      el.scrollIntoView({ block: "center" });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, text);
    await p.mouse.click(at.x, at.y);
  };
  await click("Continuer");
  await p.waitForFunction("globalThis.__jeu?.session && globalThis.__w3d.mode === 'player'", { timeout: 150000 });
  await wait(4000);
  const run = <T>(code: string) => p.evaluate(code) as Promise<T>;
  const goto = (x: number, y: number, px = 30) => run(`(__w3d.player.pos.x = ${x}, __w3d.player.pos.z = ${y}, __w3d.player.top.px = ${px})`);
  // a strip of dry free ground near the camp: a paved street and three shops, set already built
  const { spot, id } = await run<{ spot: { x: number; y: number }; id: number }>(`(() => { const j = __jeu, w = __w3d, s = j.session.state;
    const taken = new Set(s.placed.flatMap((q) => q.cells.map((c) => c.x + "," + c.y)));
    for (let d = 3; d < 80; d++) for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
      const x = ${fire.x} + dx, y = ${fire.y} + dy;
      let ok = true;
      for (let i = 0; i < 11 && ok; i++) for (let k = -2; k <= 1 && ok; k++) {
        const g = j.works.groundOf([{ x: x + i, y: y + k }]);
        ok = !!g && g.dry && !taken.has((x + i) + "," + (y + k)) && !w.world.plantAt(x + i, y + k)?.tree;
      }
      if (!ok) continue;
      const paths = { ...s.paths };
      for (let i = 0; i < 11; i++) paths[(x + i) + "," + y] = "stone";
      s.paths = paths;
      const id = s.nextId;
      s.placed = [...s.placed, ...["cafetables", "kiosk", "postercolumn"].map((build, i) => ({ id: id + i, build, x: x + 2 + i * 3, y: y - 1, r: 0, cells: [{ x: x + 2 + i * 3, y: y - 1 }], built: true, progress: 1, store: [], input: [], supply: null, worker: null, why: null }))];
      s.nextId = id + 3;
      return { spot: { x, y }, id: id + 3 };
    }
  })()`);
  await goto(spot.x + 6, spot.y + 2, 44);
  await wait(25000);
  await p.screenshot({ path: `${out}/6-boutiques.png` });
  t.check("jobless people took the shops", await run<number>(`__jeu.session.state.citizens.filter((z) => z.job >= ${id - 3}).length`) >= 3);
  // the shops at the normal zoom of the walk
  await goto(spot.x + 6, spot.y + 2, 30);
  await wait(4000);
  await p.screenshot({ path: `${out}/14-boutiques-pres.png` });
  // the viaduct with every stage paid: the town asks its feast
  await run(`(() => { const s = __jeu.session.state; s.placed.push({ id: s.nextId++, build: "viaduct", x: ${spot.x}, y: ${spot.y + 14}, r: 0, cells: [{ x: ${spot.x}, y: ${spot.y + 14} }], built: false, progress: 0.99, stage: 3, store: [], input: [], supply: null, worker: null, why: null }); })()`);
  await wait(3000);
  await p.screenshot({ path: `${out}/12-fete.png` });
  await click("Ville");
  await wait(1500);
  await p.screenshot({ path: `${out}/13-ville-fete.png` });
} finally {
  await b.close();
  t.finish();
}
