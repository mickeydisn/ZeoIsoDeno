/**
 * Browser trial of the trains: a loop with a mine, a town station and a road crossing; one train runs it alone.
 *   deno run -A --no-lock trains.ts <port of serveur.ts> <shots folder>
 * The scene is put straight into the state of a new game (nothing is saved).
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
  await wait(4000);
  const run = <T = any>(code: string) => p.evaluate((code: string) => new Function("w", "j", code)((globalThis as any).__w3d, (globalThis as any).__jeu), code) as Promise<T>;
  const where = await run(`
    const me = w.player.pos;
    // the flattest dry rectangle round the camp
    let best = null;
    for (let ox = Math.floor(me.x) - 26; ox <= me.x + 6; ox += 2) for (let oy = Math.floor(me.z) - 20; oy <= me.z + 8; oy += 2) {
      let lo = 1e9, hi = -1e9, wet = 0;
      for (let x = ox - 1; x < ox + 24; x += 2) for (let y = oy - 3; y < oy + 16; y += 2) {
        const g = w.world.groundAt(x + 0.5, y + 0.5);
        if (j.session.state.placed.some((q) => q.cells.some((k) => Math.abs(k.x - x) < 2 && Math.abs(k.y - y) < 2))) wet += 3;
        if (!g || !g.dry) wet++; else (lo = Math.min(lo, g.y), hi = Math.max(hi, g.y));
      }
      const score = wet * 10 + (hi - lo) + Math.hypot(ox + 11 - me.x, oy + 6 - me.z) * 0.02;
      if (!best || score < best.score) best = { ox, oy, score, wet, step: hi - lo };
    }
    const { ox, oy } = best, s = structuredClone(j.session.state);
    s.age = 7;
    s.unlocks = [...s.unlocks, "rail_mine"];
    for (let x = ox - 2; x < ox + 25; x++) for (let y = oy - 4; y < oy + 17; y++) s.harvested[x + "," + y] = null;
    for (let y = oy - 3; y < oy + 15; y++) s.paths[(ox + 16) + "," + y] = "gravel";
    for (let x = 0; x < 22; x++) s.paths[(ox + x) + "," + oy] = s.paths[(ox + x) + "," + (oy + 11)] = "rail";
    for (let y = 0; y < 12; y++) s.paths[ox + "," + (oy + y)] = s.paths[(ox + 21) + "," + (oy + y)] = "rail";
    let id = s.nextId;
    const put = (build, x, y, store) => s.placed.push({ id: id++, build, x, y, r: 0, built: true, progress: 0, cells: [{ x, y }, { x: x + 1, y }, { x, y: y + 1 }, { x: x + 1, y: y + 1 }], input: [], store });
    put("stonepicker", ox + 6, oy - 3, [{ id: "stone", n: 1200 }]);
    for (const [dx, dy] of [[4, 13], [7, 13], [10, 13], [5, 8], [8, 8], [11, 8]]) put("woodpile", ox + dx, oy + dy, []);
    put("woodpile", ox + 30, oy + 30, [{ id: "iron", n: 90 }, { id: "wood", n: 90 }, { id: "coal", n: 200 }]);
    s.nextId = id;
    j.session.state = s;
    const act = (a) => j.session.dispatch({ type: "rail", ...a }).filter((e) => e.type === "refused").map((e) => e.reason);
    const no = [];
    no.push(...act({ op: "station", x: ox + 8, y: oy, name: "La Mine" }), ...act({ op: "station", x: ox + 8, y: oy + 11, name: "Le Bourg" }));
    const [a, b] = j.session.state.rail?.stations ?? [];
    no.push(...act({ op: "train", station: a?.id, wagons: 2 }));
    const t = j.session.state.rail?.trains[0];
    no.push(...act({ op: "schedule", id: t?.id, stops: [{ station: a?.id, until: "full" }, { station: b?.id, until: "empty" }] }));
    w.player.spawn(ox + 10.5, oy + 4.5);
    w.__spot = { ox, oy };
    return { ...best, no };`);
  console.log("scene", JSON.stringify(where));
  c.check("scene laid without a refusal", where.no.length === 0, where.no);
  await wait(5000);
  const train = () => run(`const t = j.session.state.rail.trains[0]; return { at: t.tiles[Math.round(t.at)], stop: t.stop, waiting: t.waiting, speed: +t.speed.toFixed(1), why: t.why ?? "", cargo: t.cargo.reduce((n, x) => n + x.n, 0), coal: +t.coal.toFixed(1) };`);
  const look = (x: number, y: number) => run(`w.player.spawn(w.__spot.ox + ${x}, w.__spot.oy + ${y});`);
  const until = async (test: (t: any) => boolean) => {
    for (let i = 0; i < 160; i++) {
      if (test(await train())) return true;
      await wait(250);
    }
    return false;
  };
  c.check("loads at the mine", await until((t) => t.waiting && t.stop === 0 && t.cargo >= 24), await train());
  await look(9, 3);
  await wait(400);
  await p.screenshot({ path: `${out}/premier-2.png` as any });
  c.check("leaves full", await until((t) => !t.waiting && t.speed > 3), await train());
  await p.evaluate(() => [...document.querySelectorAll("button")].find((x) => x.textContent === "Compris")?.click());
  const frames: string[] = [];
  for (let i = 0; i < 6; i++) {
    const t = await train(), [x, y] = t.at.split(",").map(Number), o = await run("return w.__spot;");
    await look(x - o.ox + 0.5, y - o.oy + (y - o.oy < 6 ? 3 : -2));
    await wait(1200);
    frames.push(await p.screenshot({ encoding: "base64" as any, clip: { x: 400, y: 200, width: 800, height: 500 } }) as unknown as string);
    console.log("instant", i, JSON.stringify(await train()));
    await wait(3500);
  }
  // back from town: the top right curve and the crossing together
  await look(16, 3);
  const o = await run("return w.__spot;");
  c.check("comes back through the crossing", await until((t) => {
    const [x, y] = t.at.split(",").map(Number);
    return t.stop === 0 && y === o.oy && x >= o.ox + 14 && x <= o.ox + 17;
  }), await train());
  await p.screenshot({ path: `${out}/premier-1.png` as any });
  await run(`w.setClock(23, 1); w.setClock = () => {};`);
  await wait(2500);
  await p.screenshot({ path: `${out}/nuit.png` as any });
  // the window, and driving by its buttons
  const click = (label: string) => p.evaluate((label: string) => {
    const el = [...document.querySelectorAll("button")].find((x) => x.textContent?.includes(label));
    el?.click();
    return !!el;
  }, label);
  await click("Trains");
  await wait(600);
  await p.screenshot({ path: `${out}/fenetre.png` as any });
  c.check("window: drive", await click("Conduire"));
  await wait(3000);
  const stood = await train();
  await click("Avancer");
  await wait(3000);
  const drove = await train();
  c.check("driven by the player", stood.speed === 0 && drove.at !== stood.at, { stood: stood.at, drove: drove.at });
  c.check("steps down", await click("Descendre"));
  // ten minutes of game, step by step, with the graphics of the page left alone
  const ten = await run(`let arrived = 0, was = false, blocked = 0;
    const before = performance.now(), stones = () => j.session.state.placed.filter((x) => x.build === "woodpile").reduce((n, x) => n + x.store.filter((q) => q.id === "stone").reduce((m, q) => m + q.n, 0), 0), had = stones();
    for (let i = 0; i < 2400; i++) {
      j.session.dispatch({ type: "tick", dt: 0.25 });
      const t = j.session.state.rail.trains[0];
      if (t.waiting && !was) arrived++;
      was = t.waiting;
      if (t.why === "blocked" || t.why === "no_path") blocked++;
    }
    return { arrived, blocked, delivered: stones() - had, ms: Math.round(performance.now() - before) };`);
  c.check("ten minutes alone: it keeps arriving and delivering", ten.arrived >= 8 && ten.blocked === 0 && ten.delivered > 100, ten);
  const sheet = await b.newPage();
  await sheet.setViewport({ width: 1200, height: 500 });
  await sheet.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(3,400px);background:#000">${frames.map((f) => `<img width=400 height=250 src="data:image/png;base64,${f}">`).join("")}</body>`);
  await sheet.screenshot({ path: `${out}/premier-bande.png` as any });
  c.finish();
} finally {
  await b.close();
}
