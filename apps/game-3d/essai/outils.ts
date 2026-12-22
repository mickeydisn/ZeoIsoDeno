/**
 * Browser trial of the tools and paths: a new game, a tool made and lit in the belt, gravel laid,
 * then upgraded to flagstone, and a goal pinned from the production panel.
 * deno run -A --no-lock outils.ts <port> <shots folder>     (server of serveur.ts)
 */
import { checker, launch, wait } from "./lib.ts";

const [port, out] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const c = checker();
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  p.on("pageerror", (e: any) => (c.fail(), console.log("PAGE ERROR", e.message)));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && (globalThis as any).__w3d.player.view === "top", { timeout: 120000, polling: 500 });
  await wait(2500);
  const run = (a: unknown) => p.evaluate((a: any) => (globalThis as any).__jeu.session.dispatch(a).map((e: any) => `${e.type} ${e.code ?? ""}`), a);
  const state = () => p.evaluate(() => JSON.parse(JSON.stringify((globalThis as any).__jeu.session.state)));
  await p.evaluate(() => {
    const s = (globalThis as any).__jeu.session.state;
    s.age = 4;
    for (const [id, n] of [["wood", 40], ["stone", 40], ["rope", 10], ["cutstone", 20]] as const) s.inventory.slots.push({ id, n });
  });
  // a slab next to the player, built at once
  const slab = await p.evaluate(() => {
    const jeu = (globalThis as any).__jeu, at = jeu.session.state.player;
    for (let r = 2; r < 7; r++) {
      for (let dx = -r; dx <= r; dx++) {
        const x = Math.round(at.x) + dx, y = Math.round(at.y) + r;
        const piece = jeu.place({ type: "place", build: "slab", x, y, r: 0, cells: [{ x, y }] });
        if (piece) {
          const s = jeu.session.state.placed.find((q: any) => q.id === piece.id);
          s.built = true;
          s.progress = 1;
          return true;
        }
      }
    }
    return false;
  });
  c.check("a slab stands near the player", slab);
  console.log(await run({ type: "craft", recipe: "axe", n: 1 }), await run({ type: "craft", recipe: "hammer", n: 1 }), await run({ type: "craft", recipe: "gravel", n: 4 }));
  await p.waitForFunction(() => (globalThis as any).__jeu.session.state.queue.length === 0, { timeout: 60000, polling: 500 });
  let s = await state();
  c.check("axe and hammer made", s.tools.includes("axe") && s.tools.includes("hammer"), s.tools);
  await wait(500);
  c.check("the tools show in the action bar", await p.evaluate(() => document.querySelectorAll(".jeu-hotbar .belt .tool").length) >= 2);
  const me = s.player!;
  const tiles = Array.from({ length: 8 }, (_, i) => ({ x: Math.round(me.x) - 4 + i, y: Math.round(me.y) - 2 }));
  console.log(await run({ type: "path", tiles, on: true, kind: "gravel" }));
  s = await state();
  const laid = Object.values(s.paths).filter((v) => v === "gravel").length;
  c.check("gravel is laid", laid > 3, laid);
  await wait(2500);
  await p.screenshot({ path: `${out}/1-gravel.png` as any });
  console.log(await run({ type: "path", tiles: tiles.slice(0, 4), on: true, kind: "flagstone" }));
  s = await state();
  const better = Object.values(s.paths).filter((v) => v === "flagstone").length;
  c.check("part of it upgraded to flagstone", better > 0, better);
  await wait(2500);
  await p.screenshot({ path: `${out}/2-flagstone.png` as any });
  await p.keyboard.press("KeyP");
  await wait(1500);
  await p.evaluate(() => (document.querySelector('.jeu-flows tr[data-item="gravel"], .jeu-flows tr[data-item]') as HTMLElement)?.click());
  await p.keyboard.press("KeyP");
  await wait(1500);
  c.check("a goal is pinned", /\/ \d+/.test(await p.evaluate(() => document.querySelector(".jeu-pinned")?.textContent ?? "")));
  await p.screenshot({ path: `${out}/3-pinned.png` as any });
} finally {
  await b.close();
}
c.finish();
