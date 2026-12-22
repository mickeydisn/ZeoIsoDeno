/**
 * Pictures of a town the robot built by playing (a kept game, *.json.gz of apps/game-rules/tests/checkpoints/):
 * the usual zoom in its middle, wider, wider still. The robot plays on a map of its own: the town is moved to the
 * arrival place of the real one, so a building may stand on a slope or in water. The light server must run (serveur.ts).
 *   deno run -A --no-lock town.ts <port> <kept game> <folder of the pictures>
 */
import { gunzipSync } from "node:zlib";
import { launch, wait } from "./lib.ts";
const [port, file, out] = Deno.args, base = `http://127.0.0.1:${port}/game-3d/?direct`;
const kept = JSON.parse(new TextDecoder().decode(gunzipSync(Deno.readFileSync(file))));
const save = typeof kept.save === "string" ? JSON.parse(kept.save) : kept.save, state = save.state ?? save;
const mid = (k: "x" | "y") => state.placed.map((p: { x: number; y: number }) => p[k]).sort((a: number, b: number) => a - b)[state.placed.length >> 1];
const at = { x: mid("x"), y: mid("y") };
console.log("age", state.age, "buildings", state.placed.length, "citizens", state.citizens.length, "middle", at);
const b = await launch();
try {
  const first = await b.newPage();
  await first.goto(base, { waitUntil: "domcontentloaded" });
  await first.waitForFunction(() => (globalThis as any).__jeu?.session, { timeout: 60000 });
  const real = await first.evaluate(() => {
    dispatchEvent(new Event("pagehide"));
    const k = Object.keys(localStorage).find((k) => k.startsWith("zeoiso-partie") && k.endsWith("-1"))!;
    return { key: k, state: JSON.parse(localStorage.getItem(k)!) };
  });
  console.log("real map", JSON.stringify(real.state.world), real.state.player, Object.keys(state).join(" "));
  const dx = Math.round(real.state.player.x) - at.x, dy = Math.round(real.state.player.y) - at.y;
  const move = <T extends { x: number; y: number }>(p: T): T => ({ ...p, x: p.x + dx, y: p.y + dy });
  Object.assign(state, {
    world: real.state.world,
    seed: real.state.seed,
    player: real.state.player,
    seen_areas: real.state.seen_areas,
    placed: state.placed.map((p: any) => ({ ...move(p), cells: p.cells.map(move) })),
    paths: Object.fromEntries(Object.entries(state.paths).map(([k, v]) => [k.split(",").map((n, i) => Number(n) + (i ? dy : dx)).join(","), v])),
    citizens: state.citizens.map((c: any) => ({ ...move(c), route: [], leg: 0, phase: "idle", job: null, depot: null, carry: null, timer: 0 })),
  });
  await first.close();
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (x: any) => console.log("RATE page", x.message));
  await p.evaluateOnNewDocument((k: string, v: string) => (localStorage.setItem(k, v), localStorage.setItem("zeoiso-tuto", "1")), real.key, JSON.stringify(save));
  await p.goto(base, { waitUntil: "domcontentloaded" });
  await p.waitForFunction((n: number) => (globalThis as any).__jeu?.session?.state.placed.length >= n, { timeout: 90000, polling: 500 }, state.placed.length);
  await p.addStyleTag({ content: ".jeu-hud, [class*=tip], .satellite-button { visibility: hidden }" });
  await p.evaluate(() => { // noon
    const s = (globalThis as any).__jeu.session.state;
    s.time = Math.ceil(s.time / 1440) * 1440 + 180;
  });
  for (const [name, dist] of [["near", 0], ["wide", 34], ["town", 62]] as const) {
    if (dist) await p.evaluate((d: number) => ((globalThis as any).__w3d.player.top.distance = d), dist);
    await wait(name === "near" ? 14000 : 9000);
    await p.screenshot({ path: `${out}/${name}.png` as any });
    console.log("OK", name, await p.evaluate(() => (globalThis as any).__jeu.works.shown.size), "drawn");
  }
} finally {
  await b.close();
}
