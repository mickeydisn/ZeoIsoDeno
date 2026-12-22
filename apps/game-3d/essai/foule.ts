/**
 * A crowd of 1000 citizens among 500 buildings: the long frames, what the processor
 * did in them, and a picture where the simple figures must be seen.
 * deno run -A --config <worktree>/deno.json foule.ts <port> <shots folder>
 */
import { checker, launch, wait } from "./lib.ts";

const [port = "8109", out = "."] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const { check, finish } = checker("foule");
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (e: any) => console.log("ERREUR PAGE", e.message));
  await p.evaluateOnNewDocument(() => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1")));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && !(globalThis as any).__w3d.world.progress().busy, { timeout: 90000 });
  await wait(5000);
  const cdp = await p.createCDPSession();
  await cdp.send("Profiler.enable");
  await cdp.send("Profiler.start");
  await p.evaluate(() => {
    const g = globalThis as any, s = g.__jeu.session.state, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
    const kinds = g.__jeu.rules.builds.map((d: any) => d.id);
    for (let i = 0; i < 500; i++) {
      const x = X + (i % 23 - 11) * 3 + 2, y = Y + (Math.floor(i / 23) - 11) * 3 + 2;
      s.placed.push({ id: 1000 + i, build: kinds[i % kinds.length], x, y, r: 0, cells: [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, c]) => ({ x: x + a, y: y + c })), progress: 1, built: true, store: [], input: [], worker: null, supply: null });
    }
    for (let i = 0; i < 1000; i++) {
      const home = s.placed[i % 500];
      s.citizens.push({ id: 5000 + i, name: "N" + i, home: home.id, job: null, depot: null, phase: "idle", x: home.x - 1, y: home.y - 1, carry: null, route: [], leg: 0, timer: 0, why: null });
    }
    g.__frames = [];
    let last = performance.now();
    const f = (t: number) => (g.__frames.push([t, performance.now() - last]), last = performance.now(), requestAnimationFrame(f));
    requestAnimationFrame(f);
  });
  await wait(20000);
  const first: number[] = await p.evaluate(() => (globalThis as any).__frames.splice(0).slice(1).map((f: number[]) => Math.round(f[1])));
  console.log("while it arrives: frames", first.length, "worst", [...first].sort((a, c) => c - a).slice(0, 5).join(" "));
  await wait(12000);
  console.log("programs", await p.evaluate(() => (globalThis as any).__w3d.renderer.info.programs.length));
  const times: number[] = await p.evaluate(() => (globalThis as any).__frames.slice(1).map((f: number[]) => Math.round(f[1])));
  const { profile } = await cdp.send("Profiler.stop") as any;
  const sorted = [...times].sort((a, c) => c - a);
  console.log("frames", times.length, "worst", sorted.slice(0, 8).join(" "), "median", sorted[sorted.length >> 1], "over 80 ms:", times.filter((t) => t > 80).length);
  const byId = new Map<number, any>(profile.nodes.map((n: any) => [n.id, n])), parent = new Map<number, number>();
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const self = new Map<string, number>(), total = new Map<string, number>();
  const name = (f: any) => `${f.functionName || "(anon)"} ${f.url.split("/").pop()}:${f.lineNumber}`;
  profile.samples.forEach((id: number, i: number) => {
    const d = (profile.timeDeltas[i] ?? 0) / 1000;
    self.set(name(byId.get(id).callFrame), (self.get(name(byId.get(id).callFrame)) ?? 0) + d);
    const seen = new Set<string>();
    for (let n: number | undefined = id; n; n = parent.get(n)) seen.add(name(byId.get(n).callFrame));
    for (const k of seen) total.set(k, (total.get(k) ?? 0) + d);
  });
  const top = (m: Map<string, number>) => [...m].sort((a, c) => c[1] - a[1]).slice(0, 16).map(([k, v]) => `   ${Math.round(v)} ms ${k}`).join("\n");
  console.log("self\n" + top(self) + "\ntotal\n" + top(total));
  const crowd = await p.evaluate(() => {
    const w = (globalThis as any).__w3d;
    let n = 0;
    w.scene.traverse((o: any) => o.isInstancedMesh && o.instanceColor && o.geometry.type === "CylinderGeometry" && (n = o.count));
    w.citizenDetail = 0;
    return n;
  });
  await wait(2000);
  await p.screenshot({ path: `${out}/foule-simple.png` as any });
  check("simple figures drawn", crowd > 20, `${crowd}`);
} finally {
  await b.close();
}
finish();
