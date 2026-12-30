/**
 * Walks in a saved game in headless Chrome or Edge and logs each view sent and picture drawn, with the work of each thread.
 * Command: deno run -A --no-lock --no-check agent-tools/display-speed/walk.ts <out folder> look:effects(on|off):fps:zoom ...
 * Output: figures on screen and log-<case>.json in the folder (read by stutter.py; pictures of FLICK=1 by flicker.py).
 *
 * SAVE=<.json.gz> (else a kept game of AGE=age7, to be made again), SECONDS, SHOT, STILL, FLICK, NOTRACE, KEEP, OFF=<dx expr>,
 * PORT (else a free one). HACK=<name> patches the drawing worker by matching its bundled text: it says so when the code moved.
 */
import { fromFileUrl } from "jsr:@std/path@1";
import { launchBrowser, wait } from "../browser-trials/browser.ts";
import { Player } from "../browser-trials/player.ts";
const ROOT = fromFileUrl(new URL("../..", import.meta.url));
const [out, ...cases] = Deno.args, AGE = Deno.env.get("AGE") ?? "age7", SAVE = Deno.env.get("SAVE");
if (!out || !cases.length) throw new Error("usage: walk.ts <out folder> look:effects:fps:zoom ...");
Deno.mkdirSync(out, { recursive: true });
Deno.chdir(ROOT);
const freePort = () => {
  const l = Deno.listen({ hostname: "127.0.0.1", port: 0 }), n = (l.addr as Deno.NetAddr).port;
  l.close();
  return n;
};
// the server has its own process: the measure does not share its event loop
const port = Number(Deno.env.get("PORT") ?? freePort()), proxy = freePort();
const server = new Deno.Command(Deno.execPath(), { args: ["run", "-A", "--no-lock", "--no-check", "--config", "deno.json", "agent-tools/browser-trials/serveur.ts", ROOT, String(port)], stdout: "null", stderr: "null" }).spawn();
const stopServer = () => {
  try {
    server.kill();
  } catch { /* already gone */ }
};
addEventListener("unload", stopServer);
for (let i = 0; ; i++) {
  if (await fetch(`http://127.0.0.1:${port}/game-iso2/`).then((r) => r.body?.cancel().then(() => r.ok), () => false)) break;
  if (i > 80) throw new Error("the server did not start");
  await wait(500);
}
const base = `http://127.0.0.1:${Deno.env.get("HACK") ? proxy : port}`;
const HACK: Record<string, [string, string][]> = {
    mem: [["sheetMB: Math.round(", "parts: [this.sheets.bytes, this.sheets.cellBytes, ...[...this.sprites.atlas.shelves.values()].flatMap((s) => [s.level, s.pages.length]), this.labels.bytes, this.sheets.cells.size, [...this.sheets.cells.values()].filter((c) => c.shared).length, [...this.sheets.cells.values()].filter((c) => this.sprites.atlas.shelf.slots.has(c)).length, this.ground.bytes, this.still.bytes, [...(this.ground.store.pictures).values()].map((p) => p.scale + ':' + Math.round(p.canvas.width * p.canvas.height * 4 / 1e6 * 10) / 10 + (p.used < this.ground.frame - 1 ? 'x' : '')).join(' ')].map((v) => typeof v === 'number' && v > 1e5 ? Math.round(v / 1e6) + 'M' : v), sheetMB: Math.round("]],
    who: [["zoom: this.view.zoom, turn: this.turn },", "zoom: this.view.zoom, turn: this.turn, w: (() => { const f = this.sprites.feet; if (!f) return null; const z = screen.zoom, X = screen.x(f.x - .5, f.y - .5), Y = screen.y(f.x - .5, f.y - .5, f.z), g = this.sprites.slip?.body; return [(Math.round(X) + (g ? g.dx : 0) - cx) / per, (Math.round(Y) + (g ? g.dy : 0) - cy) / per, performance.now()]; })() },"]],
    noslip: [["= this.window && !this.bare ? this.slip ??=", "= 0 ? this.slip ??="]],
    r15: [["const [w, h, ratio] = this.wanted;", "let [w, h, ratio] = this.wanted; ratio = Math.min(ratio, 1.5);"]],
    r17: [["const [w, h, ratio] = this.wanted;", "let [w, h, ratio] = this.wanted; ratio = Math.min(ratio, 1.7);"]],
    noclock: [["if (!ext)\n      return;\n    if (asked2)", "return;\n    if (asked2)"]],
    noupload: [["      this.uploadPictures(o, night);", "      if (!((this.upped = (this.upped ?? 0) + 1) > 5)) this.uploadPictures(o, night);"]],
    subimage: [["  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, from);", "  if (to.w === from.width && to.h === from.height) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, from); else to.w = from.width, to.h = from.height, gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, from);"]],
    noback: [["to.drawImage(pass.canvas, 0, 0);", "to.drawImage(scene.canvas, 0, 0);"]],
    nopass: [["pass.draw({ ...drawn", "(() => {})({ ...drawn"]],
    detail1: [["detail: this.governor.detail, half", "detail: 1, half"]],
    detail0: [["detail: this.governor.detail, half", "detail: 0, half"]],
    addonly: [["this.final.draw(half2 ? this.change", "if (this.donce) 0; else this.donce = 1, this.final.draw(half2 ? this.change"]],
  };
const hack = Deno.env.get("HACK");
if (hack) Deno.serve({ port: proxy, hostname: "127.0.0.1", onListen() {} }, async (q) => { const u = new URL(q.url); const a = await fetch(`http://127.0.0.1:${port}${u.pathname}${u.search}`, { method: q.method, headers: q.headers, body: q.body, redirect: "manual" });
  if (!u.pathname.includes("sceneWorker")) return a; let t = await a.text(); for (const [x, y] of HACK[hack]) { const n = t.split(x).length - 1; if (n !== 1) console.log("HACK", hack, "trouve", n); t = t.replace(x, y); }
  const h = new Headers(a.headers); h.delete("content-length"); h.delete("etag"); return new Response(t, { headers: h }); });
const KNOWN = new Set<string>(); for (const f of Deno.readDirSync("iso-config/game-rules")) if (f.name.endsWith(".json")) for (const b of JSON.parse(Deno.readTextFileSync("iso-config/game-rules/" + f.name)).builds ?? []) KNOWN.add(b.id);
const browser = await launchBrowser({ timeout: 60000, gpu: true });
const kill = setTimeout(() => { console.log("TIMEOUT"); browser.close(); Deno.exit(1); }, 30000 + 12000 * cases.length);
// one page at a time: they would slow one another
for (const c of cases) { const [def, fx, fps, zoom] = c.split(":"); try {
  const ctx = await browser.createBrowserContext(), page = await ctx.newPage(), errors: string[] = [];
  await page.setViewport({ width: 1728, height: 1000, deviceScaleFactor: 2 });
  page.on("pageerror", (e: any) => errors.push(String(e.stack ?? e.message).slice(0, 300)));
  page.on("console", (m: any) => /^W /.test(m.text()) && console.log("   ", m.text().slice(0, 300))); page.on("response", (r: any) => r.status() >= 400 && (console.log("   ", r.status(), r.url()), r.status() === 500 && (browser.close(), Deno.exit(1))));
  await page.evaluateOnNewDocument((d: string) => { const get = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return k.endsWith("zeoiso-definition") ? d : get.call(this, k); };
    const W = Worker, g = globalThis as any; g.__log = []; g.__stats = []; g.__workers = [];
    g.Worker = class extends W { constructor(...a: any[]) { super(...(a as [any])); (this as any).of = String(a[0]); g.__workers.push(this);  this.addEventListener("error", (e: any) => console.log("W ERROR " + a[0] + " " + e.message)); this.addEventListener("message", (e: any) => { const m = e.data; if (m?.action === "failed") console.log("W FAILED " + m.message); if (m?.action === "drawn") g.__log.push(["d", performance.now(), m.x, m.y, m.w]); if (m?.action === "effects") (g.__told ??= []).push([Math.round(performance.now() / 100) / 10, m.on, m.detail]); if (m?.action === "stats") g.__stats.push(m); }); }
      override postMessage(m: any, ...r: any[]) { if (m?.action === "view") { const b = g.__iso?.scene?.walk?.pos; g.__log.push(["v", performance.now(), m.x, m.y, m.z, m.zoom, b?.x, b?.y]); } return super.postMessage(m, ...(r as [any])); } }; }, def);
  await page.setRequestInterception(true);
  page.on("request", async (r: any) => { if (!r.url().endsWith("/js/play/main.ts")) return r.continue(); const keep = `${out}/page.js`; let body = ""; try { body = await Deno.readTextFile(keep); } catch { const a = await fetch(r.url()); if (!a.ok) { console.log("page cassee"); browser.close(); Deno.exit(1); } body = (await a.text()).replaceAll("screen.clock(", "screen.clock?.("); await Deno.writeTextFile(keep, body); } r.respond({ status: 200, contentType: "text/javascript", body }); });
  const p = new Player(page, browser, out, `${base}/game-iso2/`, errors);
  await p.open(); await wait(500);
  await p.importGame(SAVE ?? `apps/game-rules/tests/checkpoints/${AGE}.json.gz`, (g: any) => { g.placed = g.placed.filter((q: any) => KNOWN.has(q.build)); }); await wait(3000);
  await p.ask(`(() => { const s = __iso.scene, c = __jeu.session.state.placed.flatMap((q) => q.cells), x = c.reduce((a,q)=>a+q.x,0)/c.length, y = c.reduce((a,q)=>a+q.y,0)/c.length; ${SAVE ? `s.walk.place(s.walk.pos.x + ${Deno.env.get("OFF") ?? "-14, s.walk.pos.y - 14"})` : "s.walk.place(x - 24, y - 24)"}; const real = s.walk.ground; s.walk.ground = { level: () => 0, wet: () => false, solids: (...a) => (real.solids(...a), { discs: [], boxes: [] }) };
    __iso.effects.set({ on: ${fx === "on"}, strength: "normal" }); __iso.stage.apply({ fps: ${fps}, textScale: 1 }); __iso.client.camera.zoomTo(${zoom}); })()`);
  await wait(3500);
  if (Deno.env.get("FLICK")) { await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]); await p.ask("(document.querySelectorAll('button').forEach((b) => b.textContent.trim() === '×1' && 0), window.__p0 = [__iso.scene.walk.pos.x, __iso.scene.walk.pos.y], 0)"); await page.keyboard.press("Space"); await wait(1500);
    for (let i = 0; i < 6; i++) { if (i > 1) await p.ask(`__iso.scene.walk.place(__p0[0] + ${(i - 1) * 0.37}, __p0[1] + ${(i - 1) * 0.11})`); await wait(900); const v = await p.ask("__log.filter((l) => l[0] === 'v').at(-1)"); console.log("vue", i, JSON.stringify(v.slice(2, 6))); await page.screenshot({ path: `${out}/fl-${c.replaceAll(":", "-")}-${i}.png` }); } await ctx.close(); continue; }
  if (Deno.env.get("STILL")) { await p.ask(`__iso.effects.set({ on: true, strength: "normal" })`); await wait(1500); await page.screenshot({ path: `${out}/still-${Deno.env.get("STILL")}.png` }); await ctx.close(); continue; }
  await p.ask("(__stats.length = 0, __workers.filter((w) => w.of.includes('sceneWorker')).forEach((w) => w.postMessage({ action: 'stats', on: true })))");
  const cdp = await browser.target().createCDPSession(), all: any[] = []; cdp.on("Tracing.dataCollected", (e: any) => { for (const x of e.value) all.push(x); });
  const T = Number(Deno.env.get("SECONDS") ?? 8);
  if (!Deno.env.get("NOTRACE")) await cdp.send("Tracing.start", { transferMode: "ReportEvents", traceConfig: { recordMode: "recordAsMuchAsPossible", includedCategories: ["toplevel", "devtools.timeline", "v8", "disabled-by-default-devtools.timeline", "cc", "viz", "gpu", "blink", "disabled-by-default-v8.gc", "disabled-by-default-v8.cpu_profiler"], excludedCategories: ["*"] } });
  const heap = "performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : 0";
  const h0 = await p.ask(heap); await p.ask("(__log.length = 0, void (__iso.stage.spent.worst = 0))");
  await page.keyboard.down("ShiftLeft"); await page.keyboard.down("KeyW"); await wait(T * 1000);
  if (Deno.env.get("SHOT")) await page.screenshot({ path: `${out}/shot-${c.replaceAll(":", "-")}.png` }); const log = await p.ask("__log"), st = await p.ask("__stats"), at = await p.ask("[__iso.scene.walk.pos.x, __iso.scene.walk.pos.y].map(Math.round)");
  await page.keyboard.up("KeyW"); await page.keyboard.up("ShiftLeft");
  if (!Deno.env.get("NOTRACE")) { const done = new Promise((r) => cdp.once("Tracing.tracingComplete", r)); await cdp.send("Tracing.end"); await done; }
  await Deno.writeTextFile(`${out}/log-${c.replaceAll(":", "-")}.json`, JSON.stringify(log));
  const d = log.filter((x: any) => x[0] === "d").slice(3), g = d.slice(1).map((x: any, i: number) => x[1] - d[i][1]), q = (k: number) => [...g].sort((a: number, b: number) => a - b)[Math.floor(g.length * k)];
  console.log("##", c, "| images", (d.length / T).toFixed(0) + "/s p50", q(.5)?.toFixed(1), "p95", q(.95)?.toFixed(1), "p99", q(.99)?.toFixed(1), "max", Math.max(...g).toFixed(0), "| >25ms:", g.filter((x: number) => x > 25).length, "| arrive en", at, "| memoire page", h0, "->", await p.ask(heap));
  const last = st.at(-2); if (last?.parts) console.log("PARTS", JSON.stringify(last.parts)); if (last) console.log("   ", JSON.stringify(last));
  console.log("    images/s", st.map((x: any) => x.fps).join(" "), "| effets ms", st.map((x: any) => x.effects).join(" "), "| detail", JSON.stringify(await p.ask("[Math.round(performance.now()/100)/10, window.__told]")));
  console.log("    attente pire/s", st.map((x: any) => x.worst).join(" "), "| sols refaits/s", st.map((x: any) => x.baked).join(" "));
  // what each thread did
  const names = new Map<string, string>(); for (const e of all) if (e.name === "thread_name") names.set(e.pid + ":" + e.tid, e.args.name); const t0 = all.reduce((a: number, e: any) => e.ts > 0 && e.ph === "X" ? Math.min(a, e.ts) : a, Infinity);
  const by = new Map<string, any[]>(); for (const e of all) if (e.ph === "X" && e.dur) { const k = e.pid + ":" + e.tid; (by.get(k) ?? by.set(k, []).get(k)!).push(e); }
  const rows = [...by].map(([k, ev]) => { ev.sort((a, b) => a.ts - b.ts || b.dur - a.dur); let end = 0, busy = 0; const top: any[] = []; for (const e of ev) if (e.ts >= end) end = e.ts + e.dur, busy += e.dur, top.push(e); return { k, ev, busy, top }; }).filter((r) => r.busy > T * 5000).sort((a, b) => b.busy - a.busy);
  for (const r of rows.slice(0, 4)) { const long = r.top.filter((e) => e.dur > 14000).sort((a, b) => b.dur - a.dur);
    const sum = new Map<string, number>(); for (const e of r.ev) sum.set(e.name, (sum.get(e.name) ?? 0) + e.dur);
    console.log(`  [${names.get(r.k) ?? r.k}] occupe ${(r.busy / T / 10000).toFixed(0)}% | longs ${long.length}: ${long.slice(0, 6).map((e) => `${((e.ts - t0) / 1e6).toFixed(1)}s ${(e.dur / 1000).toFixed(0)}ms`).join(", ")}`);
    console.log("      ", [...sum].sort((a, b) => b[1] - a[1]).slice(0, 13).map(([n, v]) => `${n}=${(v / T / 1000).toFixed(1)}`).join(" "));
    if (0) for (const L of long.slice(0, 2)) { const m = new Map<string, number>(); for (const e of r.ev) if (e !== L && e.ts >= L.ts && e.ts + e.dur <= L.ts + L.dur + 1) { const n = e.name + (e.args?.data?.functionName ? ":" + e.args.data.functionName : ""); m.set(n, (m.get(n) ?? 0) + e.dur); } console.log("       long", (L.dur / 1000).toFixed(0) + "ms:", [...m].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([n, v]) => `${n}=${(v / 1000).toFixed(1)}`).join(" ")); } }
  // JS functions of the worst pictures, one by one
  const files = new Map<string, string[]>(); for (const u of ["js/play/main.ts", "sceneWorker.ts"]) { let f = ""; files.set(u, (await (await fetch(`${base}/game-iso2/${u}`)).text()).split("\n").map((l) => { const m = l.match(/^\/\/ (\S+\.ts)$/); if (m) f = m[1].split("/").pop()!; return f; })); }
  const profs = new Map<string, any>();
  for (const e of all) if (e.name === "Profile" || e.name === "ProfileChunk") { const k = e.pid + ":" + e.id, P = profs.get(k) ?? profs.set(k, { nodes: new Map(), s: [], t: 0, tid: "" }).get(k); if (e.name === "Profile") P.t = e.args.data.startTime, P.tid = e.pid + ":" + e.tid; else { for (const n of e.args.data.cpuProfile?.nodes ?? []) P.nodes.set(n.id, n); const sa = e.args.data.cpuProfile?.samples ?? [], td = e.args.data.timeDeltas ?? []; sa.forEach((x: number, i: number) => { P.t += td[i]; P.s.push([P.t, x, td[i]]); }); } }
  for (const P of profs.values()) { const row = rows.find((r) => r.k === P.tid); if (!row) continue; const nodes = [...P.nodes.values()], url = nodes.some((n: any) => n.callFrame.url?.endsWith("/sceneWorker.ts")) ? "sceneWorker.ts" : nodes.some((n: any) => n.callFrame.url?.endsWith("play/main.ts")) ? "js/play/main.ts" : ""; if (!url) continue; const file = files.get(url)!;
    const tell = (a: number, b: number, n: number) => { const self = new Map<string, number>(), tot = new Map<string, number>(); for (const [t, id, d] of P.s) { if (t < a || t > b) continue; const seen = new Set(); let first = true; for (let n = P.nodes.get(id); n; n = P.nodes.get(n.parent)) { const f = n.callFrame, k = f.functionName + (f.lineNumber >= 0 ? "@" + file[f.lineNumber] + ":" + f.lineNumber : ""); if (first) self.set(k, (self.get(k) ?? 0) + d), first = false; if (!seen.has(k)) seen.add(k), tot.set(k, (tot.get(k) ?? 0) + d); } }
      const s = (m: Map<string, number>, k: number) => [...m].filter(([n, v]) => v > 300 && !/^.?(idle|root|program)|@(drawLoop|sceneWorker)/.test(n)).sort((a, b) => b[1] - a[1]).slice(0, k).map(([n, v]) => `${n}=${(v / 1000).toFixed(1)}`).join(" "); return "SELF " + s(self, n) + "\n          TOTAL " + s(tot, n + 10); };
    console.log("  ==", url, "toute la course:", tell(0, Infinity, 22));
    const evs = row.ev.filter((e) => e.name === (url === "sceneWorker.ts" ? "WorkerAnimationFrameProvider::RequestAnimationFrame" : "ProxyMain::BeginMainFrame") && e.ts > t0 + 3e5), ds = evs.map((e) => e.dur / 1000).sort((a, b) => a - b);
    console.log("     images:", evs.length, "p50", ds[Math.floor(ds.length * .5)]?.toFixed(1), "p95", ds[Math.floor(ds.length * .95)]?.toFixed(1), "p99", ds[Math.floor(ds.length * .99)]?.toFixed(1), "| >8ms:", ds.filter((x) => x > 8).length);
    for (const e of evs.sort((a, b) => b.dur - a.dur).slice(0, 5)) console.log("     *", ((e.ts - t0) / 1e6).toFixed(1) + "s", (e.dur / 1000).toFixed(1) + "ms", tell(e.ts, e.ts + e.dur, 7)); }
  if (Deno.env.get("KEEP")) await Deno.writeTextFile(`${out}/trace-${c.replaceAll(":", "-")}.json`, all.map((e) => JSON.stringify(e)).join("\n"));
  if (errors.length) console.log(errors.slice(0, 2));
  await ctx.close();
} catch (e) { console.log(c, "STOPPED", String(e).slice(0, 300)); } }
clearTimeout(kill); await browser.close(); Deno.exit(0);
