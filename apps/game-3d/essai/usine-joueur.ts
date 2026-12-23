/**
 * Browser trial as a player: mines, foundry, gear works and depot are set down built (with citizens to work them);
 * the arms are placed and the belts drawn with the mouse; then the factory runs one minute alone.
 *   deno run -A --no-lock usine-joueur.ts <port of serveur.ts> <shots folder>
 */

import { checker, launch, wait } from "./lib.ts";

const [port = "8120", out = "."] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const c = checker(), b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (e: any) => (console.log("ERREUR PAGE", e.message), c.fail()));
  p.on("console", (m: any) => m.type() === "error" && console.log("CONSOLE", m.text()));
  await p.evaluateOnNewDocument(() => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1")));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && !(globalThis as any).__w3d.world.progress().busy, { timeout: 90000 });
  await wait(2000);
  const run = <T = any>(code: string) => p.evaluate((code: string) => new Function("w", "j", code)((globalThis as any).__w3d, (globalThis as any).__jeu), code) as Promise<T>;
  await run(`
    const me = w.player.pos, k = w.world.tileShift / 2, s = structuredClone(j.session.state);
    let best = null;
    for (let ox = Math.floor(me.x - k) - 26; ox <= me.x - k + 8; ox += 2) for (let oy = Math.floor(me.z - k) - 16; oy <= me.z - k + 8; oy += 2) {
      let lo = 1e9, hi = -1e9, wet = 0;
      for (let x = ox - 1; x < ox + 22; x++) for (let y = oy - 6; y < oy + 6; y++) {
        const g = w.world.groundAt(x + k + 0.5, y + k + 0.5);
        if (s.placed.some((q) => q.cells.some((e) => e.x === x && e.y === y))) wet += 3;
        if (!g || !g.dry) wet++; else (lo = Math.min(lo, g.y), hi = Math.max(hi, g.y));
      }
      const score = wet * 10 + (hi - lo) + Math.hypot(ox + k + 11 - me.x, oy + k + 2 - me.z) * 0.02;
      if (!best || score < best.score) best = { ox, oy, score };
    }
    const { ox, oy } = best;
    s.age = 7;
    if (!s.unlocks.includes("courroies")) s.unlocks = [...s.unlocks, "courroies"];
    for (let x = ox - 4; x < ox + 27; x++) for (let y = oy - 9; y < oy + 10; y++) s.harvested[x + "," + y] = null;
    s.placed = s.placed.filter((p) => !p.cells.some((c) => c.x >= ox - 3 && c.x < ox + 26 && c.y >= oy - 8 && c.y < oy + 9));
    let id = s.nextId;
    const put = (build, x, y, w, input = []) => {
      const cells = [];
      for (let i = 0; i < w; i++) for (let k = 0; k < w; k++) cells.push({ x: x + i, y: y + k });
      const p = { id: id++, build, x, y, r: 0, built: true, progress: 1, cells, input, store: [], worker: null, supply: 40 };
      s.placed.push(p);
      return p;
    };
    put("ironmine", ox, oy, 3);
    put("coalmine", ox + 9, oy - 7, 3);
    put("steamfoundry", ox + 9, oy, 3);
    put("gearworks", ox + 17, oy, 3);
    put("woodpile", ox + 22, oy, 2);
    put("steamengine", ox + 13, oy + 3, 3, [{ id: "coal", n: 20 }]);
    const homes = [put("cabane_b", ox + 3, oy + 4, 3), put("cabane_b", ox + 7, oy + 4, 3)];
    for (let x = ox + 6; x <= ox + 22; x++) if (x < ox + 13 || x > ox + 15) s.paths[x + "," + (oy + 3)] = "earth";
    s.citizens = Array.from({ length: 8 }, (_, i) => ({ id: id++, name: "Ami " + i, home: homes[i % 2].id, job: null, depot: null, phase: "idle", x: ox + 4 + i, y: oy + 3.5, carry: null, route: [], leg: 0, timer: 0, why: null }));
    s.inventory = { ...s.inventory, slots: [{ id: "iron_ingot", n: 20 }, { id: "brick", n: 20 }, { id: "iron_ingot", n: 20 }, { id: "brick", n: 20 }] };
    s.nextId = id;
    j.session.state = s;
    w.player.spawn(ox + k + 11.5, oy + k + 2.5);
    window.__o = { ox, oy };`);
  await wait(4000);
  /** Moves the mouse on the tile (dx, dy) of the scene, corrected until the game aims at it. */
  const over = async (dx: number, dy: number) => {
    const at = await run(`const k = w.world.tileShift / 2, x = window.__o.ox + ${dx}, y = window.__o.oy + ${dy};
      const v = w.camera.position.clone().set(x + k + 0.5, w.world.groundAt(x + k + 0.5, y + k + 0.5)?.y ?? 0, y + k + 0.5).project(w.camera);
      return { x: (v.x + 1) * 800, y: (1 - v.y) * 450, tx: x, ty: y };`);
    let { x, y } = at;
    for (let i = 0; i < 8; i++) {
      await p.mouse.move(x, y);
      await wait(150);
      const aim = await run(`return j.aim.tile;`);
      if (aim && aim.x === at.tx && aim.y === at.ty) return;
      if (aim) (x += (at.tx - aim.x) * 18, y += (at.ty - aim.y) * 14);
    }
    console.log("vise manquée", dx, dy);
  };
  const drag = async (a: [number, number], to: [number, number]) => {
    await over(...a);
    await p.mouse.down();
    await over(...to);
    await p.mouse.up();
    await wait(600);
  };
  const state = () => run(`const s = j.session.state, of = (b) => s.placed.find((p) => p.build === b && p.x >= window.__o.ox);
    const q = (p) => p && { in: p.input, out: p.store };
    return { mine: q(of("ironmine")), coal: q(of("coalmine")), foundry: q(of("steamfoundry")), gear: q(of("gearworks")), depot: of("woodpile")?.store,
      belts: (s.belts ?? []).map((b) => (b.line ?? []).length), arms: s.placed.filter((p) => p.build === "beltarm").map((p) => [p.built, p.arm?.item ?? "-"]),
      jobs: s.citizens.map((z) => z.job + ":" + z.phase).join(" ") };`);
  await p.keyboard.press("KeyC");
  await wait(300);
  await run(`j.route.kind = "strap";`);
  await drag([4, 1], [7, 1]);
  await drag([13, 1], [15, 1]);
  await drag([10, -3], [10, -2]);
  await p.keyboard.press("Escape");
  // the arms: chosen in the catalogue (by the script), turned east or south, put down with a click
  for (const [x, y, r] of [[3, 1, 3], [8, 1, 3], [10, -4, 0], [12, 1, 3], [16, 1, 3], [20, 1, 3]]) {
    await run(`j.pickBuild("beltarm"); j.turn = ${r};`);
    await over(x, y);
    await p.mouse.down();
    await p.mouse.up();
    await wait(500);
  }
  await run(`j.setTool(null);`); // not Escape: with nothing in hand it would pause the game
  let got = await state();
  c.check("six arms placed and three belts drawn with the mouse", got.arms.length === 6 && got.belts.length === 3, got);
  // the building work of the sites is not tried here
  await run(`const s = structuredClone(j.session.state); for (const a of s.placed) if (a.build === "beltarm") (a.built = true, a.progress = 1); j.session.state = s;`);
  await wait(30000);
  for (let i = 0; i < 4; i++) (await p.mouse.wheel({ deltaY: -300 }), await wait(150));
  await wait(2000);
  const t0 = await state();
  console.log("t0", JSON.stringify(t0));
  await p.screenshot({ path: `${out}/usine-2.png` as any });
  await wait(60000);
  const t1 = await state();
  console.log("t60", JSON.stringify(t1));
  const drawn = await run(`const g = w.scene.getObjectByName("belts"); return Object.fromEntries(g.children.map((m) => [m.name, m.count]));`);
  console.log("drawn", JSON.stringify(drawn));
  await p.setViewport({ width: 1600, height: 900, deviceScaleFactor: 2 });
  await wait(2500);
  await p.screenshot({ path: `${out}/bras-2.png` as any, clip: { x: 500, y: 250, width: 600, height: 300 } });
  c.finish();
} finally {
  await b.close();
}
