/** Browser trial: the player runs at trees, a hut and people, and never enters them. deno run -A --no-lock collisions.ts <port> <folder> */
import puppeteer from "npm:puppeteer-core@23";
const [port, out] = Deno.args, wait = (n: number) => new Promise((r) => setTimeout(r, n));
const b = await puppeteer.launch({ executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 }); p.on("pageerror", (x: any) => console.log("ERREUR", x.message));
  await p.goto(`http://127.0.0.1:${port}/game-world3d/?jeu&direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-pret"), { timeout: 60000 });
  await wait(1500);
  // a hut of the player's, and the nearest tree
  const spot = await p.evaluate(() => {
    const g = globalThis as any, w = g.__w3d.world, s = g.__jeu.session.state; let best: any = null;
    for (let y = -40; y < 40; y++) for (let x = -40; x < 0; x++) { const q = w.trunksNear(x + 0.5, y + 0.5, 0.5)[0]; if (q && q.r > 0.12 && Math.hypot(x, y) > 14 && (!best || Math.hypot(x, y) < best.d)) best = { ...q, d: Math.hypot(x, y) }; }
    s.placed.push({ id: s.nextId++, build: "hut", x: 0, y: -1, r: 0, cells: [{ x: 0, y: -1 }, { x: 1, y: -1 }, { x: 0, y: 0 }, { x: 1, y: 0 }], progress: 1, built: true, store: [], input: [], worker: null, supply: null });
    return best;
  });
  const run = async (name: string, x: number, z: number, key: string, ms: number) => {
    await p.evaluate((x: number, z: number) => { const g = globalThis as any; g.__w3d.player.spawn(x, z); g.__max = 0; setTimeout(() => (g.__max = 0), 900); clearInterval(g.__i); g.__i = setInterval(() => { const q = g.__w3d.player.pos, s = g.__jeu.works.solidsNear(g.__jeu.session.state, q.x, q.z); for (const d of s.discs) g.__max = Math.max(g.__max, d.r + 0.17 - Math.hypot(q.x - d.x, q.z - d.z)); for (const c of s.boxes) if (q.x > c.x0 && q.x < c.x1 && q.z > c.z0 && q.z < c.z1) g.__max = 9; }, 8); }, x, z);
    await wait(500); await p.keyboard.down(key as any); await wait(ms); await p.keyboard.up(key as any);
    const r = await p.evaluate(() => { const g = globalThis as any, q = g.__w3d.player.pos; return { x: q.x, z: q.z, dedans: g.__max }; });
    console.log(r.dedans < 0.08 ? "OK  " : "RATE", name, `de ${x.toFixed(1)}, ${z.toFixed(1)} a ${r.x.toFixed(1)}, ${r.z.toFixed(1)}`, `entre de ${r.dedans.toFixed(2)}`); await p.screenshot({ path: `${out}/${name}.png` as any });
  };
  await Deno.mkdir(out, { recursive: true });
  await run("arbre", spot.x - 1.6, spot.z + 0.08, "KeyD", 1300);
  await run("hutte", -1.5, 0, "KeyD", 1300);
  await run("foret", -40, -10, "KeyD", 5000);
} finally { await b.close(); }
