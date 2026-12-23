/**
 * Ten trades side by side in the real game, at the normal zoom and one step out, on grass, sand and paving, by day and
 * by night. Writes one picture a scene and `far.json` (where each person stands on it), for the enlarged crops.
 * The light server must run (serveur.ts).
 *   deno run -A --no-lock peopleFar.ts <port> <folder of the pictures>
 */
import { checker, launch, wait } from "./lib.ts";

const [port, out] = Deno.args, t = checker("people far");
const TRADES = ["miner", "cook", "scholar", "smith", "farmer", "fisher", "carrier", "builder", "none", "farmer"];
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
  // each person shows the trade of its place in the row, facing the camera
  await p.evaluate((trades: string[]) => {
    const works = (globalThis as any).__jeu.works, draw = works.draw.bind(works);
    works.draw = (z: any, w: any, lod: number, size: number, dt: number, speed: number) => {
      w.trade = trades[(z.id - 7000) % 10], w.turn = z.id % 3 === 0 ? 0.5 : z.id % 3 === 1 ? -0.4 : 0;
      draw(z, w, lod, size, dt, speed);
    };
  }, TRADES);
  // ten on free ground, two lines of five across the screen, away from the wreck; sand: the line with most water by it
  const spots = await p.evaluate(() => {
    const j = (globalThis as any).__jeu, w = (globalThis as any).__w3d;
    const cx = Math.round(w.player.pos.x), cy = Math.round(w.player.pos.z);
    const ground = (x: number, y: number) => j.works.groundOf([{ x: Math.round(x), y: Math.round(y) }]);
    const empty = (x: number, y: number) => {
      const g = ground(x, y), plant = w.world.plantAt(Math.round(x), Math.round(y));
      return !!g && g.dry && g.slope < 0.4 && !plant?.tree && plant?.sheet !== "VoxRock";
    };
    const clear = (x: number, y: number) => Math.hypot(x - cx, y - cy) > 24 && [-1, 0, 1].every((a) => [-1, 0, 1].every((c) => empty(x + a, y + c)));
    const wet = (x: number, y: number) => [[3, 0], [-3, 0], [0, 3], [0, -3]].some(([a, c]) => ground(x + a, y + c)?.dry === false) ? 1 : 0;
    const line = (x: number, y: number) => Array.from({ length: 10 }, (_, i) => {
      const along = (i % 5) - 2, down = Math.floor(i / 5) * 2 - 1;
      return { x: x + along * 1.3 + down * 0.9, y: y - along * 1.3 + down * 0.9 };
    });
    let grass: { x: number; y: number }[] = [], sand: { x: number; y: number }[] = [], most = 0;
    for (let d = 24; d < 110 && (!grass.length || most < 4); d += 3) {
      for (let dy = -d; dy <= d; dy += 3) {
        for (let dx = -d; dx <= d; dx += 3) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== d && d > 24) continue;
          const row = line(cx + dx, cy + dy);
          if (!row.every((q) => clear(q.x, q.y))) continue;
          const water = row.reduce((n, q) => n + wet(q.x, q.y), 0);
          if (!grass.length && !water) grass = row;
          if (water > most) sand = row, most = water;
        }
      }
    }
    return { grass, sand };
  });
  const rows: Record<string, { x: number; y: number }[]> = { ...spots, paving: spots.grass };
  const shots: { name: string; px: number; people: { trade: string; x: number; y: number }[] }[] = [];
  for (const [ground, places] of Object.entries(rows)) {
    if (places.length < 10) {
      console.log("no place for", ground, places.length);
      continue;
    }
    await p.evaluate((places: { x: number; y: number }[], paved: boolean) => {
      const j = (globalThis as any).__jeu, w = (globalThis as any).__w3d, s = j.session.state;
      const mid = { x: places.reduce((a, q) => a + q.x, 0) / places.length, y: places.reduce((a, q) => a + q.y, 0) / places.length };
      s.age = 3, s.player.x = w.player.pos.x = mid.x, s.player.y = w.player.pos.z = mid.y + 0.5;
      w.player.pos.x = s.player.x = mid.x;
      if (paved) for (let y = -4; y < 10; y++) for (let x = -9; x < 10; x++) s.paths[`${Math.round(mid.x) + x},${Math.round(mid.y) + y}`] = "flagstone";
      s.citizens = places.map((q, i) => ({ id: 7000 + i, name: "N" + i, home: 0, job: null, depot: null, phase: "idle", x: q.x, y: q.y, carry: null, route: [], leg: 0, timer: 0, why: null }));
      // the player steps aside, the camera stays on the row
      void j.syncWorks(0, true);
    }, places, ground === "paving");
    for (const [hour, minutes] of [["day", 180], ["night", 900]] as const) {
      await p.evaluate((m: number) => {
        const s = (globalThis as any).__jeu.session.state;
        s.time = Math.ceil(s.time / 1440) * 1440 + m;
      }, minutes);
      for (const px of [80, 56]) {
        await p.evaluate((px: number) => (globalThis as any).__w3d.player.top.px = px, px);
        await wait(px === 80 ? 6000 : 2500);
        const name = `${ground}-${hour}-${px}`;
        const people = await p.evaluate((trades: string[]) => {
          const j = (globalThis as any).__jeu, camera = (globalThis as any).__w3d.camera ?? j.works.scene.camera;
          return j.session.state.citizens.map((z: any) => {
            const at = j.works.walkers.get(z.id).pos.clone();
            at.y += j.works.scene.player.drawnSize * 0.55;
            at.project(camera);
            return { trade: trades[z.id - 7000], x: (at.x + 1) * 640, y: (1 - at.y) * 360 };
          });
        }, TRADES);
        await p.screenshot({ path: `${out}/${name}.png` as any });
        shots.push({ name, px, people });
      }
    }
  }
  await Deno.writeTextFile(`${out}/far.json`, JSON.stringify(shots));
  t.check("pictures taken", shots.length >= 8, shots.length);
} finally {
  await b.close();
}
t.finish();
