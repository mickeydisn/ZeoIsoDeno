/**
 * Late pictures of a saved game on its own land, in headless Chrome, and what ran in each of them.
 * Command: deno run -A --no-lock --no-check --config deno.json agent-tools/display-speed/lag.ts <out> <save.json> <light|extra|empty> <walk|still> [tag]
 * Output: <out>/<look>-<mode>-<tag>.json (late pictures with each thread's work, GC, messages) and a summary. One run, about 100 s.
 * STUB=<name> cuts a suspected cause out of the served page (not the sources), to see what is left without it.
 * "empty": a page with a bare worker canvas, the noise of the computer. NOTRACE=1: gaps only, without the cost of the trace.
 */
import { fromFileUrl } from "jsr:@std/path@1";
import type { KeyInput } from "npm:puppeteer-core@23";
import { launchBrowser, wait } from "../browser-trials/browser.ts";
const ROOT = fromFileUrl(new URL("../..", import.meta.url));
const [out, save, look, mode, tag = "1"] = Deno.args;
if (!mode) throw new Error("usage: lag.ts <out> <save.json> <light|extra|empty> <walk|still> [tag]");
Deno.mkdirSync(out, { recursive: true });
const NOTRACE = !!Deno.env.get("NOTRACE"), SECONDS = Number(Deno.env.get("SECONDS") ?? (mode === "walk" ? 60 : 30));
const l = Deno.listen({ hostname: "127.0.0.1", port: 0 }), port = (l.addr as Deno.NetAddr).port;
l.close();
const server = new Deno.Command(Deno.execPath(), { cwd: ROOT, args: ["run", "-A", "--no-lock", "--no-check", "--config", "deno.json", "agent-tools/browser-trials/serveur.ts", ROOT, String(port)], stdout: "null", stderr: "null" }).spawn();
addEventListener("unload", () => { try { server.kill(); } catch { /* gone */ } });
for (let i = 0; ; i++) {
  if (await fetch(`http://127.0.0.1:${port}/game-iso2/`).then((r) => r.body?.cancel().then(() => r.ok), () => false)) break;
  if (i > 80) throw new Error("the server did not start");
  await wait(500);
}
const browser = await launchBrowser({ timeout: 120000, gpu: true, protocolTimeout: 240000 } as any);
const kill = setTimeout(() => { console.log("TIMEOUT"); browser.close(); Deno.exit(1); }, 280000);
const page = await browser.newPage(), errors: string[] = [];
await page.setViewport({ width: 1728, height: 1000, deviceScaleFactor: 2 });
page.on("pageerror", (e: any) => errors.push(String(e.stack ?? e.message).slice(0, 300)));

// each stub: a function of the bundle answers at once
const STUBS: Record<string, [RegExp, string][]> = { led: [[/LED_STEPS = [\d.]+/, "LED_STEPS = 1.1"], [/LED_MS = [\d.]+/, "LED_MS = 18"]], spot: [[/\n(\s+)spotOf\(item, s, rules, view\) \{/, "\n$1spotOf(item, s, rules, view) {\n return null;"]] };
const stub = Deno.env.get("STUB"), bundle: Record<string, string> = {};
await page.setRequestInterception(true);
page.on("request", async (r: any) => {
  const u = new URL(r.url());
  if (!u.pathname.endsWith("/js/play/main.ts") && !u.pathname.endsWith("/sceneWorker.ts")) return r.continue();
  let body = await (await fetch(r.url())).text();
  bundle[u.pathname] = [...new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(body)))].slice(0, 4).map((x) => x.toString(16).padStart(2, "0")).join("");
  for (const [from, to] of stub && u.pathname.endsWith(stub === "led" ? "sceneWorker.ts" : "main.ts") ? STUBS[stub] : []) {
    if (!from.test(body)) console.log("STUB not found", stub);
    body = body.replace(from, to);
  }
  r.respond({ status: 200, contentType: "text/javascript", headers: { "Cross-Origin-Embedder-Policy": "require-corp", "Cross-Origin-Opener-Policy": "same-origin" }, body });
});
let code = "";
if (look !== "empty") {
  const file = JSON.parse(Deno.readTextFileSync(save)), kept = file.save ?? file.content.save;
  const text = typeof kept === "string" ? kept : JSON.stringify(kept);
  const id = JSON.parse(text).world.id as string;
  code = id.replace(/^bois-vallee-/, "");
  await page.evaluateOnNewDocument((id: string, code: string, text: string, look: string) => {
    if (!sessionStorage.getItem("lag")) {
      sessionStorage.setItem("lag", "1");
      localStorage.clear();
      localStorage.setItem(`iso2.zeoiso-partie-${id}-1`, text);
      localStorage.setItem("iso2.zeoiso-carte-bois-vallee", code);
      localStorage.setItem("iso2.zeoiso-cartes-bois-vallee", JSON.stringify([code]));
      localStorage.setItem("iso2.zeoiso-definition", look);
      localStorage.setItem("iso2.zeoiso-effets", JSON.stringify({ on: false }));
    }
    const W = Worker, g = globalThis as any;
    g.__msg = []; g.__drawn = [];
    g.Worker = class extends W {
      constructor(...a: any[]) {
        super(...(a as [any]));
        const of = String(a[0]).split("/").pop()!.replace(".ts", "");
        (this as any).of = of;
        this.addEventListener("message", (e: any) => {
          const t = performance.now(), m = e.data, took = performance.now() - t; // the first read unpacks the copy
          if (of === "sceneWorker" && m?.action === "drawn") g.__drawn.push([t, m.x, m.y]);
          if (took > 1) g.__msg.push([t, "from " + of, m?.action ?? "", took, JSON.stringify(m, (_k, v) => ArrayBuffer.isView(v) ? v.byteLength : v)?.length ?? 0]);
        });
      }
      override postMessage(m: any, ...r: any[]) {
        const t = performance.now();
        super.postMessage(m, ...(r as [any]));
        const took = performance.now() - t;
        if (took > 1) g.__msg.push([t, "to " + (this as any).of, m?.action ?? Object.keys(m ?? {}).join(), took, JSON.stringify(m, (_k, v) => ArrayBuffer.isView(v) ? v.byteLength : v)?.length ?? 0]);
      }
    };
  }, id, code, text, look);
  await page.goto(`http://127.0.0.1:${port}/game-iso2/`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction("document.body.dataset.ready === '1'", { timeout: 90000 });
  const clicked = await page.evaluate(() => {
    const b = [...document.querySelectorAll("button")].find((b) => b.textContent!.trim().startsWith("Continuer"));
    b?.click();
    return b?.textContent ?? [...document.querySelectorAll("button")].map((b) => b.textContent!.trim()).join("|");
  });
  console.log("click:", clicked);
  await page.waitForFunction("__iso.scene.mode === 'player'", { timeout: 90000 });
  // loading is over when no sheet is left to read and the worker draws
  await wait(20000);
  const where = await page.evaluate(() => {
    const g = globalThis as any, s = g.__iso.scene, st = g.__jeu.session.state, c = st.placed.flatMap((q: any) => q.cells);
    const x = c.reduce((a: number, q: any) => a + q.x, 0) / c.length, y = c.reduce((a: number, q: any) => a + q.y, 0) / c.length;
    s.walk.place(x, y);
    const real = s.walk.ground;
    s.walk.ground = { level: real.level, wet: () => false, solids: () => ({ discs: [], boxes: [] }) };
    const gl = new OffscreenCanvas(1, 1).getContext("webgl2")!, info = gl.getExtension("WEBGL_debug_renderer_info")!;
    return { centre: [Math.round(x), Math.round(y)], placed: st.placed.length, citizens: st.citizens.length, time: st.time, gpu: gl.getParameter(info.UNMASKED_RENDERER_WEBGL), effects: g.__iso.effects.on, zoom: g.__iso.client.camera.view.zoom, dialogs: [...document.querySelectorAll("[data-dialog]")].filter((d: any) => d.offsetWidth).map((d: any) => d.dataset.dialog), canvas: [document.querySelector("canvas")!.clientWidth, document.querySelector("canvas")!.clientHeight] };
  });
  console.log(JSON.stringify(where));
  await wait(12000);
  await page.screenshot({ path: `${out}/shot-${look}-${mode}.png` });
  await wait(2000);
} else {
  await page.goto(`http://127.0.0.1:${port}/favicon.ico`).catch(() => {});
  await page.goto(`http://127.0.0.1:${port}/game-iso2/nothing-here`).catch(() => {});
  await page.evaluate(() => {
    document.body.innerHTML = "<canvas style='width:1728px;height:1000px'></canvas>";
    const g = globalThis as any;
    g.__msg = []; g.__drawn = [];
    const src = "let c,x=0;onmessage=(e)=>{c=e.data.getContext('webgl2');const f=()=>{c.clearColor((x++%60)/60,0,0,1);c.clear(c.COLOR_BUFFER_BIT);postMessage(1);requestAnimationFrame(f)};f()}";
    const w = new Worker(URL.createObjectURL(new Blob([src], { type: "text/javascript" })));
    w.onmessage = () => g.__drawn.push(performance.now());
    const off = document.querySelector("canvas")!.transferControlToOffscreen();
    w.postMessage(off, [off]);
    const step = () => requestAnimationFrame(step);
    step();
  });
  await wait(3000);
}

const cdp = await browser.target().createCDPSession(), all: any[] = [];
cdp.on("Tracing.dataCollected", (e: any) => { for (const x of e.value) all.push(x); });
if (!NOTRACE) await cdp.send("Tracing.start", { transferMode: "ReportEvents", traceConfig: { recordMode: "recordAsMuchAsPossible", traceBufferSizeInKb: 1500000, includedCategories: ["toplevel", "devtools.timeline", "disabled-by-default-devtools.timeline", "v8", "v8.execute", "blink.user_timing", "gpu", "disabled-by-default-v8.gc", "disabled-by-default-v8.cpu_profiler"], excludedCategories: ["*"] } } as any);
const sync = await page.evaluate(() => { (globalThis as any).__drawn.length = 0, (globalThis as any).__msg.length = 0; performance.mark("lag-sync"); return performance.now(); });
const track: any[] = [];
const state = () => page.evaluate(() => { const g = globalThis as any; return g.__iso ? [performance.now(), g.__iso.scene.walk.pos.x, g.__iso.scene.walk.pos.y, g.__jeu.session.state.time] : null; });
if (mode === "walk" && look !== "empty") {
  // up, down, left, right, round the middle of the city
  const legs: [KeyInput, number][] = [["KeyW", 1], ["KeyS", 2], ["KeyW", 1], ["KeyA", 1], ["KeyD", 2], ["KeyA", 1]];
  await page.keyboard.down("ShiftLeft");
  track.push(await state());
  for (const [key, n] of legs) {
    await page.keyboard.down(key);
    await wait(SECONDS * 1000 * n / 8);
    await page.keyboard.up(key);
    track.push([...(await state())!, key]);
  }
  await page.keyboard.up("ShiftLeft");
} else {
  track.push(await state());
  await wait(SECONDS * 1000);
  track.push(await state());
}
const { msg, drawn } = await page.evaluate(() => ({ msg: (globalThis as any).__msg, drawn: (globalThis as any).__drawn }));
if (!NOTRACE) {
  const done = new Promise((r) => cdp.once("Tracing.tracingComplete", r));
  await cdp.send("Tracing.end");
  await done;
}

const gapsOf = (t: number[]) => t.slice(1).map((x, i) => x - t[i]);
const stat = (g: number[]) => { const s = [...g].sort((a, b) => a - b), q = (k: number) => +(s[Math.floor(s.length * k)] ?? 0).toFixed(1); return { n: g.length, p50: q(.5), p95: q(.95), p99: q(.99), max: +(s.at(-1) ?? 0).toFixed(1), over20: g.filter((x) => x > 20).length, over33: g.filter((x) => x > 34).length, over50: g.filter((x) => x > 50).length }; };
// how even the camera goes from one picture to the next, in tiles: stopped, about double, and going back
function stepsOf(d: any[]) {
  const v = d.slice(1).map((x, i) => [x[1] - d[i][1], x[2] - d[i][2]]), long = v.map(([x, y]) => Math.hypot(x, y));
  const usual = [...long].filter((n) => n > 1e-4).sort((a, b) => a - b), mid = usual[usual.length >> 1] ?? 0;
  return { n: long.length, stopped: long.filter((n) => n < mid * 0.3).length, double: long.filter((n) => n > mid * 1.7).length, back: v.filter(([x, y], i) => i && long[i] > mid * 0.3 && long[i - 1] > mid * 0.3 && x * v[i - 1][0] + y * v[i - 1][1] < -0.5 * long[i] * long[i - 1]).length };
}
const result: any = { look, mode, tag, code, track, msg, arrived: stat(gapsOf(drawn.map((d: any) => d[0] ?? d))), steps: stepsOf(drawn) };

if (!NOTRACE) {
  const names = new Map<string, string>(), procs = new Map<number, string>();
  for (const e of all) {
    if (e.name === "thread_name") names.set(e.pid + ":" + e.tid, e.args.name);
    if (e.name === "process_name") procs.set(e.pid, e.args.name);
  }
  const t0 = all.find((e) => e.name === "lag-sync")?.ts;
  const by = new Map<string, any[]>();
  for (const e of all) if (e.ph === "X" && e.dur !== undefined) { const k = e.pid + ":" + e.tid; (by.get(k) ?? by.set(k, []).get(k)!).push(e); }
  for (const ev of by.values()) ev.sort((a, b) => a.ts - b.ts || b.dur - a.dur);
  // the profile of each thread, its bundled lines named by the source file
  const profs = new Map<string, any>();
  for (const e of all) if (e.name === "Profile" || e.name === "ProfileChunk") {
    const k = e.pid + ":" + e.id;
    const P = profs.get(k) ?? profs.set(k, { nodes: new Map(), s: [], t: 0, tid: "" }).get(k);
    if (e.name === "Profile") P.t = e.args.data.startTime, P.tid = e.pid + ":" + e.tid;
    else {
      for (const n of e.args.data.cpuProfile?.nodes ?? []) P.nodes.set(n.id, n);
      const sa = e.args.data.cpuProfile?.samples ?? [], td = e.args.data.timeDeltas ?? [];
      sa.forEach((x: number, i: number) => { P.t += td[i]; P.s.push([P.t, x, td[i]]); });
    }
  }
  const files = new Map<string, Promise<{ file: string; line: number }[]>>();
  const fileMap = (url: string) => files.get(url) ?? files.set(url, fetch(url).then((r) => r.text()).then((t) => { let file = "", from = 0; return t.split("\n").map((s, i) => { const m = s.match(/^\/\/ (\S+\.ts)$/); if (m) file = m[1].replace(/^(\.\.\/)+/, ""), from = i; return { file, line: i - from }; }); })).get(url)!;
  const profOf = new Map<string, any>();
  for (const P of profs.values()) {
    const urls = new Set<string>([...P.nodes.values()].map((n: any) => n.callFrame.url).filter((u: string) => u?.startsWith("http")));
    const maps = new Map<string, any>();
    for (const u of urls) maps.set(u, await fileMap(u));
    P.label = (n: any) => { const f = n.callFrame, at = maps.get(f.url)?.[f.lineNumber]; return f.functionName + (at ? "@" + at.file.split("/").slice(-2).join("/") + "+" + at.line : f.url ? "@" + f.url.split("/").pop() + ":" + f.lineNumber : ""); };
    P.script = [...urls].map((u) => u.split("/").pop()).join();
    if (!profOf.has(P.tid) || profOf.get(P.tid).s.length < P.s.length) profOf.set(P.tid, P);
  }
  let drawPid = 0;
  const kindOf = (k: string) => {
    const n = names.get(k) ?? k, P = profOf.get(k), pid = Number(k.split(":")[0]);
    if (/GPU/i.test(procs.get(pid) ?? "")) return "gpu:" + n;
    if (n === "CrRendererMain") return !drawPid || pid === drawPid ? "page" : "other page";
    if (/Worker/.test(n)) return "worker:" + (P?.script || "?");
    return n;
  };
  // the pictures of the drawing worker: its frames
  let drawThread = "", frames: any[] = [];
  for (const [k, ev] of by) { const f = ev.filter((e) => /RequestAnimationFrame|FireAnimationFrame/.test(e.name) && /Worker/.test(names.get(k) ?? "")); if (f.length > frames.length) frames = f, drawThread = k; }
  drawPid = Number(drawThread.split(":")[0]);
  console.log("draw thread", kindOf(drawThread), "frames", frames.length, "t0", !!t0);
  const starts = frames.map((e) => e.ts).filter((t) => t >= t0);
  const gaps = gapsOf(starts).map((g) => g / 1000);
  result.frames = stat(gaps);
  result.spent = stat(frames.filter((e) => e.ts >= t0).map((e) => e.dur / 1000));
  const threads = [...by].map(([k, ev]) => ({ k, ev, kind: kindOf(k) })).filter((t) => t.kind === "page" || t.kind.startsWith("worker") || /CrGpuMain|VizCompositor/.test(t.kind));
  const look1 = (a: number, b: number) => {
    const o: any = {};
    for (const t of threads) {
      let busy = 0, end = a, gc = 0, gcEnd = a;
      const long: [string, number][] = [];
      for (const e of t.ev) {
        if (e.ts >= b) break;
        if (e.ts + e.dur <= a) continue;
        const from = Math.max(e.ts, a), to = Math.min(e.ts + e.dur, b);
        if (to > end) busy += to - Math.max(from, end), end = to;
        if (/GC|Scavenge|MarkCompact|Mark-Compact/i.test(e.name) && to > gcEnd) gc += to - Math.max(from, gcEnd), gcEnd = to;
        if (e.dur > 2000 && !/RunTask|ThreadController|ThreadPool|MessageLoop|SequenceManager/.test(e.name)) long.push([e.name, +((to - from) / 1000).toFixed(1)]);
      }
      if (busy < 500) continue;
      const P = profOf.get(t.k), self = new Map<string, number>(), tot = new Map<string, number>();
      if (P) for (const [ts, id, d] of P.s) {
        if (ts < a || ts > b) continue;
        const seen = new Set<string>();
        let first = true;
        for (let n = P.nodes.get(id); n; n = P.nodes.get(n.parent)) {
          const k = P.label(n);
          if (first) self.set(k, (self.get(k) ?? 0) + d), first = false;
          if (!seen.has(k)) seen.add(k), tot.set(k, (tot.get(k) ?? 0) + d);
        }
      }
      const top = (m: Map<string, number>, n: number) => [...m].filter(([k, v]) => v > 700 && !/^\((idle|root|program)\)/.test(k)).sort((x, y) => y[1] - x[1]).slice(0, n).map(([k, v]) => [k, +(v / 1000).toFixed(1)]);
      o[t.kind + (o[t.kind] ? " " + t.k : "")] = { busy: +(busy / 1000).toFixed(1), gc: +(gc / 1000).toFixed(1), events: long.sort((x, y) => y[1] - x[1]).slice(0, 8), self: top(self, 10), total: top(tot, 40) };
    }
    return o;
  };
  const limit = mode === "walk" ? 20 : 38;
  result.limit = limit;
  result.late = starts.slice(1).map((t, i) => ({ at: +((t - t0) / 1e6).toFixed(3), gap: +((t - starts[i]) / 1000).toFixed(1), a: starts[i], b: t })).filter((x) => x.gap > limit).map(({ a, b, ...x }) => ({ ...x, threads: look1(a, b) }));
  // the whole run: what each thread did
  result.whole = look1(t0, starts.at(-1));
  result.gc = threads.map((t) => [t.kind, t.ev.filter((e) => /^(MinorGC|MajorGC)$/.test(e.name) && e.ts >= t0).map((e) => +(e.dur / 1000).toFixed(1))]).filter(([, g]) => (g as number[]).length).map(([k, g]: any) => [k, g.length, Math.max(...g)]);
  const pageT = threads.find((t) => t.kind === "page");
  result.pageTasks = stat((pageT?.ev ?? []).filter((e) => e.name === "RunTask" || e.name === "ThreadControllerImpl::RunTask").filter((e) => e.ts >= t0).map((e) => e.dur / 1000));
}
result.bundle = bundle, result.stub = stub;
result.errors = errors.slice(0, 5);
const name = `${out}/${look}-${mode}-${stub ? "no-" + stub + "-" : ""}${tag}${NOTRACE ? "-notrace" : ""}.json`;
Deno.writeTextFileSync(name, JSON.stringify(result));
console.log(name, "\n arrived", JSON.stringify(result.arrived), "\n frames ", JSON.stringify(result.frames), "\n spent  ", JSON.stringify(result.spent), "\n gc", JSON.stringify(result.gc), "\n msgs", result.msg.length, "\n track", JSON.stringify(track.map((t: any) => t && [Math.round(t[1]), Math.round(t[2]), Math.round(t[3]), t[4]])), errors.length ? "\n " + errors[0] : "");
clearTimeout(kill);
await browser.close();
Deno.exit(0);
