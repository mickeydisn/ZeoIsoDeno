/**
 * Memory of the game in the browser: at the start, after 2 minutes, then with 300 buildings and 1000 citizens,
 * and 1 minute later (nothing must grow). Reads the page's and the workers' heaps, renderer.info and the whole
 * renderer process (Windows).
 * deno run -A --config <worktree>/deno.json memoire.ts <port> idle|crowd     (two parts, each under 4 minutes; serveur.ts must run on that port)
 */
import { checker, launch, wait } from "./lib.ts";

const [port = "8109", part = "idle"] = Deno.args;
const { check, finish } = checker("memoire");
const b = await launch();

/** Working set (MB) of the biggest renderer process of this browser. */
async function processMB(): Promise<number> {
  const script = `Get-CimInstance Win32_Process -Filter "ParentProcessId=${b.process()!.pid}" | Where-Object { $_.CommandLine -like '*--type=renderer*' } | ForEach-Object { $_.WorkingSetSize }`;
  const out = await new Deno.Command("powershell", { args: ["-NoProfile", "-Command", script] }).output();
  const sizes = new TextDecoder().decode(out.stdout).split(/\s+/).filter(Boolean).map(Number);
  return Math.round(Math.max(0, ...sizes) / 1e6);
}

try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (e: any) => console.log("ERREUR PAGE", e.message));
  await p.evaluateOnNewDocument(() => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1")));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && !(globalThis as any).__w3d.world.progress().busy, { timeout: 90000 });
  const read = async (name: string) => {
    const page = await p.evaluate(() => {
      const w = (globalThis as any).__w3d, i = w.renderer.info;
      return { heap: Math.round((performance as any).memory.usedJSHeapSize / 1e6), geometries: i.memory.geometries, textures: i.memory.textures, calls: i.render.calls, merged: w.world.fusion?.stats().chunks };
    });
    let workers = 0;
    for (const w of p.workers()) workers += await w.evaluate(() => Math.round(((performance as any).memory?.usedJSHeapSize ?? 0) / 1e6)).catch(() => 0);
    const r = { ...page, workers, process: await processMB() };
    console.log(name.padEnd(16), JSON.stringify(r));
    return r;
  };
  await wait(8000);
  await read("start");
  if (part === "idle") {
    await wait(120_000);
    const two = await read("after 2 min");
    check("under 1.2 GB", two.process < 1200, `${two.process} MB`);
  } else {
  await p.evaluate(() => {
    const g = globalThis as any, s = g.__jeu.session.state, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
    const kinds = g.__jeu.rules.builds.map((d: any) => d.id);
    for (let i = 0; i < 300; i++) {
      const x = X + (i % 18 - 9) * 3 + 2, y = Y + (Math.floor(i / 18) - 9) * 3 + 2;
      s.placed.push({ id: 1000 + i, build: kinds[i % kinds.length], x, y, r: 0, cells: [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, c]) => ({ x: x + a, y: y + c })), progress: 1, built: true, store: [], input: [], worker: null, supply: null });
    }
    for (let i = 0; i < 1000; i++) {
      const home = s.placed[i % s.placed.length];
      s.citizens.push({ id: 5000 + i, name: "N" + i, home: home.id, job: null, depot: null, phase: "idle", x: home.x - 1, y: home.y - 1, carry: null, route: [], leg: 0, timer: 0, why: null });
    }
  });
  await wait(15_000);
  const full = await read("300 + 1000");
  await wait(60_000);
  const later = await read("1 min later");
  check("under 1.2 GB", later.process < 1200, `${later.process} MB`);
  check("no growth in a minute", later.process < full.process * 1.1 + 50 && later.geometries <= full.geometries * 1.05 + 20, `${full.process} -> ${later.process} MB`);
  }
} finally {
  await b.close();
}
finish();
