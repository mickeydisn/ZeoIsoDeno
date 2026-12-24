/**
 * The painted man in the real page: boards under the game's light (four sides and from the game's camera), then in the
 * game beside a hut and a workshop by day and night at the normal zoom and near, then six pictures of him walking and
 * six of him chopping.
 *   ZEO_ENTRY=apps/game-3d/essai/peoplePage.ts, then deno run -A --no-lock heroGame.ts <port> <folder> [parts]
 * The parts are "boards", "game" and "moves" (all by default): each fits one short turn of the browser.
 */
import { checker, launch, wait } from "./lib.ts";

const [port, out, parts = "boards game moves"] = Deno.args, t = checker("painted man");
const began = performance.now(), said = (what: string) => console.log(what, Math.round((performance.now() - began) / 1000), "s");
const save = (name: string, png: string) => Deno.writeFile(`${out}/${name}.png`, Uint8Array.from(atob(png), (c) => c.charCodeAt(0)));
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  p.on("pageerror", (x: any) => (t.fail(), console.log("RATE page", x.message)));
  p.on("console", (m: any) => /error|warn/.test(m.type()) && console.log("page", m.text().slice(0, 300)));
  await p.evaluateOnNewDocument(() => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1")));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud") && (globalThis as any).__board, { timeout: 120000 });
  said("page ready");
  await wait(3000);
  const him = { sex: "male", trade: "none", age: 1, v: 0 };
  const boards: [string, number, number, number][] = [["front", 0, 0, 380], ["left", -Math.PI / 2, 0, 380], ["back", Math.PI, 0, 380],
    ["right", Math.PI / 2, 0, 380], ["three", -0.52, 0.14, 380], ["game", -0.7, 0.84, 300], ["g90", -0.7, 0.84, 90], ["g45", 0.6, 0.84, 45]];
  for (const [name, face, tilt, high] of parts.includes("boards") ? boards : []) {
    const png = await p.evaluate((o: any) => (globalThis as any).__board([[{ look: o.him, cycle: 0 }]], o.high / 1.83, [], { face: o.face, tilt: o.tilt, ground: 0x7e8284 }), { him, face, tilt, high });
    await save(`board-${name}`, png);
    said(name);
  }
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
    const works = j.works, draw = works.draw.bind(works), put = works.herd.put.bind(works.herd);
    works.draw = (z: any, w: any, lod: number, size: number, dt: number, speed: number) => {
      w.trade = (globalThis as any).__chop ? "farmer" : "none";
      draw(z, w, lod, size, dt, speed);
    };
    works.herd.put = (f: any, m: any) => (globalThis as any).__chop ? put({ ...f, look: { ...f.look, sex: "male", sheet: true, tool: "axe" }, clip: "swing", cycle: (globalThis as any).__chop.cycle }, m) : put(f, m);
    void j.syncWorks(0, true);
  });
  for (const [hour, minutes] of parts.includes("game") ? [["day", 180], ["night", 900]] as const : []) {
    await p.evaluate((m: number) => {
      const s = (globalThis as any).__jeu.session.state;
      s.time = Math.ceil(s.time / 1440) * 1440 + m;
    }, minutes);
    for (const px of [70, 170]) {
      await p.evaluate((px: number) => (globalThis as any).__w3d.player.top.px = px, px);
      await wait(5000);
      await p.screenshot({ path: `${out}/${hour}-${px}.png` as any });
      said(`${hour} ${px}`);
    }
  }
  for (const gesture of parts.includes("moves") ? ["walk", "chop"] as const : []) {
    const png = await p.evaluate((gesture: string) => new Promise<any>((done) => {
      const g = globalThis as any, j = g.__jeu, w = g.__w3d, s = j.session.state, camera = w.camera ?? j.works.scene.camera;
      s.time = Math.ceil(s.time / 1440) * 1440 + 180;
      const z = s.citizens[0];
      s.citizens = [z];
      z.y = s.player.y + 1.2, z.x = s.player.x - 2;
      w.player.top.px = 190;
      const sheet = document.createElement("canvas"), ctx = sheet.getContext("2d")!;
      sheet.width = 6 * 200, sheet.height = 270;
      const fromX = z.x, row = z.y, started = performance.now();
      let frames = 0, n = 0, from: number | null = null;
      if (gesture === "chop") g.__chop = { cycle: 0 };
      const tick = () => {
        const walker = j.works.walkers.get(z.id), live = j.session.state.citizens.find((q: any) => q.id === z.id);
        frames++;
        if (live && gesture === "walk") live.x = fromX + (performance.now() - started) / 1000 * 0.7, live.y = row;
        const clock = gesture === "walk" ? walker?.clock : n * 0.2;
        if (gesture === "chop") g.__chop.cycle = [0, 0.18, 0.34, 0.5, 0.62, 0.8][n];
        if (frames > 100 && frames % 8 === 0 && walker && (from === null || clock - from >= n * 0.2 - (gesture === "chop" ? 9 : 0))) {
          from ??= clock;
          w.renderer.render(w.scene, camera);
          const c = w.renderer.domElement, at = walker.pos.clone();
          at.y += j.works.scene.player.drawnSize * 0.5;
          at.project(camera);
          const x = (at.x + 1) / 2 * c.width, y = (1 - at.y) / 2 * c.height;
          ctx.drawImage(c, x - 100, y - 145, 200, 270, n * 200, 0, 200, 270);
          n++;
          if (n === 6) return void done(sheet.toDataURL().split(",")[1]);
        }
        if (frames < 1500) return void requestAnimationFrame(tick);
        done(null);
      };
      requestAnimationFrame(tick);
    }), gesture);
    t.check(`six pictures of the ${gesture}`, !!png);
    if (png) await save(gesture, png);
  }
} finally {
  await b.close();
}
t.finish();
