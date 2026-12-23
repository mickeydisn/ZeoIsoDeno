/**
 * Browser trial: straps drawn with the mouse that split, join and jam, and an electric belt beside them to
 * tell the two apart. The reserves are set down by the script (printed), the lines are the player's.
 *   deno run -A --no-lock partage.ts <port of serveur.ts> <shots folder>
 */

import { checker, launch, wait } from "./lib.ts";

const [port = "8120", out = "."] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const c = checker(), b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (e: any) => (console.log("ERREUR PAGE", e.message), c.fail()));
  p.on("console", (m: any) => (m.type() === "error" || m.text().startsWith("DONNÉ")) && console.log(m.text()));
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
    s.age = 8;
    if (!s.unlocks.includes("courroies")) s.unlocks = [...s.unlocks, "courroies"];
    for (let x = ox - 4; x < ox + 24; x++) for (let y = oy - 6; y < oy + 14; y++) s.harvested[x + "," + y] = null;
    s.placed = s.placed.filter((p) => !p.cells.some((c) => c.x >= ox - 3 && c.x < ox + 22 && c.y >= oy - 5 && c.y < oy + 13));
    let id = s.nextId;
    const put = (x, y, store = []) => {
      const cells = [];
      for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) cells.push({ x: x + i, y: y + k });
      s.placed.push({ id: id++, build: "woodpile", x, y, r: 0, built: true, progress: 1, cells, input: [], store, worker: null, supply: 0 });
    };
    put(0, 0); put(12, 0); put(12, 4); put(0, 7); put(0, 9); put(9, 7);
    const at = s.placed.slice(-6);
    for (const p of at) (p.x += ox, p.y += oy, p.cells.forEach((c) => (c.x += ox, c.y += oy)));
    at[0].store = [{ id: "wood", n: 60 }];
    at[3].store = [{ id: "stone", n: 60 }];
    at[4].store = [{ id: "plank", n: 30 }];
    at[5].store = [{ id: "wood", n: 100000 }]; // a full reserve: the strap to it jams
    s.citizens = [];
    s.inventory = { ...s.inventory, slots: [{ id: "iron_ingot", n: 40 }, { id: "iron_ingot", n: 20 }] };
    s.nextId = id;
    j.session.state = s;
    console.log("DONNÉ: âge 8, Les courroies, sol dégagé, 6 réserves (60 bois, 60 pierres, 30 planches, une pleine), 60 lingots de fer, aucun habitant");
    w.player.spawn(ox + k + 7.5, oy + k + 4.5);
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
    console.log("vise manquée", dx, dy, JSON.stringify(await run(`return j.aim.tile;`)));
  };
  const drag = async (a: [number, number], to: [number, number]) => {
    await over(...a);
    await over(...a); // the camera may still have been gliding the first time
    await p.mouse.down();
    await over(...to);
    await p.mouse.up();
    await wait(600);
  };
  await p.keyboard.press("KeyC");
  await wait(300);
  await run(`j.route.kind = "strap";`);
  await drag([2, 0], [11, 0]); // the main line
  await drag([5, 1], [5, 4]); // starts beside it: takes one piece in two
  await drag([6, 4], [11, 4]);
  await drag([2, 7], [8, 7]); // ends on a full reserve: it fills up and stops
  await run(`j.route.kind = "belt";`);
  await drag([2, 9], [8, 9]); // the electric one, with no current
  await p.keyboard.press("Escape");
  await run(`j.setTool(null);`);
  await p.mouse.move(800, 150);
  for (let i = 0; i < 3; i++) (await p.mouse.wheel({ deltaY: -300 }), await wait(150));
  const look = () => run(`const s = j.session.state; return { t: Math.round(s.time), lines: (s.belts ?? []).map((b) => [s.paths[b.tiles[0]], b.tiles.length, (b.line ?? []).length, (b.line ?? [])[0]?.[1] ?? "-"]),
    stores: s.placed.filter((p) => p.build === "woodpile" && p.x >= window.__o.ox).map((p) => p.store.map((x) => x.n + " " + x.id).join("+")) };`);
  await wait(30000);
  console.log("après 30 s", JSON.stringify(await look()));
  const clip = { x: 100, y: 60, width: 1400, height: 660 };
  await p.screenshot({ path: `${out}/partage.png` as any, clip });
  await wait(1500);
  const got = await look();
  console.log("après 31 s", JSON.stringify(got));
  await p.screenshot({ path: `${out}/partage-2.png` as any, clip });
  c.check("the strap to the full reserve is jammed, the electric belt is empty", got.lines[3]?.[2] >= 10 && got.lines[4]?.[2] === 0, got.lines);
  c.check("the branch and the main line both deliver", /wood/.test(got.stores[1]) && /wood/.test(got.stores[2]), got.stores);
  c.finish();
} finally {
  await b.close();
}
