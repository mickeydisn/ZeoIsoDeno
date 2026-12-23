/**
 * The people in the real game: a village at work (four pictures a few tenths apart, to judge the walk), the same
 * from near and by night, the feast of a new rank, and an old save that opens. The light server must run (serveur.ts).
 *   deno run -A --no-lock peopleGame.ts <port> <folder of the pictures>
 */
import { footprintOf } from "../../../libs/engine/game/footprints.ts";
import { checker, launch, wait } from "./lib.ts";
const [port, out] = Deno.args, t = checker("people");
const OLD = await Deno.readTextFile(new URL("../../../libs/engine/game/tests/fixtures/save_v1.json", import.meta.url));
const b = await launch();
try {
  const open = async (save?: string) => {
    const p = await b.newPage();
    await p.setViewport({ width: 1280, height: 720 });
    p.on("pageerror", (x: any) => (t.fail(), console.log("RATE page", x.message)));
    await p.evaluateOnNewDocument((s: string | null) => {
      localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1");
      if (s) localStorage.setItem(`zeoiso-partie-${JSON.parse(s).world.id}-1`, s);
    }, save ?? null);
    await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded", timeout: 120000 });
    await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 120000 });
    await wait(6000);
    return p;
  };
  const p = await open();
  const state = <T>(f: string) => p.evaluate(`((s, j, w) => ${f})(__jeu.session.state, __jeu, __w3d)`) as Promise<T>;
  const world = await state<string>("s.world.id");
  // flat dry land without trees
  const land = await p.evaluate(() => {
    const j = (globalThis as any).__jeu, w = (globalThis as any).__w3d;
    const cx = Math.round(w.player.pos.x), cy = Math.round(w.player.pos.z);
    for (let d = 2; d < 80; d++) {
      for (let dy = -d; dy <= d; dy++) {
        for (let dx = -d; dx <= d; dx++) {
          let ok = true;
          for (let y = 0; y < 11 && ok; y++) {
            for (let x = 0; x < 16 && ok; x++) {
              const g = j.works.groundOf([{ x: cx + dx + x, y: cy + dy + y }]);
              ok = !!g && g.dry && g.slope < 0.4 && !w.world.plantAt(cx + dx + x, cy + dy + y)?.tree;
            }
          }
          if (ok) return { x: cx + dx, y: cy + dy };
        }
      }
    }
    return null;
  });
  t.check("flat land found", !!land, land);
  const { x: X, y: Y } = land!;
  const look = (px: number) => p.evaluate((x: number, y: number, px: number) => {
    const w = (globalThis as any).__w3d, s = (globalThis as any).__jeu.session.state;
    s.player.x = x, s.player.y = y, w.player.pos.x = x, w.player.pos.z = y, w.player.top.px = px;
  }, X + 8, Y + 6, px);
  const put = async (build: string, building: string, x: number, y: number, built = true) => {
    const size = footprintOf(building) ?? { w: 2, h: 2 };
    const cells = [];
    for (let j = 0; j < size.h; j++) for (let i = 0; i < size.w; i++) cells.push({ x: X + x + i, y: Y + y + j });
    await p.evaluate((q: any) => {
      const s = (globalThis as any).__jeu.session.state;
      s.placed.push({ ...q, id: s.nextId++, r: 0, progress: q.built ? 1 : 0, store: [], input: [], worker: null, supply: null, age: s.age });
    }, { build, x: X + x, y: Y + y, cells, built });
  };
  const at = (name: string) => p.screenshot({ path: `${out}/${name}.png` as any });
  await look(80);
  await p.addStyleTag({ content: ".jeu-hud, [class*=tip], [class^=zo-], .satellite-button { visibility: hidden }" });

  // the feast of the first rank, with the real villagers
  await put("campfire", "feu_de_camp", 7, 6);
  await put("hut", "campement_a", 1, 1);
  await put("hut", "campement_a", 12, 1);
  await state("void (s.inventory.slots = [{ id: 'wood', n: 20 }, ...s.inventory.slots.slice(1)])");
  await state("void j.syncWorks(0, true)");
  for (let i = 0; i < 80 && await state<number>("s.city?.rank ?? 0") < 1; i++) await state("void j.session.dispatch({ type: 'tick', dt: 30 })");
  await wait(7000);
  t.check("feast: rank reached", await state<number>("s.city?.rank") >= 1, await state("s.citizens.length"));
  await at("fete");

  // ten people at work: they walk where the rules send them
  await wait(9000);
  await state("void (s.age = 3)");
  for (const [build, building, x, y] of [["carpenter", "charpentier", 4, 1], ["stonecutter", "tailleur", 8, 1], ["gatherer", "poste_cueilleur", 1, 8], ["stonepicker", "poste_pierres", 5, 9], ["fibrepicker", "poste_fibres", 9, 9]] as const) await put(build, building, x, y);
  await put("hut", "campement_a", 13, 8, false);
  await p.evaluate((x: number, y: number) => {
    const s = (globalThis as any).__jeu.session.state;
    const homes = s.placed.filter((q: any) => q.build === "hut" && q.built), jobs = s.placed.filter((q: any) => ["carpenter", "stonecutter", "gatherer", "stonepicker", "fibrepicker"].includes(q.build));
    s.citizens = [];
    for (let i = 0; i < 10; i++) {
      s.citizens.push({ id: s.nextId++, name: "N" + i, home: homes[i % homes.length].id, job: jobs[i % jobs.length].id, depot: null, phase: "arriving", x: x + 2 + i * 1.1, y: y + 4 + (i % 2) * 2, carry: i % 4 ? null : { id: "wood", n: 1 }, route: [{ x: x + 2 + i * 1.1, y: y + 4 + (i % 2) * 2 }, { x: x + 2 + i * 1.1 + (i % 2 ? -9 : 9), y: y + 4 + (i % 2) * 2 }], leg: 1, timer: 0, why: null });
    }
    s.time = Math.ceil(s.time / 1440) * 1440 + 180;
  }, X, Y);
  await state("void j.syncWorks(0, true)");
  await wait(600);
  const places = () => state<[number, number, number][]>("s.citizens.map((z) => [z.id, z.x, z.y])");
  const before = await places();
  for (let i = 0; i < 4; i++) {
    await at(`village-${i}`);
    await wait(250);
  }
  await wait(1500);
  const after = new Map((await places()).map(([id, x, y]) => [id, [x, y]]));
  t.check("villagers walk", before.filter(([id, x, y]) => Math.hypot(after.get(id)![0] - x, after.get(id)![1] - y) > 0.3).length >= 3, await state("s.citizens.map((z) => z.phase + (z.why ? ':' + JSON.stringify(z.why) : ''))"));
  await look(160);
  await wait(3000);
  for (let i = 0; i < 4; i++) {
    await at(`near-${i}`);
    await wait(180);
  }
  await look(80);
  await state("void (s.time = Math.ceil(s.time / 1440) * 1440 + 900)");
  await wait(6000);
  await at("nuit");
  console.log("frame", await p.evaluate(() => new Promise<string>((done) => {
    let n = 0;
    const start = performance.now(), f = () => (++n < 120 ? requestAnimationFrame(f) : done(`${((performance.now() - start) / n).toFixed(1)} ms`));
    requestAnimationFrame(f);
  })));
  await p.close();

  // a save written by the first version of the game
  const old = await open(OLD.replaceAll('"default"', `"${world}"`));
  t.check("old save opens", await old.evaluate(() => (globalThis as any).__jeu.session.state.time >= 130 && (globalThis as any).__jeu.session.state.inventory.slots.some((s: any) => s?.id === "fiber")));
  await old.screenshot({ path: `${out}/ancienne.png` as any });
} finally {
  await b.close();
}
t.finish();
