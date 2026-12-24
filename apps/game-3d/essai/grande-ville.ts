/**
 * Performance of a big town (300, 600, 900 buildings; 300 and 1000 citizens; age 8): the time of one step of the
 * rules (in Deno) and the time of one frame (in Edge, on the player build: `deno task build:player` first).
 * Only measures; prints one table. The scene is fixed (same new game, same town), the loading and the shader
 * compiling are left out of the frame figures (they are counted apart: "load s", "worst load", "programs").
 * deno run -A --config <worktree>/deno.json grande-ville.ts <port> [300x300,900x1000] [profile]
 */
import { unpack } from "../../../libs/web/gameUi/pack.ts";
import { checkRules } from "@iso-engine/game/rules.ts";
import { parse, serialize } from "@iso-engine/game/save.ts";
import { reduce } from "@iso-engine/game/state.ts";
import type { Citizen, GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { launch, wait } from "./lib.ts";
import { PROBE, summary } from "./probe.ts";

const port = Number(Deno.args[0] ?? 8111);
const AGE = 8;
const SIZES = (Deno.args[1] ?? "300x300,600x1000,900x1000,300x1000,600x300,900x300").split(",").map((x) => x.split("x").map(Number) as [number, number]);
const STEPS = 100, DT = 0.05, SAMPLE = 8000;
/** A picture of each town, when SHOT names where (without the ".png"). */
const SHOT = Deno.env.get("SHOT");

const { rules, problems } = checkRules(JSON.parse(await readGameText()));
if (!rules) throw new Error(problems.join("; "));

/** A town added to the game `base`: streets every 4 tiles, buildings of every age beside them, citizens at home. */
function town(base: GameState, rules: Rules, buildings: number, citizens: number): GameState {
  const s = structuredClone(base);
  s.age = AGE;
  const kinds = rules.builds.filter((b) => b.age <= AGE && !b.salvage && !b.stages);
  const homes = kinds.filter((b) => b.role === "home" || b.role === "house");
  const at = { x: Math.round(s.player?.x ?? 0), y: Math.round(s.player?.y ?? 0) };
  const perRow = Math.ceil(Math.sqrt(buildings * 2)); // a building every 3 tiles, a row every 4
  const left = at.x - Math.floor((perRow * 3) / 2), top = at.y - Math.floor((Math.ceil(buildings / perRow) * 4) / 2);
  let id = s.nextId;
  const huts: Placed[] = [];
  for (let i = 0; i < buildings; i++) {
    const x = left + (i % perRow) * 3, y = top + Math.floor(i / perRow) * 4;
    const def = i % 3 === 0 ? homes[i % homes.length] : kinds[i % kinds.length];
    const cells = [{ x, y }, { x: x + 1, y }, { x, y: y + 1 }, { x: x + 1, y: y + 1 }];
    const p: Placed = { id: id++, build: def.id, x, y, r: 0, cells, progress: 1, built: true, store: [], input: [], worker: null, supply: null };
    s.placed.push(p);
    if (i % 3 === 0) huts.push(p);
    for (let dx = -1; dx <= 1; dx++) s.paths[`${x + dx},${y + 2}`] = "earth";
    if (i % perRow === 0) for (let dy = 0; dy < 4; dy++) s.paths[`${x - 1},${y + dy}`] = "earth";
  }
  for (let i = 0; i < citizens; i++) {
    const home = huts[i % huts.length];
    const c: Citizen = { id: id++, name: `H${i}`, home: home.id, job: null, depot: null, phase: "idle", x: home.x, y: home.y + 2, carry: null, route: [], leg: 0, timer: 0, why: null };
    s.citizens.push(c);
  }
  s.nextId = id;
  return s;
}

/** Where the processor time went: its own time and with what it calls. */
function printProfile(profile: any): void {
  const byId = new Map<number, any>(profile.nodes.map((n: any) => [n.id, n])), parent = new Map<number, number>();
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const self = new Map<string, number>(), total = new Map<string, number>();
  const name = (f: any) => `${f.functionName || "(anon)"} ${f.url.split("/").pop()}:${f.lineNumber}`;
  profile.samples.forEach((id: number, i: number) => {
    const d = (profile.timeDeltas[i] ?? 0) / 1000, own = name(byId.get(id).callFrame), seen = new Set<string>();
    self.set(own, (self.get(own) ?? 0) + d);
    for (let n: number | undefined = id; n; n = parent.get(n)) seen.add(name(byId.get(n).callFrame));
    for (const k of seen) total.set(k, (total.get(k) ?? 0) + d);
  });
  const top = (m: Map<string, number>, n: number) => [...m].sort((a, c) => c[1] - a[1]).slice(0, n).map(([k, v]) => `   ${Math.round(v)} ms ${k}`).join("\n");
  console.log("self\n" + top(self, 18) + "\ntotal\n" + top(total, 30));
}

const DIST = new URL("../../../dist-player/", import.meta.url);
const TYPES: Record<string, string> = { html: "text/html; charset=utf-8", js: "text/javascript", css: "text/css", json: "application/json" };
const server = Deno.serve({ hostname: "127.0.0.1", port, onListen: () => {} }, async (req) => {
  const file = new URL(req.url).pathname.slice(1) || "index.html";
  try {
    return new Response(await Deno.readFile(new URL(file, DIST)), { headers: { "content-type": TYPES[file.split(".").pop()!] ?? "application/octet-stream" } });
  } catch {
    return new Response("", { status: 404 });
  }
});

const b = await launch();
const rows: Record<string, unknown>[] = [];
try {
  const world = JSON.parse(await Deno.readTextFile(new URL("data/world.json", DIST)));
  const key = `zeoiso-partie-bois-vallee-${JSON.parse(world.configs["bois-vallee"]["world"]).seed}-1`;
  const open = async (save: string | null) => {
    const context = await b.createBrowserContext();
    const p = await context.newPage();
    await p.setViewport({ width: 1280, height: 720 });
    await p.evaluateOnNewDocument(PROBE);
    p.on("pageerror", (e: any) => console.log("PAGE ERROR", e.message));
    if (save) await p.evaluateOnNewDocument((k: string, v: string) => localStorage.setItem(k, v), key, save);
    await p.goto(`http://127.0.0.1:${port}/?direct`, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => document.documentElement.classList.contains("jeu-pret") && !!document.querySelector("[class^=jeu-]"), { timeout: 120000, polling: 500 });
    await wait(3000);
    return { p, context };
  };
  // the game of a new player, as the page saves it when it is left
  const first = await open(null);
  const saved = await first.p.evaluate((k: string) => (dispatchEvent(new Event("pagehide")), localStorage.getItem(k)), key);
  if (!saved) throw new Error(`no save under ${key}`);
  const base = parse(unpack(saved) ?? saved).state!;
  await first.context.close();

  for (const [buildings, citizens] of SIZES) {
    // the engine alone: a few seconds for the citizens to take their posts, then the steps
    let s = town(base, rules, buildings, citizens);
    for (let i = 0; i < 6; i++) s = reduce(s, { type: "tick", dt: 1 }, rules).state;
    const busy = s.citizens.filter((c) => c.job !== null).length;
    let t = performance.now();
    let worst = 0;
    for (let i = 0; i < STEPS; i++) {
      const at = performance.now();
      s = reduce(s, { type: "tick", dt: DT }, rules).state;
      worst = Math.max(worst, performance.now() - at);
    }
    const step = (performance.now() - t) / STEPS;
    const row: Record<string, unknown> = { buildings, citizens, busy, "step ms": step.toFixed(2), "step worst": worst.toFixed(0) };
    rows.push(row);
    console.log("step", JSON.stringify(row));
    // the page
    try {
      t = performance.now();
      const { p, context } = await open(serialize(s));
      const stored = await p.evaluate((k: string) => (dispatchEvent(new Event("pagehide")), localStorage.getItem(k)!), key);
      const shown = JSON.parse(unpack(stored) ?? stored);
      // the warm-up ends when no shader has been made and no long stop has happened for 4 seconds (60 s at most)
      await p.waitForFunction(() => {
        const P = (window as any).__probe, now = performance.now(), last = P.long.at(-1);
        if (P.seen !== P.links) P.seen = P.links, P.linkAt = now;
        return now - P.linkAt > 4000 && (!last || now - last[0] - last[1] > 1000);
      }, { timeout: 60000, polling: 500 }).catch(() => console.log("warm-up: still busy after 60 s"));
      const load = await p.evaluate(() => {
        const P = (window as any).__probe;
        const out = { at: performance.now(), links: P.links, linkMs: P.linkMs, worst: Math.max(0, ...P.long.map((l: number[]) => l[1])), gpu: P.gpu };
        P.frames.length = 0;
        P.long.length = 0;
        return out;
      });
      row["load s"] = ((performance.now() - t) / 1000).toFixed(1);
      row["worst load"] = load.worst.toFixed(0);
      const cdp = Deno.args[2] ? await p.createCDPSession() : null;
      if (cdp) await cdp.send("Profiler.enable"), await cdp.send("Profiler.start");
      await wait(SAMPLE);
      if (cdp) printProfile((await cdp.send("Profiler.stop") as any).profile);
      const out = await p.evaluate(() => ({ frames: (window as any).__probe.frames, links: (window as any).__probe.links, ratio: document.querySelector("canvas")!.width / 1280 }));
      row.shown = parse(JSON.stringify(shown)).state?.placed.length ?? "?";
      Object.assign(row, summary(out.frames), { "programs": out.links, "late programs": out.links - load.links, "compile ms": load.linkMs.toFixed(0), "pixel ratio": out.ratio.toFixed(2) });
      console.log("gpu", load.gpu);
      console.log("frame", JSON.stringify(row));
      if (SHOT) await p.screenshot({ path: `${SHOT}-${buildings}.png` });
      await context.close();
    } catch (e) {
      row["frame ms (median)"] = `failed: ${(e as Error).message.slice(0, 60)}`;
      console.log("frame", JSON.stringify(row));
    }
  }
} finally {
  console.table(rows);
  await b.close();
  await server.shutdown();
}
