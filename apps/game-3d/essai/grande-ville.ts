/**
 * Performance of a big town (300, 600, 900 buildings; 300 and 1000 citizens; age 8): the time of one step of the
 * rules (in Deno) and the time of one frame (in Edge, on the player build: `deno task build:player` first).
 * Only measures; prints one table.
 * deno run -A --config <worktree>/deno.json grande-ville.ts <port>
 */
import { checkRules } from "@iso-engine/game/rules.ts";
import { parse, serialize } from "@iso-engine/game/save.ts";
import { reduce } from "@iso-engine/game/state.ts";
import type { Citizen, GameState, Placed, Rules } from "@iso-engine/game/types.ts";
import { readGameText } from "../../../libs/server/rules/gameRules.ts";
import { launch, wait } from "./lib.ts";

const port = Number(Deno.args[0] ?? 8111);
const AGE = 8;
const SIZES: [number, number][] = [[300, 300], [300, 1000], [600, 300], [600, 1000], [900, 300], [900, 1000]];
const STEPS = 100, DT = 0.05;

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
  const base = parse(saved).state!;
  await first.context.close();

  for (const [buildings, citizens] of SIZES) {
    // the engine alone: a few seconds for the citizens to take their posts, then the steps
    let s = town(base, rules, buildings, citizens);
    for (let i = 0; i < 6; i++) s = reduce(s, { type: "tick", dt: 1 }, rules).state;
    const busy = s.citizens.filter((c) => c.job !== null).length;
    let t = performance.now();
    for (let i = 0; i < STEPS; i++) s = reduce(s, { type: "tick", dt: DT }, rules).state;
    const step = (performance.now() - t) / STEPS;
    const row: Record<string, unknown> = { buildings, citizens, busy, "step ms": step.toFixed(2) };
    rows.push(row);
    console.log("step", JSON.stringify(row));
    // the page
    try {
      t = performance.now();
      const { p, context } = await open(serialize(s));
      const shown = await p.evaluate((k: string) => (dispatchEvent(new Event("pagehide")), JSON.parse(localStorage.getItem(k)!)), key);
      const frames = await p.evaluate(() => new Promise<number[]>((done) => {
        const out: number[] = [];
        let last = performance.now();
        const start = last;
        const f = (now: number) => {
          out.push(now - last);
          last = now;
          if (now - start > 5000 && out.length > 5) done(out);
          else requestAnimationFrame(f);
        };
        requestAnimationFrame(f);
      }));
      frames.sort((a, b) => a - b);
      row.shown = parse(JSON.stringify(shown)).state?.placed.length ?? "?";
      row["frame ms (median)"] = frames[Math.floor(frames.length / 2)].toFixed(1);
      row["frame ms (95 %)"] = frames[Math.floor(frames.length * 0.95)].toFixed(1);
      console.log("frame", JSON.stringify(row));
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
