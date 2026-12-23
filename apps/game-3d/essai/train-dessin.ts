/**
 * Browser trial of the train's look: trains stood on the four sides of a rectangle of track
 * and one in a curve, seen by the game's camera near and at play zoom, by day and by night.
 *   deno run -A --no-lock train-dessin.ts <port of serveur.ts> <shots folder>
 * Nothing runs and nothing is saved: the scene is put straight into the state of a new game.
 */
import { launch, wait } from "./lib.ts";

const [port = "8120", out = "."] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1200, height: 800 });
  p.on("pageerror", (e: any) => console.log("ERREUR PAGE", e.stack?.slice(0, 700) ?? e.message));
  p.on("console", (m: any) => m.type() === "error" && console.log("CONSOLE", m.text().slice(0, 600)));
  await p.evaluateOnNewDocument(() => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1")));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && !(globalThis as any).__w3d.world.progress().busy, { timeout: 90000 });
  await wait(2500);
  const run = <T = any>(code: string) => p.evaluate((code: string) => new Function("w", "j", code)((globalThis as any).__w3d, (globalThis as any).__jeu), code) as Promise<T>;
  await run(`
    const me = w.player.pos;
    let best = null;
    for (let ox = Math.floor(me.x) - 26; ox <= me.x + 10; ox += 2) for (let oy = Math.floor(me.z) - 20; oy <= me.z + 10; oy += 2) {
      let lo = 1e9, hi = -1e9, wet = 0;
      for (let x = ox - 1; x < ox + 22; x += 2) for (let y = oy - 2; y < oy + 16; y += 2) {
        const g = w.world.groundAt(x + 0.5, y + 0.5);
        if (!g || !g.dry) wet++; else (lo = Math.min(lo, g.y), hi = Math.max(hi, g.y));
      }
      const score = wet * 10 + (hi - lo) + Math.hypot(ox + 10 - me.x, oy + 6 - me.z) * 0.02;
      if (!best || score < best.score) best = { ox, oy, score };
    }
    const { ox, oy } = best, s = structuredClone(j.session.state), W = 19, H = 13;
    s.age = 7;
    for (let x = ox - 4; x < ox + 24; x++) for (let y = oy - 4; y < oy + 18; y++) s.harvested[x + "," + y] = null;
    // one way round: top (eastward), right (south), bottom (westward), left (north)
    const loop = [];
    for (let x = 0; x < W; x++) loop.push([x, 0]);
    for (let y = 1; y < H; y++) loop.push([W - 1, y]);
    for (let x = W - 2; x >= 0; x--) loop.push([x, H - 1]);
    for (let y = H - 2; y > 0; y--) loop.push([0, y]);
    const tiles = loop.map(([x, y]) => (ox + x) + "," + (oy + y));
    for (const k of tiles) s.paths[k] = "rail";
    // a short siding with its two buffer stops
    for (let x = 4; x < 9; x++) s.paths[(ox + x) + "," + (oy + H + 1)] = "rail";
    for (let y = 1; y < 6; y++) s.paths[(ox + 9) + "," + (oy + H - 1 + y)] = "gravel";
    const loads = [["coal", "stone"], ["iron_ore", "plank"], ["wood", "oil"], ["flour", "passenger"]];
    const spots = [11, 27, 43, 57];
    // a train keeps the rails from behind its tail to its head: a window of the loop
    const way = (head) => Array.from({ length: 12 }, (_, i) => tiles[(Math.floor(head) - 10 + i + tiles.length) % tiles.length]);
    const make = (id, head, l) => ({ id, wagons: l.length, tiles: way(head), at: 10 + head % 1, clear: 11, stop: 0, stops: [], speed: 0, waiting: true, waited: 0, acc: 0, coal: 9, cargo: l.map((x) => ({ id: x[0], n: x[1] })) });
    const trains = loads.map((l, i) => make(900 + i, spots[i], l.map((x) => [x, 40])));
    // one more, its wagons in the curve
    trains.push(make(905, 22.5, [["stone", 12], ["coal", 40]]));
    s.rail = { ...(s.rail ?? { stations: [] }), trains: trains.slice(0, 4), stations: [{ id: 1, x: ox + 14, y: oy + H - 1, name: "Le Bourg" }] };
    w.__trains = trains;
    w.__spot = { ox, oy };
    j.session.state = s;
    w.player.spawn(ox + 9.5, oy + 6.5);`);
  await wait(4000);
  // the panels of the game are hidden: only the world shows
  await p.addStyleTag({ content: "body *:not(canvas):not(:has(canvas)) { visibility: hidden !important; }" });
  const at = async (x: number, y: number, name: string, zoom: number) => {
    await run(`w.player.spawn(w.__spot.ox + ${x}, w.__spot.oy + ${y}); document.querySelector("canvas").dispatchEvent(new WheelEvent("wheel", { deltaY: ${zoom}, bubbles: true, cancelable: true }));`);
    await wait(1100);
    await p.screenshot({ path: `${out}/${name}.png` as any });
  };
  await at(9, 2.5, "jeu-haut", 0);
  await at(9, 2.5, "jour-haut", -320);
  await at(16.5, 6, "jour-droite", 0);
  await at(9, 10.2, "jour-bas", 0);
  await at(2, 6, "jour-gauche", 0);
  await at(14, 10.5, "gare", 0);
  await at(2, 9, "fourgon-voiture", 0);
  await at(6.5, 12.5, "butoir", 0);
  await run(`const s = structuredClone(j.session.state); s.rail.trains = w.__trains.slice(1); j.session.state = s;`);
  await at(15, 4, "jour-courbe", -200);
  await run(`w.setClock(23, 1); w.setClock = () => {};`);
  await wait(1500);
  await at(15, 4, "nuit-courbe", 0);
  await at(9, 10.2, "nuit-bas", 0);
  await at(9, 2.5, "nuit-haut", 0);
  await at(14, 10.5, "nuit-gare", 0);
  // what the graphics card is asked to draw
  console.log("cost", JSON.stringify(await run(`let n = 0, t = {}; w.scene?.traverse((o) => { if (o.name !== "trains") return; o.traverse((m) => { if (m.isMesh && m.visible) { n++; } }); }); return { meshes: n };`)));
} finally {
  await b.close();
}
