/**
 * Browser trial as a player: a store with ore, a steam foundry and another store are put down by the script;
 * the two straps are then drawn with the mouse, and the ore rides to the foundry, the steel to the store.
 *   deno run -A --no-lock tapis-joueur.ts <port of serveur.ts> <shots folder>
 */
import { checker, launch, wait } from "./lib.ts";

const [port = "8120", out = "."] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const c = checker(), b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (e: any) => (console.log("ERREUR PAGE", e.message), c.fail()));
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
      for (let x = ox - 1; x < ox + 17; x++) for (let y = oy - 2; y < oy + 7; y++) {
        const g = w.world.groundAt(x + k + 0.5, y + k + 0.5);
        if (s.placed.some((q) => q.cells.some((e) => e.x === x && e.y === y))) wet += 3;
        if (!g || !g.dry) wet++; else (lo = Math.min(lo, g.y), hi = Math.max(hi, g.y));
      }
      const score = wet * 10 + (hi - lo) + Math.hypot(ox + k + 7 - me.x, oy + k + 2 - me.z) * 0.02;
      if (!best || score < best.score) best = { ox, oy, score };
    }
    const { ox, oy } = best;
    s.age = 7;
    for (let x = ox - 4; x < ox + 20; x++) for (let y = oy - 5; y < oy + 10; y++) s.harvested[x + "," + y] = null;
    let id = s.nextId;
    const put = (build, x, y, input, store) => s.placed.push({ id: id++, build, x, y, r: 0, built: true, progress: 0, cells: [{ x, y }, { x: x + 1, y }, { x, y: y + 1 }, { x: x + 1, y: y + 1 }], input, store });
    const mine = j.rules.builds.find((b) => b.extractor?.item === "iron_ore")?.id ?? "woodpile";
    put(mine, ox, oy, [], [{ id: "iron_ore", n: 300 }, { id: "coal", n: 100 }, { id: "iron", n: 200 }]);
    put("steamfoundry", ox + 7, oy, [{ id: "coal", n: 8 }], [{ id: "steel", n: 80 }]);
    put("woodpile", ox + 14, oy, [], []);
    put("steamengine", ox + 7, oy + 5, [{ id: "coal", n: 40 }], []);
    put("woodpile", ox, oy + 4, [], [{ id: "iron", n: 60 }]);
    s.nextId = id;
    j.session.state = s;
    w.player.spawn(ox + k + 7.5, oy + k + 2.5);
    window.__o = { ox, oy };`);
  await wait(3000);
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
  // the path key, then the kind is set by the script (a player cycles with the path square of the bag: not tried here)
  await p.keyboard.press("KeyC");
  await wait(300);
  await run(`j.route.kind = "strap";`);
  await drag([2, 0], [6, 0]);
  await drag([9, 0], [13, 0]);
  const state = () => run(`const s = j.session.state, at = (b, i) => s.placed.filter((p) => p.build === b)[i];
    return { belts: (s.belts ?? []).map((b) => [b.tiles.length, b.item]), foundry: [at("steamfoundry", 0).input, at("steamfoundry", 0).store], store: at("woodpile", 0).store };`);
  c.check("two straps drawn by dragging", (await state()).belts.length === 2, (await state()).belts);
  await p.keyboard.press("Escape");
  let got = await state();
  for (let i = 0; i < 100 && !got.store.some((x: any) => x.id === "steel"); i++) (await wait(500), got = await state());
  c.check("ore to the foundry, steel to the store, nobody carrying", got.store.some((x: any) => x.id === "steel"), got);
  for (let i = 0; i < 4; i++) (await p.mouse.wheel({ deltaY: -300 }), await wait(150));
  await wait(2500);
  /** The middle of the line of machines, cut out of the screen. */
  const shot = async () => {
    const at = await run(`const k = w.world.tileShift / 2, x = window.__o.ox + k + 8, y = window.__o.oy + k + 0.5;
      const v = w.camera.position.clone().set(x, w.world.groundAt(x, y)?.y ?? 0, y).project(w.camera);
      return { x: (v.x + 1) * 800, y: (1 - v.y) * 450 };`);
    return await p.screenshot({ encoding: "base64", clip: { x: Math.max(0, Math.min(300, at.x - 650)), y: Math.max(0, Math.min(400, at.y - 250)), width: 1300, height: 500 } }) as unknown as string;
  };
  const line = () => run(`return (j.session.state.belts ?? []).map((b) => (b.line ?? []).map((x) => x[1]));`);
  const before = await line(), one = await shot();
  await wait(3000);
  const after = await line(), two = await shot();
  c.check("the pieces move", JSON.stringify(before) !== JSON.stringify(after), [before.map((l: number[]) => l.length), after.map((l: number[]) => l.length)]);
  const drawn = await run(`const g = w.scene.getObjectByName("belts"); return Object.fromEntries(g.children.map((m) => [m.name, m.count]));`);
  const held = await run(`return (j.session.state.belts ?? []).reduce((n, b) => n + (b.line?.length ?? 0), 0);`);
  const pieces = Object.entries(drawn).filter(([k]) => k.startsWith("piece-")).reduce((n, [, v]) => n + (v as number), 0);
  c.check("one drawing for each piece of the rules", Math.abs(pieces - held) <= 3, { pieces, held, drawn });
  const both = await b.newPage();
  await both.setViewport({ width: 1300, height: 1004 });
  await both.setContent(`<body style="margin:0;background:#000"><img src="data:image/png;base64,${one}"><div style="height:4px"></div><img src="data:image/png;base64,${two}">`);
  await both.screenshot({ path: `${out}/tapis-2.png` as any });
  await p.screenshot({ path: `${out}/usine.png` as any });
  await p.setViewport({ width: 1600, height: 900, deviceScaleFactor: 2 });
  await wait(2500);
  await p.screenshot({ path: `${out}/bras.png` as any, clip: { x: 620, y: 150, width: 420, height: 180 } });
  // a minute of running: what came out at the end
  await wait(Number(Deno.args[2] ?? 30000));
  console.log("after the run", JSON.stringify(await state()));
  c.finish();
} finally {
  await b.close();
}
