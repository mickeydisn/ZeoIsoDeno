/**
 * The fluidity check: fixed scenes, the same seed, and counters that do not depend on how busy the
 * machine is (draw calls, triangles, objects made per frame), with the processor time beside them.
 * deno run -A --config <worktree>/deno.json fluidite.ts <port> <shots folder> [modes: foule niveaux profil]
 * The last line is `MESURE {json}`: `zeo.py fluidite` compares it with its reference.
 */
import puppeteer from "npm:puppeteer-core@23";
import { wait } from "./lib.ts";

const [port, out, ...modes] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const EDGE = Deno.env.get("EDGE_PATH") ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";

/** Scene: name, buildings and citizens added around the player. */
const SCENES: [string, number, number][] = modes.includes("foule")
  ? [["foule100", 500, 100], ["foule300", 500, 300], ["foule1000", 500, 1000]]
  : [["depart", 0, 0], ["village", 24, 12], ["ville", 220, 90]];
/** Set by hand, one after the other, to know what each one is worth (mode `niveaux`). */
const SETTINGS: [string, string][] = [
  ["moyenne", ""],
  ["sans ombres", "w.shadows = false"],
  ["sans creux", "w.world.setOcclusion(0, 5)"],
  ["echelle 0,6", "w.setSharpness(0.6)"],
  ["sans herbe", "w.grass.on = false"],
  ["moins de plantes", "w.world.budget = 60000"],
  ["matieres simples", "w.simple = true"],
  ["niveau tres bas", "w.shadows = false; w.world.setOcclusion(0, 5); w.setSharpness(0.6); w.grass.on = false; w.world.budget = 60000; w.simple = true"],
];
const BACK = "w.shadows = true; w.world.setOcclusion(0.6, 5); w.setSharpness(1.5); w.grass.on = true; w.world.budget = 300000; w.simple = false";

const b = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--enable-precise-memory-info"] });
const result: Record<string, Record<string, number>> = {};
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (e: any) => console.log("ERREUR PAGE", e.message));
  await p.evaluateOnNewDocument(() => {
    // the same draws of chance at every run, and the time each frame takes
    let h = 12345;
    Math.random = () => (h = (Math.imul(h, 1664525) + 1013904223) >>> 0) / 0x100000000;
    const g = globalThis as any, raf = g.requestAnimationFrame.bind(g);
    g.__busy = 0;
    g.requestAnimationFrame = (cb: FrameRequestCallback) => raf((t: number) => { const t0 = performance.now(); cb(t); g.__busy += performance.now() - t0; });
    localStorage.clear();
    localStorage.setItem("zeoiso-tuto", "1");
  });
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && !(globalThis as any).__w3d.world.progress().busy, { timeout: 60000 });
  await p.evaluate(() => {
    const g = globalThis as any, w = g.__w3d, render = w.effects.render.bind(w.effects);
    g.__drawn = false;
    w.effects.render = () => { g.__drawn = true; render(); };
    w.renderer.info.autoReset = false;
    w.sharpness = () => {}; // the picture stays at the sharpness asked for
    w.autoLevel = () => {};
  });
  /** `frames` drawn frames of the scene as it stands: means per frame. */
  const measure = (frames: number) =>
    p.evaluate((frames: number) => new Promise<Record<string, number>>((res) => {
      const g = globalThis as any, w = g.__w3d, info = w.renderer.info, times: number[] = [];
      // three numbers its objects and geometries: a new one tells how many were made since the last
      const object = () => new w.scene.constructor().id, geometry = () => new w.box.constructor().id;
      let calls = 0, tris = 0, n = -1, o0 = 0, g0 = 0;
      const f = () => {
        if (!g.__drawn) return requestAnimationFrame(f);
        g.__drawn = false;
        if (n < 0) o0 = object(), g0 = geometry();
        else calls += info.render.calls, tris += info.render.triangles, times.push(g.__busy);
        g.__busy = 0;
        info.reset();
        if (++n < frames) return requestAnimationFrame(f);
        const slow = [...times].sort((a, b) => b - a).slice(0, Math.max(1, Math.round(frames / 100)));
        const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
        res({
          appels: Math.round(calls / frames),
          triangles: Math.round(tris / frames),
          objets: +((object() - o0 - 1 + geometry() - g0 - 1) / frames).toFixed(2),
          ms: +mean(times).toFixed(2),
          pire: +mean(slow).toFixed(2),
          memoire: Math.round((performance as any).memory.usedJSHeapSize / 1e6),
          geometries: info.memory.geometries,
        });
      };
      requestAnimationFrame(f);
    }), frames);
  for (const [name, builds, people] of SCENES) {
    await p.evaluate((builds: number, people: number) => {
      const g = globalThis as any, S = g.__jeu.session, s = S.state, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
      const kinds = g.__jeu.rules.builds.map((d: any) => d.id);
      s.placed.length = 0;
      s.citizens.length = 0;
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
    await wait(6000);
    const cdp = await p.createCDPSession();
    if (modes.includes("profil")) await cdp.send("Profiler.enable"), await cdp.send("Profiler.start");
    const r = result[name] = await measure(240);
    console.log(name, JSON.stringify(r));
    if (modes.includes("profil")) {
      const { profile } = await cdp.send("Profiler.stop") as any;
      const self = new Map<string, number>(), byId = new Map<number, any>(profile.nodes.map((n: any) => [n.id, n]));
      let all = 0;
      profile.samples.forEach((id: number, i: number) => {
        const f = byId.get(id).callFrame, key = `${f.functionName || "(anon)"} ${f.url.split("/").pop()}:${f.lineNumber}`, d = profile.timeDeltas[i] ?? 0;
        self.set(key, (self.get(key) ?? 0) + d);
        all += d;
      });
      console.log([...self].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `   ${(100 * v / all).toFixed(1)}% ${k}`).join("\n"));
    }
    await cdp.detach();
    await p.screenshot({ path: `${out}/fluidite-${name}.png` as any });
  }
  // what each setting is worth, in the last scene (the town)
  if (modes.includes("niveaux")) {
    for (const [name, code] of SETTINGS) {
      await p.evaluate((code: string) => { const w = (globalThis as any).__w3d; new Function("w", code)(w); }, `${BACK}; ${code}`);
      await wait(4000);
      console.log("reglage", name.padEnd(18), JSON.stringify(await measure(180)));
      if (name === "moyenne" || name === "niveau tres bas") await p.screenshot({ path: `${out}/niveau-${name === "moyenne" ? "moyen" : "tres-bas"}.png` as any });
    }
  }
} finally {
  await b.close();
}
console.log("MESURE " + JSON.stringify(result));
