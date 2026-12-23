/**
 * Browser trial as a player: quarry -> strap -> arm -> stone cutter -> arm -> strap -> store. Paths, straps
 * and arms are put down with the mouse; two citizens work the two buildings; the factory then runs alone.
 * Everything the script GIVES is printed ("DONNÉ: ..."); the rest is the game.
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
    s.age = 6;
    if (!s.unlocks.includes("courroies")) s.unlocks = [...s.unlocks, "courroies"];
    for (let x = ox - 4; x < ox + 24; x++) for (let y = oy - 6; y < oy + 12; y++) s.harvested[x + "," + y] = null;
    s.placed = s.placed.filter((p) => !p.cells.some((c) => c.x >= ox - 3 && c.x < ox + 22 && c.y >= oy - 5 && c.y < oy + 11));
    let id = s.nextId;
    const put = (build, x, y, w) => {
      const cells = [];
      for (let i = 0; i < w; i++) for (let k = 0; k < w; k++) cells.push({ x: x + i, y: y + k });
      const p = { id: id++, build, x, y, r: 0, built: true, progress: 1, cells, input: [], store: [], worker: null, supply: 40 };
      s.placed.push(p);
      return p;
    };
    put("quarry", ox, oy, 3);
    put("stonecutter", ox + 8, oy, 3);
    put("woodpile", ox + 16, oy, 2);
    const hut = put("cabane_b", ox + 4, oy + 5, 3);
    s.citizens = Array.from({ length: 2 }, (_, i) => ({ id: id++, name: "Ami " + i, home: hut.id, job: null, depot: null, phase: "idle", x: ox + 4 + i, y: oy + 4.5, carry: null, route: [], leg: 0, timer: 0, why: null }));
    // exactly what the eight tiles of strap and the two arms cost
    s.inventory = { ...s.inventory, slots: [{ id: "iron_ingot", n: 16 }, { id: "brick", n: 8 }] };
    s.nextId = id;
    j.session.state = s;
    console.log("DONNÉ: âge 6, recherche Les courroies, sol dégagé, carrière + tailleur de pierre + réserve + 1 cabane déjà bâties, 2 habitants sans travail, 16 lingots de fer, 8 briques");
    w.player.spawn(ox + k + 9.5, oy + k + 3.5);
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
  const state = () => run(`const s = j.session.state, of = (b) => s.placed.find((p) => p.build === b && p.x >= window.__o.ox);
    const q = (p) => p && { in: p.input, out: p.store };
    return { quarry: q(of("quarry")), cutter: q(of("stonecutter")), store: of("woodpile")?.store, belts: (s.belts ?? []).map((b) => (b.line ?? []).length),
      arms: s.placed.filter((p) => p.build === "beltarm").map((p) => [p.built, p.arm?.item ?? "-", p.arm?.k ?? 0]),
      jobs: s.citizens.map((z) => z.job + ":" + z.phase + ":" + (z.why?.code ?? "")).join(" "), paths: Object.keys(s.paths).length, paused: !!j.session.paused };`);
  await p.keyboard.press("KeyC");
  await wait(300);
  await run(`j.route.kind = "earth";`);
  await drag([1, 3], [9, 3]);
  await drag([5, 3], [5, 4]);
  await run(`j.route.kind = "strap";`);
  await drag([3, 1], [6, 1]);
  await drag([12, 1], [15, 1]);
  await p.keyboard.press("Escape");
  // the arms: chosen in the catalogue (by the script), turned east, put down with a click
  for (const [x, y] of [[7, 1], [11, 1]]) {
    await run(`j.pickBuild("beltarm"); j.turn = 3;`);
    await over(x, y);
    await p.mouse.down();
    await p.mouse.up();
    await wait(500);
  }
  await run(`j.setTool(null);`); // not Escape: with nothing in hand it would pause the game
  let got = await state();
  c.check("two arms placed and two straps drawn with the mouse", got.arms.length === 2 && got.belts.length === 2, got);
  // the building work of the two arms: the action that holding E sends
  await run(`for (const a of j.session.state.placed.filter((p) => p.build === "beltarm")) for (let i = 0; i < 6; i++) j.session.dispatch({ type: "work", id: a.id, dt: 1 });`);
  await wait(30000);
  await p.mouse.move(800, 150);
  for (let i = 0; i < 4; i++) (await p.mouse.wheel({ deltaY: -300 }), await wait(150));
  await wait(2000);
  const t0 = await state();
  console.log("t0", JSON.stringify(t0));
  await p.screenshot({ path: `${out}/usine-3a.png` as any });
  await wait(2700);
  await p.screenshot({ path: `${out}/usine-3b.png` as any });
  await wait(30000);
  const t1 = await state();
  console.log("t30", JSON.stringify(t1));
  const n = (l: any[], id: string) => l?.find((x) => x.id === id)?.n ?? 0;
  c.check("the store goes up with cut stone made by the chain", n(t1.store, "cutstone") > n(t0.store, "cutstone") && n(t1.store, "cutstone") > 0, [t0.store, t1.store]);
  c.finish();
} finally {
  await b.close();
}
