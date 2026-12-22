/**
 * The player aboard and a boat link, in the real game.
 *   deno run -A --no-lock bateau-bord.ts <port> <shots folder>
 * Board at a shore, sail, reload while aboard, land; then a link between the camp and a town on the river.
 * The wood, the town and the research are put straight into the state; boarding, sailing, landing and the
 * link itself go through the game.
 */
import { checker, launch, wait } from "./lib.ts";

const [port = "8117", out = "."] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const { check, fail, finish } = checker("bateau");
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  p.on("pageerror", (e: any) => (console.log("ERREUR PAGE", e.message), fail()));
  await p.evaluateOnNewDocument(() => localStorage.setItem("zeoiso-tuto", "1"));
  const open = async () => {
    await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
    await p.waitForFunction(() => (globalThis as any).__jeu?.session && !(globalThis as any).__w3d.world.progress().busy, { timeout: 90000 });
    await wait(7000);
  };
  const run = <T = any>(code: string) => p.evaluate((code: string) => new Function("w", "g", code)((globalThis as any).__w3d, (globalThis as any).__jeu), code) as Promise<T>;
  await open();

  // the camp's shore: a dry tile next to wide water
  const shore = await run(`const c = w.player.pos, wet = (x, z) => w.world.wetTile(x, z);
    let best = null;
    for (let x = Math.round(c.x) - 60; x <= c.x + 60; x++) for (let z = Math.round(c.z) - 60; z <= c.z + 60; z++) {
      const g = w.world.groundAt(x, z);
      if (!g?.dry) continue;
      const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => [1, 2, 3, 4, 5].every((k) => wet(x + a * k, z + b * k)));
      const d = Math.hypot(x - c.x, z - c.z);
      if (side && (!best || d < best.d)) best = { x, z, d, side };
    }
    return best;`);
  check("a shore is near the camp", !!shore, shore);
  await run(`const s = g.session.state; s.inventory.slots.push({ id: "wood", n: 20 }); w.player.spawn(${shore.x}, ${shore.z});`);
  await wait(2500);
  await p.keyboard.press("KeyV");
  await wait(1500);
  const state = () => run(`const s = g.session.state, q = w.player.pos; return { sail: s.sail, x: q.x, z: q.z, wet: w.world.wetTile(Math.round(q.x), Math.round(q.z)), dry: !!w.world.groundAt(q.x, q.z)?.dry, boat: !!w.player.boat };`);
  const on = await state();
  check("boarding with V", on.sail?.aboard === "radeau" && on.wet, on);
  await p.screenshot({ path: `${out}/bord.png` as any });
  // sail away from the shore with the arrows
  const [a, c] = shore.side, key = a > 0 ? "ArrowRight" : a < 0 ? "ArrowLeft" : c > 0 ? "ArrowDown" : "ArrowUp";
  await p.keyboard.down(key);
  await wait(1500);
  await p.screenshot({ path: `${out}/navigue.png` as any });
  await p.keyboard.up(key);
  const far = await state();
  check("sailing moves over water only", Math.hypot(far.x - on.x, far.z - on.z) > 1 && far.wet, far);

  await run(`g.session.save();`);
  await wait(500);
  await open();
  await wait(3000);
  const back = await state();
  check("reloaded aboard, on the water, where it was", back.sail?.aboard === "radeau" && back.boat && back.wet && Math.hypot(back.x - far.x, back.z - far.z) < 2, back);
  await p.screenshot({ path: `${out}/recharge.png` as any });

  // back to the shore and ashore
  const home = key === "ArrowRight" ? "ArrowLeft" : key === "ArrowLeft" ? "ArrowRight" : key === "ArrowDown" ? "ArrowUp" : "ArrowDown";
  await p.keyboard.down(home);
  await wait(3000);
  await p.keyboard.up(home);
  await p.keyboard.press("KeyV");
  await wait(2000);
  const off = await state();
  check("landing with V", off.sail?.aboard === null && off.dry && !off.boat, off);

  // a link: a town far along the river, the research, the planks
  const link = await run(`const s = g.session.state, rules = g.rules, c = s.home ?? s.world.arrival;
    s.age = Math.max(s.age, 4); s.unlocks.push("pont_pierre", "villes");
    s.inventory.slots.push({ id: "plank", n: 60 });
    let town = null;
    for (let r = 70; r >= 25 && !town; r -= 3) for (let t = 0; t < 6.3 && !town; t += 0.1) {
      const x = Math.round(c.x + Math.cos(t) * r), y = Math.round(c.y + Math.sin(t) * r);
      if (!w.world.wetTile(x, y)) continue;
      s.towns = [{ id: 1, name: "Aval", biome: rules.biomes.find((b) => !b.home).id, x, y, level: 2, stock: [], grows: [], acc: 0 }];
      const events = g.session.dispatch({ type: "link", a: 0, b: 1, kind: "boat", item: "wood" });
      if (!events.some((e) => e.type === "refused")) town = { x, y, r, camp: c };
    }
    return town;`);
  check("a boat link between the camp and a town on the water", !!link, link);
  await wait(3000);
  const drawn = () => run(`return w.movers.group.children.filter((m) => /^(voilier|peniche)$/.test(m.name)).reduce((n, m) => n + m.count, 0);`);
  check("its boats are drawn", await drawn() > 0, await drawn());
  const where = () => run(`const m = w.movers.group.children.find((m) => /^(voilier|peniche)$/.test(m.name)), a = m.instanceMatrix.array; return { x: a[12], z: a[14], wet: w.world.wetTile(Math.round(a[12] - 0.5), Math.round(a[14] - 0.5)) };`);
  const first = await where();
  await wait(9000);
  const then = await where();
  check("a boat moves on the water", Math.hypot(then.x - first.x, then.z - first.z) > 0.5 && first.wet && then.wet, { first, then });
  await run(`w.leave(); w.__boat = w.movers.group.children.find((m) => /^(voilier|peniche)$/.test(m.name));`);
  await wait(2000);
  await run(`const a = w.__boat.instanceMatrix.array; w.controls.target.set(a[12], a[13], a[14]); w.camera.position.set(a[12], a[13] + 14, a[14] + 10); w.controls.update();`);
  await wait(6000);
  await p.screenshot({ path: `${out}/liaison.png` as any });
} finally {
  await b.close();
}
finish();
