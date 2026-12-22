/**
 * What the game costs the machine in one scene, in each state: images drawn, processor time of the
 * browser (cores), graphics card use, power and temperature (nvidia-smi).
 * deno run -A --config <worktree>/deno.json conso.ts <port>
 */
import puppeteer from "npm:puppeteer-core@23";
import { wait } from "./lib.ts";
const [port] = Deno.args;
const EDGE = Deno.env.get("EDGE_PATH") ?? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
// what the machine already does without the game (other programs): to take off the figures below
const idle: number[][] = [];
const b = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--force_high_performance_gpu"] });
const smi = async () => (await new Deno.Command("nvidia-smi", { args: ["--query-gpu=utilization.gpu,power.draw,temperature.gpu", "--format=csv,noheader,nounits"] }).output().then((o) => new TextDecoder().decode(o.stdout))).split(",").map(Number);
try {
  for (let i = 0; i < 8; i++) await wait(1000), idle.push(await smi());
  console.log("sans le jeu : carte", ...[0, 1, 2].map((k) => Math.round(idle.reduce((a, g) => a + g[k], 0) / idle.length)), "(%, W, C)");
  const p = await b.newPage();
  await p.setViewport({ width: 1920, height: 1080 });
  p.on("pageerror", (e: any) => console.log("ERREUR PAGE", e.message));
  // the screen of Gaïlen's machine: 144 frames a second (headless gives 60)
  await p.evaluateOnNewDocument(() => {
    const P = 1000 / 144;
    globalThis.requestAnimationFrame = (cb: FrameRequestCallback) => {
      const now = performance.now();
      return setTimeout(() => cb(performance.now()), Math.ceil((now + 1) / P) * P - now);
    };
  });
  await p.goto(`http://127.0.0.1:${port}/game-world3d/`, { waitUntil: "domcontentloaded" });
  await p.evaluate(() => localStorage.setItem("zeoiso-tuto", "1"));
  await p.addStyleTag({ content: ".sidebar,.inspector,header.top{display:none!important}.workspace{display:block!important;height:100vh!important}.main,.scene{width:100vw!important;height:100vh!important}" });
  await p.waitForFunction(() => /: \d+ chunks,/.test(document.querySelector("#status")?.textContent ?? ""), { timeout: 90000 });
  await p.evaluate(() => (globalThis as any).__w3d.play());
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && !(globalThis as any).__w3d.world.progress().busy, { timeout: 60000 });
  console.log("carte", await p.evaluate(() => (globalThis as any).__w3d.gpuName()));
  await p.evaluate(() => {
    const w = (globalThis as any).__w3d, f = w.effects.render.bind(w.effects);
    w.effects.render = () => { (globalThis as any).__images++; f(); };
  });
  const cdp = await b.target().createCDPSession();
  const cpu = async () => ((await cdp.send("SystemInfo.getProcessInfo")) as any).processInfo.reduce((a: number, x: any) => a + x.cpuTime, 0);
  // state, frame limit (0: as before this change, all the screen's frames), pause, focus, hidden
  const STATES: [string, number, boolean, boolean, boolean][] = [
    ["jeu sans limite (avant)", 0, false, true, false], ["jeu 60", 60, false, true, false], ["jeu 30", 30, false, true, false],
    ["pause", 60, true, true, false], ["sans focus", 60, false, false, false], ["onglet cache", 60, false, true, true],
  ];
  for (const [name, limit, paused, focus, hidden] of STATES) {
    await p.evaluate((limit: number, paused: boolean, focus: boolean, hidden: boolean) => {
      const w = (globalThis as any).__w3d;
      w.fpsLimit = limit;
      w.paused = paused;
      document.hasFocus = () => focus;
      Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
    }, limit, paused, focus, hidden);
    await wait(10000);
    await p.evaluate(() => (globalThis as any).__images = 0);
    const c0 = await cpu(), t0 = performance.now(), gpu: number[][] = [];
    for (let i = 0; i < 12; i++) await wait(1000), gpu.push(await smi());
    const s = (performance.now() - t0) / 1000, cores = (await cpu() - c0) / s;
    const images = await p.evaluate(() => (globalThis as any).__images) as number;
    const mean = (k: number) => Math.round(gpu.reduce((a, g) => a + g[k], 0) / gpu.length);
    console.log(`${name}: ${Math.round(images / s)} images/s, processeur ${cores.toFixed(2)} coeur, carte ${mean(0)} %, ${mean(1)} W, ${mean(2)} C`);
  }
} finally { await b.close(); }
