// Times of a new game: click on "Nouvelle partie" -> first move, on a first visit and on the next one. Prints steps, freezes and each shader compiled.
// deno run -A chargement.ts <port> <shots folder> [prof]
const { launch, wait } = await import("./lib.ts");
const port = Deno.args[0], out = Deno.args[1], profile = Deno.args[2] === "prof";
const b = await launch();
try {
  // the same browser twice: the second time the graphics driver already has the programs
  for (const visit of ["first", "next"]) {
  console.log(`-- ${visit} visit`);
  const p = await b.newPage();
  p.on("pageerror", (e: any) => console.log("PAGE ERROR", e.message));
  await p.setViewport({ width: 1280, height: 720 });
  await p.evaluateOnNewDocument(() => {
    const g = globalThis as any;
    localStorage.clear();
    g.__long = []; g.__prog = []; g.__src = [];
    const G = WebGL2RenderingContext.prototype as any, ask = G.getProgramParameter, seen = new WeakSet();
    G.getProgramParameter = function (pr: any, what: number) {
      if (seen.has(pr)) return ask.call(this, pr, what);
      seen.add(pr);
      const t = performance.now(), r = ask.call(this, pr, what), ms = performance.now() - t;
      const [v, f] = this.getAttachedShaders(pr).map((x: any) => this.getShaderSource(x) as string);
      const n = (k: string) => (f.match(new RegExp("#define " + k + " ?(\\S*)")) ?? [])[1];
      if (ms > 1000) g.__src.push([v, f]);
      g.__prog.push([Math.round(t), Math.round(ms), n("SHADER_NAME"), ["USE_MAP", "USE_SHADOWMAP", "USE_FOG", "USE_INSTANCING", "USE_COLOR", "USE_INSTANCING_COLOR", "FLAT_SHADED", "DOUBLE_SIDED"].filter((k) => f.includes("#define " + k + "\n") || v.includes("#define " + k + "\n")).join("+"), (f.match(/pointLights\[ (\d+) \]/) ?? [])[1] ?? "", f.length + v.length, this.canvas.width, f.length % 997 + ":" + v.length % 997]);
      return r;
    };
    new PerformanceObserver((l) => l.getEntries().forEach((e) => g.__long.push([e.startTime, e.duration]))).observe({ type: "longtask", buffered: true });
  });
  const click = async (text: string) => {
    await p.waitForFunction((t: string) => [...document.querySelectorAll("button")].some((x) => x.offsetParent && x.textContent!.includes(t)), { timeout: 120000 }, text);
    await p.evaluate((t: string) => [...document.querySelectorAll("button")].find((x) => x.offsetParent && x.textContent!.includes(t))!.click(), text);
  };
  const now = () => p.evaluate(() => performance.now());
  const marks: [string, number][] = [];
  const mark = async (n: string) => marks.push([n, await now()]);
  await p.goto(`http://127.0.0.1:${port}/game-3d/`, { waitUntil: "load", timeout: 120000 });
  await mark("page loaded");
  await wait(Number(Deno.env.get("TITLE_WAIT") ?? 0));
  const cdp = await p.createCDPSession();
  if (profile) { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 1000 }); await cdp.send("Profiler.start"); }
  await click("Nouvelle partie");
  const t0 = await now();
  marks.push(["click Nouvelle partie", t0]);
  await click("Partie normale");
  await p.waitForSelector(".ng-go:not([disabled])", { timeout: 120000 });
  await mark("small map drawn");
  await p.click(".ng-go");
  await mark("go");
  await p.waitForSelector(".zm-skip", { timeout: 120000 });
  await p.click(".zm-skip");
  await mark("hero chosen (skip)");
  const bar: string[] = [];
  const watch = setInterval(() => p.evaluate(() => { const g = globalThis as any; const w = g.__w3d?.world.progress(); return `${Math.round(performance.now())} ${g.__w3d?.mode} ${w?.ready}/${w?.total} busy${w?.busy}`; }).then((s: string) => bar.push(s)).catch(() => {}), 500);
  await p.waitForFunction("globalThis.__jeu?.session && globalThis.__w3d.mode === 'player'", { timeout: 150000, polling: 100 });
  await mark("player mode");
  const pos = () => p.evaluate("JSON.stringify(globalThis.__w3d.player.pos)");
  const before = await pos();
  await p.keyboard.down("ArrowUp"); await p.keyboard.down("ArrowRight");
  const end = performance.now() + 60000;
  while (await pos() === before && performance.now() < end) await wait(50);
  await p.keyboard.up("ArrowUp"); await p.keyboard.up("ArrowRight");
  await mark("first move");
  await wait(6000);
  // the painted ground and walls come later: wait for the two big programs to be in use (two links of each)
  await p.waitForFunction("globalThis.__prog.filter((x) => x[5] > 80000).length >= 4", { timeout: 30000, polling: 500 }).catch(() => console.log("paint not seen"));
  await wait(2000);
  clearInterval(watch);
  if (profile) {
    const { profile: prof } = await cdp.send("Profiler.stop");
    Deno.writeTextFileSync(out + "/cpu.json", JSON.stringify(prof));
  }
  const long: [number, number][] = await p.evaluate("globalThis.__long");
  for (const [n, t] of marks) console.log(n.padEnd(24), Math.round(t - t0), "ms");
  const after = long.filter(([s]) => s + 1 >= t0);
  console.log("longest freeze", Math.round(Math.max(0, ...after.map((l) => l[1]))), "ms; over 300:", JSON.stringify(after.filter((l) => l[1] > 300).map(([s, d]) => [Math.round(s - t0), Math.round(d)])));
  console.log(bar.filter((_, i) => i % 3 === 0).map((s) => { const [t, ...r] = s.split(" "); return `${Math.round(Number(t) - t0)} ${r.join(" ")}`; }).join(" | "));
  const prog: any[] = await p.evaluate("globalThis.__prog");
  console.log("programs", prog.length, "total wait", prog.reduce((a, x) => a + x[1], 0), "ms");
  for (const x of prog) if (x[1] > 300 || x[5] > 80000) console.log(Math.round(x[0] - t0), x.slice(1).join(" "));
  // the sources of the slow programs, for `shader.ts`
  const src: [string, string][] = await p.evaluate("globalThis.__src");
  if (visit === "first") src.forEach(([v, f], i) => { Deno.writeTextFileSync(`${out}/prog${i}.vert`, v); Deno.writeTextFileSync(`${out}/prog${i}.frag`, f); });
  await p.screenshot({ path: `${out}/start-${visit}.png` });
  await p.close();
  }
} finally {
  await b.close();
}
