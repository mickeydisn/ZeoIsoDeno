/**
 * The faceted man in the real game, beside a hut and a workshop: standing and walking, by day and by night, at the
 * normal zoom and near; then what 50 of him cost beside 50 of the old look.
 *   ZEO_ENTRY=apps/game-3d/essai/peoplePage.ts, then deno run -A --no-lock facetGame.ts <port> <folder of the pictures>
 */
import { checker, launch, wait } from "./lib.ts";

const [port, out] = Deno.args, t = checker("facet man");
const b = await launch();
try {
  for (const facets of [true, false]) {
    const p = await b.newPage();
    await p.setViewport({ width: 1280, height: 720 });
    p.on("pageerror", (x: any) => (t.fail(), console.log("RATE page", x.message)));
    await p.evaluateOnNewDocument((on: boolean) => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1"), on || localStorage.setItem("zeoiso-facets", "0")), facets);
    await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded", timeout: 120000 });
    await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 120000 });
    await wait(6000);
    await p.addStyleTag({ content: ".jeu-hud, [class*=tip], [class^=zo-], .satellite-button { visibility: hidden }" });
    await p.evaluate(() => {
      const j = (globalThis as any).__jeu, s = j.session.state, rules = j.session.rules, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
      const defs = [rules.builds.find((d: any) => d.role === "relay"), rules.builds.find((d: any) => d.workshop)].filter(Boolean);
      defs.forEach((def: any, i: number) => {
        const x = X - 4 + i * 5, y = Y - 5, cells = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, c]) => ({ x: x + a, y: y + c }));
        s.placed.push({ id: 900 + i, build: def.id, x, y, r: 0, cells, progress: 1, built: true, store: [], input: [], worker: null, supply: null });
      });
      // four men, two standing and two walking on the spot
      s.citizens = [0, 1, 2, 3].map((i) => ({ id: 7000 + i, name: "N" + i, home: 900, job: null, depot: null, phase: "idle", x: X - 3 + i * 1.5, y: Y - 1.5 + (i % 2) * 0.6, carry: null, route: [], leg: 0, timer: 0, why: null }));
      const works = j.works, draw = works.draw.bind(works);
      works.draw = (z: any, w: any, lod: number, size: number, dt: number, speed: number) => {
        w.trade = "none", w.sex = "male", w.turn = z.id % 3 === 0 ? 0.5 : -0.3;
        draw(z, w, lod, size, dt, z.id % 2 ? 1.1 : speed);
      };
      void j.syncWorks(0, true);
    });
    if (facets) {
      for (const [hour, minutes] of [["day", 180], ["night", 900]] as const) {
        await p.evaluate((m: number) => {
          const s = (globalThis as any).__jeu.session.state;
          s.time = Math.ceil(s.time / 1440) * 1440 + m;
        }, minutes);
        for (const px of [70, 170]) {
          await p.evaluate((px: number) => (globalThis as any).__w3d.player.top.px = px, px);
          await wait(6000);
          await p.screenshot({ path: `${out}/${hour}-${px}.png` as any });
        }
      }
    }
    await p.evaluate(() => {
      const s = (globalThis as any).__jeu.session.state, X = s.player.x, Y = s.player.y;
      s.time = Math.ceil(s.time / 1440) * 1440 + 180;
      (globalThis as any).__w3d.player.top.px = 70;
      s.citizens = Array.from({ length: 50 }, (_, i) => ({ ...s.citizens[0], id: 6000 + i, x: X - 6 + (i % 10) * 1.2, y: Y - 3 + Math.floor(i / 10) * 1.1, route: [] }));
    });
    await wait(7000);
    console.log(facets ? "50 faceted" : "50 old", await p.evaluate(() => {
      const g = globalThis as any, w = g.__w3d, j = g.__jeu, gl = w.renderer.getContext(), dot = new Uint8Array(4), times: number[] = [];
      for (let i = 0; i < 90; i++) {
        const from = performance.now();
        j.works.update(1 / 60, j.session.state, j.session.rules ?? j.rules);
        w.renderer.render(w.scene, w.camera ?? j.scene.camera);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
        times.push(performance.now() - from);
      }
      return `frame ${times.sort((x, y) => x - y)[45].toFixed(2)} ms, triangles ${w.renderer.info.render.triangles}, draws ${w.renderer.info.render.calls}`;
    }));
    await p.close();
  }
  t.check("pictures taken", true);
} finally {
  await b.close();
}
t.finish();
