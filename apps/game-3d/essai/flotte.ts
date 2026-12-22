/**
 * Pictures of the fleet on real water, in the game's light.
 *   deno run -A --no-lock flotte.ts <port> <shots folder>
 * Looks for the widest water near the camp, puts the boats there under way, and shoots by day and by night.
 */
import { launch, wait } from "./lib.ts";

const [port = "8117", out = "."] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (e: any) => console.log("ERREUR PAGE", e.message));
  p.on("console", (m: any) => m.type() === "error" && console.log("CONSOLE", m.text().slice(0, 300)));
  await p.evaluateOnNewDocument(() => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1")));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && !(globalThis as any).__w3d.world.progress().busy, { timeout: 90000 });
  await wait(6000);
  const run = (code: string) => p.evaluate((code: string) => new Function("w", code)((globalThis as any).__w3d), code);
  // the widest water within reach: the point farthest from any land (rings of samples)
  const spot = await run(`const c = w.player.pos;
    const wet = (x, z) => { const g = w.world.groundAt(x, z); return !!g && !g.dry; };
    let best = null;
    for (let dx = -90; dx <= 90; dx += 3) for (let dz = -90; dz <= 90; dz += 3) {
      const x = Math.round(c.x + dx), z = Math.round(c.z + dz);
      if (!wet(x, z)) continue;
      let r = 1;
      while (r < 9 && Array.from({ length: 16 }, (_, i) => i * Math.PI / 8).every((a) => wet(x + Math.cos(a) * r, z + Math.sin(a) * r))) r++;
      if (!best || r > best.r || (r === best.r && Math.hypot(dx, dz) < best.d)) best = { x, z, r, d: Math.hypot(dx, dz), y: w.world.groundAt(x, z).y };
    }
    w.__spot = best; return best;`) as any;
  console.log("water", spot);
  if (!spot) throw new Error("no water near the camp");
  await run(`w.leave(); const set = w.movers.set.bind(w.movers); w.movers.set = () => {};
    const s = w.__spot; w.__boats = []; const start = performance.now() / 1000;
    const tick = () => {
      const time = performance.now() / 1000;
      set(w.__boats.map((q, i) => {
        const points = [{ x: s.x + q[1] - 6, z: s.z + q[2], y: s.y }, { x: s.x + q[1] + 6, z: s.z + q[2], y: s.y }];
        return { id: i + 1, look: q[0], points, t: 0.5 + Math.sin((time - start) * 0.02) * 0.05, load: q[3] ?? null, cargo: q[4] };
      }), time);
      requestAnimationFrame(tick);
    };
    tick();`);
  const view = (dist: number) => run(`const s = w.__spot; w.controls.target.set(s.x, s.y, s.z); w.camera.position.set(s.x, s.y + ${dist} * 0.82, s.z + ${dist} * 0.57); w.controls.update();`);
  const scene = async (name: string, boats: unknown, dist: number, hour: number) => {
    await run(`w.__boats = ${JSON.stringify(boats)}; (w.__clock ??= w.setClock).call(w, ${hour}, 1); w.setClock = () => {};`);
    await view(dist);
    await wait(5000);
    await p.screenshot({ path: `${out}/${name}.png` as any });
    console.log("shot", name);
  };
  const three = [["radeau", -3.8, 1.2, 0x8c6640, "logs"], ["voilier", 0, -0.6, 0xc3ae86, "sacks"], ["vapeur", 4.4, 1.6, 0x3b3835, "lumps"]];
  await scene("trois-jour", three, 12, 13);
  await scene("trois-nuit", three, 12, 23);
  const all = [
    ["radeau", -4.6, -2.2, 0x8c6640, "logs"], ["pirogue", -1.6, -2.4], ["barque_peche", 1.3, -2.3, 0x85603c, "casks"], ["voilier", 5, -2.1, 0xc3ae86, "sacks"],
    ["peniche", -3.6, 1.6, 0x9a9488, "lumps"], ["vapeur", 0.8, 1.8, 0x3b3835, "lumps"], ["cargo", 5.6, 1.6, 0xa98a58, "crates"],
  ];
  await scene("flotte-jour", all, 15.5, 13);
  await scene("flotte-nuit", all, 15.5, 23);
} finally {
  await b.close();
}
