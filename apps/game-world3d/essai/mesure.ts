/**
 * Measures the game's speed in three scenes (start, camp, town): images per second (mean and worst 1 %),
 * draw calls, triangles, loading time and where the main thread's time goes. The frame rate is not capped.
 * deno run -A --config <worktree>/deno.json mesure.ts <port> <shots folder> [quality] [profile]
 */
import puppeteer from "npm:puppeteer-core@23";
import { wait } from "./lib.ts";
const [port, out, quality = "moyenne", profile = ""] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const EDGE = Deno.env.get("EDGE_PATH") ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const b = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"] });
/** Scene: buildings and citizens added around the player. */
const SCENES: [string, number, number][] = [["depart", 0, 0], ["camp", 24, 12], ["ville", 220, 90]];
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1920, height: 1080 });
  p.on("pageerror", (e: any) => console.log("ERREUR PAGE", e.message));
  const t0 = performance.now();
  await p.goto(`http://127.0.0.1:${port}/game-world3d/`, { waitUntil: "domcontentloaded" });
  await p.evaluate((q: string) => { localStorage.setItem("zeoiso-tuto", "1"); localStorage.setItem("zeoiso-mesure", q); }, quality);
  await p.addStyleTag({ content: ".sidebar,.inspector,header.top{display:none!important}.workspace{display:block!important;height:100vh!important}.main,.scene{width:100vw!important;height:100vh!important}" });
  await p.waitForFunction(() => /: \d+ chunks,/.test(document.querySelector("#status")?.textContent ?? ""), { timeout: 90000 });
  await p.evaluate(() => (globalThis as any).__w3d.play());
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && !(globalThis as any).__w3d.world.progress().busy, { timeout: 60000 });
  console.log("chargement", ((performance.now() - t0) / 1000).toFixed(1), "s");
  // the quality asked for, and the time spent in each part of a frame
  await p.evaluate(async (q: string) => {
    const g = globalThis as any, w = g.__w3d;
    const PRESET: any = { basse: [0, 0, 5, 0.8, 150_000], moyenne: [2048, 0.6, 5, 1.5, 300_000], haute: [4096, 0.7, 7, 2, 600_000] };
    const [shadow, occ, reach, sharp, plants] = PRESET[q];
    w.shadows = shadow > 0;
    if (shadow) w.effects.setShadowOptions({ quality: shadow, height: 40, turn: 135 });
    w.world.setOcclusion(occ, reach);
    w.world.budget = plants;
    w.setSharpness(sharp);
    w.sharpness = () => {};
    w.fpsLimit = 0; // measured without the frame limit
    g.__t = {};
    const time = (o: any, name: string, label: string) => {
      const f = o[name].bind(o);
      o[name] = (...a: any[]) => { const t = performance.now(); const r = f(...a); g.__t[label] = (g.__t[label] ?? 0) + performance.now() - t; return r; };
    };
    time(w, "onFrame", "jeu"); time(w.effects, "render", "dessin"); time(w.world, "update", "monde");
    time(w.actors, "update", "personnages"); time(w.grass, "update", "herbe");
    w.renderer.info.autoReset = false;
  }, quality);
  for (const [name, builds, people] of SCENES) {
    await p.evaluate((builds: number, people: number) => {
      const g = globalThis as any, S = g.__jeu.session, s = S.state, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
      const kinds = g.__jeu.rules.builds.map((d: any) => d.id);
      s.placed.length = 0; s.citizens.length = 0;
      const side = Math.ceil(Math.sqrt(builds + 1));
      for (let i = 0; i < builds; i++) {
        const x = X + (i % side - (side >> 1)) * 3 + 2, y = Y + (Math.floor(i / side) - (side >> 1)) * 3 + 2;
        s.placed.push({ id: 1000 + i, build: kinds[i % kinds.length], x, y, r: 0, cells: [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => ({ x: x + a, y: y + b })), progress: 1, built: true, store: [], input: [], worker: null, supply: null });
      }
      for (let i = 0; i < people; i++) {
        const home = s.placed[i % Math.max(1, s.placed.length)];
        s.citizens.push({ id: 5000 + i, name: "N" + i, home: home.id, job: null, depot: null, phase: "idle", x: home.x - 1, y: home.y - 1, carry: null, route: [], leg: 0, timer: 0, why: null });
      }
    }, builds, people);
    await wait(8000);
    const cdp = await p.createCDPSession();
    if (profile) { await cdp.send("Profiler.enable"); await cdp.send("Profiler.start"); }
    const r: any = await p.evaluate(() => new Promise((res) => {
      const g = globalThis as any, info = g.__w3d.renderer.info, times: number[] = [];
      let calls = 0, tris = 0, last = 0, start = 0;
      for (const k in g.__t) g.__t[k] = 0;
      info.reset();
      const f = (t: number) => {
        if (last) { times.push(t - last); calls += info.render.calls; tris += info.render.triangles; }
        else { start = t; for (const k in g.__t) g.__t[k] = 0; }
        info.reset(); last = t;
        if (t - start < 10000) return requestAnimationFrame(f);
        const n = times.length, mean = times.reduce((a, b) => a + b, 0) / n;
        const slow = [...times].sort((a, b) => b - a).slice(0, Math.max(1, Math.round(n / 100)));
        const parts: Record<string, number> = {};
        for (const k in g.__t) parts[k] = +(g.__t[k] / n).toFixed(2);
        res({ ips: +(1000 / mean).toFixed(1), pire1: +(1000 / (slow.reduce((a, b) => a + b, 0) / slow.length)).toFixed(1), appels: Math.round(calls / n), triangles: Math.round(tris / n), ms: parts });
      };
      requestAnimationFrame(f);
    }));
    console.log(name, quality, JSON.stringify(r));
    if (profile) {
      const { profile: prof } = await cdp.send("Profiler.stop") as any;
      const self = new Map<string, number>(), byId = new Map<number, any>(prof.nodes.map((n: any) => [n.id, n]));
      let all = 0;
      prof.samples.forEach((id: number, i: number) => {
        const f = byId.get(id).callFrame, key = `${f.functionName || "(anon)"} ${f.url.split("/").pop()}:${f.lineNumber}`, d = prof.timeDeltas[i] ?? 0;
        self.set(key, (self.get(key) ?? 0) + d); all += d;
      });
      console.log([...self].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `   ${(100 * v / all).toFixed(1)}% ${k}`).join("\n"));
    }
    await cdp.detach();
    await p.screenshot({ path: `${out}/mesure-${name}-${quality}.png` as any });
  }
} finally { await b.close(); }
