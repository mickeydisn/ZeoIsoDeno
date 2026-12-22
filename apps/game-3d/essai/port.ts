/**
 * A busy port in the real game at the normal zoom.
 *   deno run -A --no-lock port.ts <port> <shots folder>
 * The shore buildings and two towns are put straight into the state; the boats are the game's own.
 */
import { checker, launch, wait } from "./lib.ts";

const [port = "8117", out = "."] = Deno.args;
const { check, fail, finish } = checker("port");
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (e: any) => (console.log("ERREUR PAGE", e.message), fail()));
  await p.evaluateOnNewDocument(() => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1")));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && !(globalThis as any).__w3d.world.progress().busy, { timeout: 90000 });
  await wait(7000);
  const run = <T = any>(code: string) => p.evaluate((code: string) => new Function("w", "g", code)((globalThis as any).__w3d, (globalThis as any).__jeu), code) as Promise<T>;
  const placed = await run(`const s = g.session.state, c = w.player.pos, wet = (x, z) => w.world.wetTile(x, z);
    const dry = (x, z, n) => { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (wet(x + i, z + j) || !w.world.groundAt(x + i, z + j)?.dry) return false; return true; };
    const sites = [];
    for (let x = Math.round(c.x) - 40; x <= c.x + 40; x++) for (let z = Math.round(c.z) - 40; z <= c.z + 40; z++) {
      if (!dry(x, z, 3)) continue;
      if ([[4, 1], [-2, 1], [1, 4], [1, -2]].some(([a, b]) => wet(x + a, z + b))) sites.push({ x, z, d: Math.hypot(x - c.x, z - c.z) });
    }
    sites.sort((a, b) => a.d - b.d);
    const taken = [];
    for (const [build, side] of [["port", 4], ["fisher", 3], ["shipyard", 3], ["jetty", 2], ["jetty", 2], ["lighthouse", 3]]) {
      const spot = sites.find((q) => taken.every((t) => Math.abs(t.x - q.x) > 3 || Math.abs(t.z - q.z) > 3) && dry(q.x, q.z, side) && (!taken.length || Math.hypot(q.x - taken[0].x, q.z - taken[0].z) < 18));
      if (!spot) continue;
      taken.push(spot);
      s.placed.push({ id: 900 + taken.length, build, x: spot.x, y: spot.z, r: 0, cells: Array.from({ length: side * side }, (_, i) => ({ x: spot.x + i % side, y: spot.z + Math.floor(i / side) })), progress: 1, built: true, store: [], input: [], worker: null, supply: null, ...(build === "jetty" && taken.length === 5 ? { age: 4 } : { age: 2 }) });
    }
    s.age = 5;
    s.towns = [];
    const home = s.home ?? s.world.arrival;
    for (let r = 25; r < 80 && s.towns.length < 2; r += 5) for (let a = 0; a < 6.3 && s.towns.length < 2; a += 0.2) {
      const x = Math.round(home.x + Math.cos(a) * r), y = Math.round(home.y + Math.sin(a) * r);
      if (wet(x, y) && s.towns.every((t) => Math.hypot(t.x - x, t.y - y) > 30)) s.towns.push({ id: s.towns.length + 1, name: "Ville", biome: g.rules.biomes.find((b) => !b.home).id, x, y, level: 2, stock: [], grows: [], acc: 0 });
    }
    s.links = s.towns.map((t, i) => ({ id: i + 1, a: 0, b: t.id, kind: "boat", item: i ? "coal" : "wood", back: "salt", acc: 0 }));
    const at = { x: Math.round(taken.reduce((n, t) => n + t.x, 0) / taken.length), z: Math.round(taken.reduce((n, t) => n + t.z, 0) / taken.length) };
    w.player.spawn(at.x + 1, at.z + 5);
    return taken.length;`);
  check("the shore buildings are placed", placed >= 4, placed);
  await wait(9000);
  await run(`g.session.state.time += 0;`);
  await p.screenshot({ path: `${out}/port-jeu.png` as any });
  check("boats on the water", await run(`return w.movers.group.children.filter((m) => /^(voilier|peniche|barque_peche)$/.test(m.name)).reduce((n, m) => n + m.count, 0);`) > 0);
} finally {
  await b.close();
}
finish();
