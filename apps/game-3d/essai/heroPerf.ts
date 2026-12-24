/**
 * What 50 painted men cost beside 50 of the look before them: one frame (citizens placed, drawn, the card waited for),
 * both looks twice, in both orders.
 *   ZEO_ENTRY=apps/game-3d/essai/peoplePage.ts, then deno run -A --no-lock heroPerf.ts <port of serveur.ts>
 */
import { launch, wait } from "./lib.ts";

const [port = "8112"] = Deno.args;
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (e: any) => console.log("PAGE ERROR", e.message));
  await p.evaluateOnNewDocument(() => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1")));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && !(globalThis as any).__w3d.world.progress().busy, { timeout: 180000, polling: 500 });
  await wait(4000);
  await p.evaluate(() => {
    const g = globalThis as any, j = g.__jeu, s = j.session.state, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
    s.citizens = Array.from({ length: 50 }, (_, i) => ({ id: 7000 + i * 2, name: "N" + i, home: 0, job: null, depot: null, phase: "idle", x: X - 3 + (i % 10) * 0.7, y: Y + 1 + Math.floor(i / 10) * 0.6, carry: null, route: [], leg: 0, timer: 0, why: null }));
    const works = j.works, draw = works.draw.bind(works), put = works.herd.put.bind(works.herd);
    works.draw = (z: any, w: any, lod: number, size: number, dt: number, speed: number) => {
      w.trade = "none";
      draw(z, w, lod, size, dt, speed);
    };
    works.herd.put = (f: any, m: any) => put({ ...f, look: { ...f.look, sheet: g.__painted } }, m);
  });
  for (const painted of [true, false, false, true]) {
    await p.evaluate((on: boolean) => (globalThis as any).__painted = on, painted);
    await wait(3000);
    const result = await p.evaluate(() => {
      const g = globalThis as any, w = g.__w3d, j = g.__jeu, gl = w.renderer.getContext(), dot = new Uint8Array(4), times: number[] = [];
      for (let i = 0; i < 90; i++) {
        const t = performance.now();
        j.works.update(1 / 60, j.session.state, j.session.rules ?? j.rules);
        w.renderer.render(w.scene, w.camera ?? j.scene.camera);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
        times.push(performance.now() - t);
      }
      return { frame: +times.sort((x, y) => x - y)[45].toFixed(2), calls: w.renderer.info.render.calls, triangles: w.renderer.info.render.triangles };
    });
    console.log(painted ? "painted" : "before", JSON.stringify(result));
  }
} finally {
  await b.close();
}
