/**
 * What the citizens cost: the time of one frame (citizens placed, then drawn, and the card waited for) with none,
 * 300 and 1000 citizens standing around the player. With a picture of each crowd.
 *   deno run -A --no-lock peoplePerf.ts <port of serveur.ts> <shots folder>
 */
import { launch, wait } from "./lib.ts";

const [port = "8112", out = "."] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (e: any) => console.log("PAGE ERROR", e.message));
  p.on("console", (m: any) => m.type() === "error" && console.log("CONSOLE", m.text().slice(0, 600)));
  await p.evaluateOnNewDocument(() => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1")));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && !(globalThis as any).__w3d.world.progress().busy, { timeout: 120000, polling: 500 });
  await wait(6000);
  for (const count of [0, 300, 1000]) {
    await p.evaluate((n: number) => {
      const j = (globalThis as any).__jeu, s = j.session.state, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
      s.citizens.length = 0;
      const side = Math.ceil(Math.sqrt(n));
      for (let i = 0; i < n; i++) {
        const x = X - side / 3 + (i % side) * 0.66, y = Y - side / 4 + Math.floor(i / side) * 0.5 + 1;
        s.citizens.push({ id: 5000 + i, name: "N" + i, home: 0, job: null, depot: null, phase: "idle", x, y, carry: null, route: [], leg: 0, timer: 0, why: null });
      }
    }, count);
    await wait(5000);
    const result = await p.evaluate(() => {
      const g = globalThis as any, w = g.__w3d, j = g.__jeu, gl = w.renderer.getContext(), dot = new Uint8Array(4);
      const times: number[] = [], update: number[] = [];
      for (let i = 0; i < 90; i++) {
        const t = performance.now();
        j.works.update(1 / 60, j.session.state, j.session.rules ?? j.rules);
        const u = performance.now();
        w.renderer.render(w.scene, w.camera ?? j.scene.camera);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
        times.push(performance.now() - t);
        update.push(u - t);
      }
      const mid = (a: number[]) => +a.sort((x, y) => x - y)[a.length >> 1].toFixed(2);
      return { frame: mid(times), update: mid(update), calls: w.renderer.info.render.calls, triangles: w.renderer.info.render.triangles };
    });
    console.log(count, "citizens:", JSON.stringify(result));
    await p.screenshot({ path: `${out}/crowd-${count}.png` as any });
  }
} finally {
  await b.close();
}
