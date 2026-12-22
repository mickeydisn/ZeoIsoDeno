/**
 * The new things of the 3D world, on pictures to look at: weather, night lights,
 * vehicles and belts, fog of war, the view from the sky, the rocket's launch.
 * deno run -A --config <worktree>/deno.json monde.ts <port> <shots folder> world|launch   (two parts, each under 4 minutes)
 */
import { checker, launch, wait } from "./lib.ts";

const [port = "8109", out = "."] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const { check, fail, finish } = checker("monde");
const part = Deno.args[2] ?? "all";
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  p.on("pageerror", (e: any) => (console.log("ERREUR PAGE", e.message), fail()));
  p.on("console", (m: any) => m.type() === "error" && console.log("CONSOLE", m.text().slice(0, 200)));
  await p.evaluateOnNewDocument(() => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1")));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && !(globalThis as any).__w3d.world.progress().busy, { timeout: 90000 });
  await wait(6000);
  const run = (code: string) => p.evaluate((code: string) => new Function("w", code)((globalThis as any).__w3d), code);
  const shot = async (name: string, ms = 4000) => {
    await wait(ms);
    await p.screenshot({ path: `${out}/${name}.png` as any });
  };
  // the game's own feed would write over what the trial sets
  await p.evaluate(() => ((globalThis as any).__jeu.network.update = () => {}));
  if (part !== "launch") {
  // vehicles, belts, rails and wires round the player
  await run(`const c = w.player.pos;
    const at = (dx, dz) => ({ x: c.x + dx, z: c.z + dz, y: w.world.groundAt(c.x + dx, c.z + dz)?.y ?? c.y });
    const line = (z) => [at(-5, z), at(-1, z), at(2, z), at(5, z + 1)];
    w.belts.set([{ kind: "belt", points: line(2) }, { kind: "rail", points: line(-2) }, { kind: "wire", points: [at(-5, -4), at(-1, -4), at(3, -4)] }]);
    w.movers.set(["charrette", "locomotive", "wagon", "robot_porteur", "peniche", "avion"].map((look, i) => ({ id: i, look, points: line(i < 3 ? -2 : 4), t: (i % 3) / 3 + 0.1, load: i % 2 ? 0x8a5a2b : 0xbfa24a })));
    w.setLights([{ x: c.x - 3, y: c.y, z: c.z, radius: 3 }, { x: c.x + 3, y: c.y, z: c.z + 1, radius: 2 }]);`);
  await shot("movers");
  for (const kind of ["rain", "snow", "fog"]) {
    await run(`w.setWeather("${kind}", 1);`);
    await shot(`weather-${kind}`, 5000);
  }
  await run(`w.setWeather("clear"); w.setClock(23, 1); w.__clock = w.setClock; w.setClock = () => {};`);
  await shot("night");
  await run(`w.__clock.call(w, 13, 1); const c = w.player.pos; w.setFogOfWar((x, y) => Math.hypot(x - c.x, y - c.z) < 90);`);
  await p.keyboard.press("KeyG");
  await shot("sky-fog");
  check("the key goes to the view from the sky", await run("return w.mode") === "satellite", await run("return w.mode"));
  await p.keyboard.press("Escape");
  await wait(2500);
  check("Escape comes back", await run("return w.mode") === "player", await run("return w.mode"));
  await run(`w.setFogOfWar(null); w.leave();`);
  await wait(3000);
  // water: the free view over the nearest shore
  await run(`const t = w.player.pos; let best = null;
    for (let r = 4; r < 90 && !best; r += 3) for (let a = 0; a < 6.3 && !best; a += 0.3) {
      const x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r, g = w.world.groundAt(x, z);
      if (g && !g.dry) best = { x, z, y: g.y };
    }
    w.__shore = best; if (best) { w.controls.target.set(best.x, best.y, best.z); w.camera.position.set(best.x + 9, best.y + 9, best.z + 9); }`);
  await shot("water");
  }
  if (part !== "world") {
  // the rocket leaves a real pad, in a small town
  await run(`w.play();`);
  await wait(4000);
  await p.evaluate(() => {
    const g = globalThis as any, s = g.__jeu.session.state, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
    const add = (id: number, build: string, x: number, y: number, side: number) => s.placed.push({ id, build, x, y, r: 0, cells: Array.from({ length: side * side }, (_, i) => ({ x: x + i % side, y: y + Math.floor(i / side) })), progress: 1, built: true, store: [], input: [], worker: null, supply: null });
    add(900, "launchpad", X - 6, Y - 9, 5);
    const homes = g.__jeu.rules.builds.filter((d: any) => d.houses).slice(-3).map((d: any) => d.id);
    for (let i = 0; i < 14; i++) add(901 + i, homes[i % homes.length], X - 14 + (i % 7) * 4, Y + (i < 7 ? 3 : 8), 2);
  });
  await shot("pad-town", 5000);
  await p.evaluate(() => { const g = (globalThis as any).__jeu; g.network.events([{ type: "launching", seconds: 5 }], g.session.state, g.rules); });
  await shot("launch-countdown", 4600);
  await shot("launch-climb", 4500);
  await shot("launch-sky", 4000);
  await p.waitForFunction(() => !(globalThis as any).__w3d.launch.running, { timeout: 60000 }).catch(() => {});
  check("the launch ends", !(await run("return w.launch.running")));
  await shot("launch-back", 1500);
  await run(`w.leave();`);
  await wait(3000);
  // far view: the chunks are merged
  await run(`w.satellite();`);
  await wait(25000);
  const far = await run("return { merged: w.world.fusion.stats(), calls: w.renderer.info.render.calls }");
  await shot("far");
  check("far chunks merged", (far as any).merged.chunks > 0, far);
  }
} finally {
  await b.close();
}
finish();
