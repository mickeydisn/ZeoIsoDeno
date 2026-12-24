/**
 * The faceted man in the real game beside a hut and a workshop, by day and by night, at the normal zoom and near; then
 * six pictures of one man walking from a point to another, seen by a camera that does not move, and the ground he
 * covered against the stride of his legs (the same: the feet do not slide).
 *   ZEO_ENTRY=apps/game-3d/essai/peoplePage.ts, then deno run -A --no-lock facetGame.ts <port> <folder of the pictures>
 */
import { checker, launch, wait } from "./lib.ts";

const [port, out] = Deno.args, t = checker("facet man");
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  p.on("pageerror", (x: any) => (t.fail(), console.log("RATE page", x.message)));
  await p.evaluateOnNewDocument(() => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1")));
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
    // even numbers are men
    s.citizens = [0, 1, 2].map((i) => ({ id: 7000 + i * 2, name: "N" + i, home: 900, job: null, depot: null, phase: "idle", x: X - 3 + i * 2.2, y: Y - 1.5 + (i % 2) * 0.6, carry: null, route: [], leg: 0, timer: 0, why: null }));
    const works = j.works, draw = works.draw.bind(works);
    works.draw = (z: any, w: any, lod: number, size: number, dt: number, speed: number) => {
      w.trade = "none";
      draw(z, w, lod, size, dt, speed);
    };
    void j.syncWorks(0, true);
  });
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
  const walk = await p.evaluate(() => new Promise<any>((done) => {
    const j = (globalThis as any).__jeu, w = (globalThis as any).__w3d, s = j.session.state, camera = w.camera ?? j.works.scene.camera;
    s.time = Math.ceil(s.time / 1440) * 1440 + 180;
    const z = s.citizens[0];
    s.citizens = [z];
    z.y = s.player.y + 1.2, z.x = s.player.x - 2.5;
    w.player.top.px = 170;
    const sheet = document.createElement("canvas"), ctx = sheet.getContext("2d")!;
    sheet.width = 6 * 360, sheet.height = 300;
    const from_x = z.x, row = z.y, started = performance.now();
    let frames = 0, n = 0, from: any = null, crop: any = null;
    const tick = () => {
      const walker = j.works.walkers.get(z.id), live = j.session.state.citizens.find((q: any) => q.id === z.id);
      frames++;
      // where the rules would say he is: a little further at each frame, at a walking pace
      if (live) live.x = from_x + (performance.now() - started) / 1000 * 0.7, live.y = row;
      // one picture each fifth of a cycle: the same window on the ground, so he is seen going across it
      if (frames > 120 && walker && (!from || walker.clock - from.clock >= n * 0.2)) {
        from ??= { clock: walker.clock, x: walker.pos.x, z: walker.pos.z };
        w.renderer.render(w.scene, camera);
        const c = w.renderer.domElement, at = walker.pos.clone();
        at.y += j.works.scene.player.drawnSize * 0.5;
        at.project(camera);
        const x = (at.x + 1) / 2 * c.width, y = (1 - at.y) / 2 * c.height;
        crop ??= { x: x - c.width * 0.04, y: y - c.height * 0.17, w: c.width * 0.18, h: c.height * 0.27 };
        ctx.drawImage(c, crop.x, crop.y, crop.w, crop.h, n * 360, 0, 360, 300);
        n++;
        if (n === 6) {
          const size = j.works.scene.player.drawnSize;
          return void done({ png: sheet.toDataURL().split(",")[1], cycles: walker.clock - from.clock, ground: Math.hypot(walker.pos.x - from.x, walker.pos.z - from.z), size });
        }
      }
      if (frames < 1500) return void requestAnimationFrame(tick);
      done(null);
    };
    requestAnimationFrame(tick);
  }));
  t.check("he walks", !!walk && walk.ground > 0.5, walk && walk.ground);
  if (walk) console.log("moved last frame", walk.moved);
  if (walk) {
    await Deno.writeFile(`${out}/walk.png`, Uint8Array.from(atob(walk.png), (c) => c.charCodeAt(0)));
    console.log("cycles", walk.cycles.toFixed(2), "ground", walk.ground.toFixed(2), "size", walk.size, "ground a cycle in heights", (walk.ground / walk.cycles / walk.size).toFixed(3));
  }
} finally {
  await b.close();
}
t.finish();
