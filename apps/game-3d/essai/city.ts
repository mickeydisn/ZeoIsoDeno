/**
 * The living city on screen: the window "Ville" opened and used with the mouse (rank, lines, order given),
 * the celebration of a new rank, and the same place at several ranks. Shortcuts of the trial: the homes and
 * buildings are set already built, the reserves and the age are filled in; people arrive by themselves.
 *   deno run -A --no-lock city.ts <port> <folder of the pictures>
 */
import { footprintOf } from "../../../libs/engine/game/footprints.ts";
import { checker, launch, wait } from "./lib.ts";
const [port, out] = Deno.args, t = checker("city");
const b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (x: any) => (t.fail(), console.log("RATE page", x.message)));
  await p.evaluateOnNewDocument(() => localStorage.setItem("zeoiso-tuto", "1"));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 120000 });
  await wait(6000);
  const state = <T>(f: (s: any, j: any, w: any) => T) => p.evaluate(`(${f})(__jeu.session.state, __jeu, __w3d)`) as Promise<T>;
  const dispatch = (a: unknown) => p.evaluate((a: unknown) => JSON.stringify((globalThis as any).__jeu.session.dispatch(a)), a);
  // flat dry land without trees
  const land = await state((s, j, w) => {
    const cx = Math.round(w.player.pos.x), cy = Math.round(w.player.pos.z);
    for (let d = 2; d < 80; d++) {
      for (let dy = -d; dy <= d; dy++) {
        for (let dx = -d; dx <= d; dx++) {
          const x = cx + dx, y = cy + dy;
          let ok = true;
          for (let j2 = 0; j2 < 11 && ok; j2++) {
            for (let i = 0; i < 18 && ok; i++) {
              const g = j.works.groundOf([{ x: x + i, y: y + j2 }]), plant = w.world.plantAt(x + i, y + j2);
              ok = !!g && g.dry && g.slope < 0.4 && !plant?.tree;
            }
          }
          if (ok) return { x, y };
        }
      }
    }
    return null;
  });
  t.check("flat land found", !!land, land);
  const { x: X, y: Y } = land!;
  await p.evaluate((x: number, y: number) => {
    const w = (globalThis as any).__w3d;
    w.player.pos.x = x, w.player.pos.z = y, w.player.top.px = 34;
  }, X + 9, Y + 8);

  /** Sets buildings already built (shortcut of the trial). */
  const put = async (build: string, building: string, x: number, y: number) => {
    const size = footprintOf(building) ?? { w: 1, h: 1 };
    const cells = [];
    for (let j = 0; j < size.h; j++) for (let i = 0; i < size.w; i++) cells.push({ x: X + x + i, y: Y + y + j });
    await p.evaluate((q: any) => {
      const s = (globalThis as any).__jeu.session.state;
      s.placed.push({ ...q, id: s.nextId++, r: 0, progress: 1, built: true, store: [], input: [], worker: null, supply: null, age: s.age });
    }, { build, x: X + x, y: Y + y, cells });
  };
  const stock = (items: Record<string, number>) => p.evaluate((items: any) => {
    const s = (globalThis as any).__jeu.session.state;
    s.inventory.size = 30;
    for (const [id, n] of Object.entries(items)) s.inventory.slots = [...s.inventory.slots.filter((q: any) => q.id !== id), { id, n }];
  }, items);
  /** The game goes on until the rank is there (people arrive meanwhile). */
  const until = async (rank: number) => {
    for (let i = 0; i < 80; i++) {
      if (await state((s) => s.city?.rank ?? 0) >= rank) break;
      await dispatch({ type: "tick", dt: 30 });
    }
    await dispatch({ type: "tick", dt: 2 });
    t.check(`rank ${rank} reached`, await state((s) => s.city?.rank) === rank, await state((s) => ({ rank: s.city?.rank, people: s.citizens.length })));
  };
  const refresh = () => state((_, j) => j.syncWorks(0, true));
  const button = async (text: string) => {
    const at = await p.evaluate((text: string) => {
      const el = [...document.querySelectorAll(".dk-root button")].find((x) => x.textContent?.includes(text) && (x as HTMLElement).offsetParent);
      const r = el?.getBoundingClientRect();
      return r ? { x: r.x + r.width / 2, y: r.y + r.height / 2 } : null;
    }, text);
    t.check(`button "${text}"`, !!at);
    if (at) await p.mouse.click(at.x, at.y);
    await wait(900);
  };
  const panel = () => p.evaluate(() => (document.querySelector(".dk-panel") as HTMLElement)?.innerText ?? "");
  const shots: string[] = [];
  // only the world: the cards and pills of the interface are hidden for the sheet of ranks
  const shot = async () => {
    const hide = await p.addStyleTag({ content: "body * { visibility: hidden !important } canvas { visibility: visible !important }" });
    shots.push(await p.screenshot({ encoding: "base64", clip: { x: 300, y: 130, width: 1000, height: 640 } }) as unknown as string);
    await hide.evaluate((e: Element) => e.remove());
  };

  await put("campfire", "feu_de_camp", 8, 7);
  await put("hut", "campement_a", 2, 2);
  await put("hut", "campement_a", 6, 2);
  await stock({ wood: 20 });
  await refresh();
  await until(1);
  await wait(2500);
  await p.screenshot({ path: `${out}/celebration.png` as any });
  await wait(9000);
  await shot();
  await button("Ville");
  let text = await panel();
  t.check("window says the rank and what the next asks", text.includes("Hameau") && text.includes("Pour devenir Village"), text);
  await p.screenshot({ path: `${out}/fenetre-hameau.png` as any });
  await button("✕");

  await state((s) => void (s.age = 2));
  await put("school", "ecole", 13, 7);
  await put("hut", "campement_a", 10, 2);
  await put("hut", "campement_a", 14, 2);
  await stock({ plank: 20 });
  await refresh();
  await until(2);
  // the feast of the new rank: the banner, the people in a ring, the lanterns
  await wait(6000);
  t.check("new rank seen on screen", await p.evaluate(() => !!document.querySelector(".jeu-rank")), await p.evaluate(() => document.querySelector(".jeu-rank")?.textContent ?? ""));
  await p.screenshot({ path: `${out}/rang-gagne.png` as any });
  await wait(9000);
  await shot();

  await state((s) => void (s.age = 3));
  await put("timberhouse", "maison_colombages", 1, 7);
  await put("timberhouse", "maison_colombages", 4, 7);
  await stock({ bread: 20, cloth: 10, wood: 40 });
  await state((s) => void (s.stats.produced.bread = 20));
  await refresh();
  await until(3);
  await wait(9000);
  await shot();

  await state((s) => {
    s.age = 6;
  });
  await p.evaluate((X: number, Y: number) => {
    const s = (globalThis as any).__jeu.session.state;
    for (let x = 0; x < 18; x++) s.paths[`${X + x},${Y + 4}`] = "stone";
  }, X, Y);
  await put("townblock", "immeuble_a", 1, 1);
  await put("townblock", "immeuble_a", 5, 1);
  await put("townfountain", "fontaine_paris", 11, 7);
  await put("street_lamp", "torchere", 9, 7);
  await state((s) => void (s.stats.produced.glass = 10));
  await stock({ glass: 10, bread: 30, cloth: 10, wood: 40, meat: 10, root: 10, fish: 10, plank: 30 });
  await refresh();
  await until(4);
  await wait(9000);
  await shot();
  await button("Ville");
  // an order of the city comes (from the rank Bourg): give it with the mouse
  await dispatch({ type: "tick", dt: 5 });
  await wait(1200);
  const order = await state((s) => ({ order: s.city.order, done: s.city.done }));
  t.check("the city asks one thing", order.order !== undefined, order);
  text = await panel();
  t.check("order and inhabitants in the window", text.includes("La ville demande") && text.includes("citadins"), text);
  await p.screenshot({ path: `${out}/fenetre-ville.png` as any });
  await button("Donner");
  const after = await state((s) => ({ order: s.city.order, done: s.city.done, know: s.city.know }));
  t.check("given with the mouse", after.done === order.done + 1, after);

  // a home in hand beside a fountain: the outline of its quarter and its word
  await button("✕");
  await state((s, j) => {
    s.inventory.size = 40;
    s.unlocks = j.session.rules?.unlocks.map((u: any) => u.id) ?? s.unlocks;
    j.pickBuild("hut");
  });
  const spot = await state((s, j, w) => {
    const c = document.querySelector("canvas")!.getBoundingClientRect();
    return { x: c.left + c.width * 0.62, y: c.top + c.height * 0.66 };
  });
  // by day, so that the picture can be judged (noon)
  await state((s) => void (s.time = Math.ceil(s.time / 1440) * 1440 + 300));
  await dispatch({ type: "tick", dt: 1 });
  await p.mouse.move(spot.x - 40, spot.y);
  await p.mouse.move(spot.x, spot.y);
  await wait(2500);
  await p.screenshot({ path: `${out}/quartier.png` as any });
  
  const names = ["Hameau", "Village", "Bourg", "Ville"];
  const sheet = await b.newPage();
  await sheet.setViewport({ width: 1600, height: 1024 });
  await sheet.setContent(`<body style="margin:0;display:grid;grid-template-columns:800px 800px;font:bold 26px sans-serif">` +
    shots.map((s, i) => `<div style="position:relative"><img width="800" height="512" src="data:image/png;base64,${s}"><b style="position:absolute;left:10px;top:8px;background:#fff;padding:2px 10px">${names[i]}</b></div>`).join(""));
  await sheet.screenshot({ path: `${out}/rangs.png` as any });
} finally {
  await b.close();
  t.finish();
}
