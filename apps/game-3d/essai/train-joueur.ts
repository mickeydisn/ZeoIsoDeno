/**
 * Browser trial as a player, in two runs of about a minute each:
 *   build: from an age 7 game with resources, everything with the mouse: rails drawn by dragging, two named
 *          stations, "+ train", its line, and the train loads. The game is written to the save file.
 *   back:  from that save: the train runs, unloads in town, comes back; V gets in, W drives.
 *   deno run -A --no-lock train-joueur.ts <port of serveur.ts> <shots folder> <save file> build|back
 * Only the starting state is written (age, unlock, stock, a stone source, cleared ground). The game's own saves are not touched.
 */
import { checker, launch, wait } from "./lib.ts";

const [port = "8120", out = ".", saveFile = "train-save.json", part = "build"] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const c = checker(), b = await launch();
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1600, height: 900 });
  p.on("pageerror", (e: any) => (console.log("ERREUR PAGE", e.stack?.split("\n").slice(0, 6).join(" / ")), c.fail()));
  p.on("console", (m: any) => m.text().startsWith("DONNÉ") && console.log(m.text()));
  await p.evaluateOnNewDocument(() => (localStorage.clear(), localStorage.setItem("zeoiso-tuto", "1")));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && !(globalThis as any).__w3d.world.progress().busy, { timeout: 90000 });
  await wait(3000);
  const run = <T = any>(code: string) => p.evaluate((code: string) => new Function("w", "j", code)((globalThis as any).__w3d, (globalThis as any).__jeu), code) as Promise<T>;
  const rail = () => run(`return { rails: Object.values(j.session.state.paths).filter((v) => v === "rail").length, stations: j.session.state.rail?.stations.map((s) => s.name) ?? [], train: j.session.state.rail?.trains[0] ?? null };`);
  /** Moves the mouse on the tile (dx, dy) of the scene, corrected until the game aims at it. */
  const over = async (dx: number, dy: number) => {
    const at = await run(`const k = w.world.tileShift / 2, x = window.__o.ox + ${dx}, y = window.__o.oy + ${dy};
      const v = w.camera.position.clone().set(x + k + 0.5, w.world.groundAt(x + k + 0.5, y + k + 0.5)?.y ?? 0, y + k + 0.5).project(w.camera);
      return { x: (v.x + 1) * 800, y: (1 - v.y) * 450, tx: x, ty: y };`);
    let { x, y } = at;
    for (let i = 0; i < 8; i++) {
      await p.mouse.move(x, y);
      await wait(150);
      const aim = await run(`return j.aim.tile;`);
      if (aim && aim.x === at.tx && aim.y === at.ty) return;
      // half a tile of screen per tile of error
      if (aim) (x += (at.tx - aim.x) * 18, y += (at.ty - aim.y) * 14);
    }
    console.log("vise manquée", dx, dy, JSON.stringify(await run(`return j.aim.tile;`)));
  };
  const drag = async (a: [number, number], to: [number, number]) => {
    await over(...a);
    await p.mouse.down();
    await over(...to);
    await p.mouse.up();
    await wait(600);
  };
  /** A real mouse click on the button (of the dock or of the window) with this text. */
  const click = async (text: string, nth = 0) => {
    const at = await p.evaluate((text: string, nth: number) => {
      const el = [...document.querySelectorAll(".dk-root button")].filter((x) => x.textContent?.includes(text))[nth];
      el?.scrollIntoView({ block: "nearest" });
      const r = el?.getBoundingClientRect();
      return r && { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }, text, nth);
    if (!at) return false;
    await p.mouse.click(at.x, at.y);
    await wait(500);
    return true;
  };

  const until = async (test: (t: any) => boolean) => {
    for (let i = 0; i < 160; i++) {
      const t = (await rail()).train;
      if (t && test(t)) return true;
      await wait(250);
    }
    return false;
  };
  const all = () => run(`const s = j.session.state, of = (id) => s.placed.filter((p) => p.build === "woodpile").reduce((n, p) => n + p.store.filter((x) => x.id === id).reduce((a, x) => a + x.n, 0), 0);
    return JSON.stringify({ iron: of("iron_ingot"), rail: of("rail"), wood: of("wood"), coal: of("coal"), stone: of("stone"), bag: s.inventory.slots.filter(Boolean), stations: s.rail?.stations, train: s.rail?.trains.map((t) => ({ at: t.at, speed: t.speed, stop: t.stop, waiting: t.waiting, why: t.why, cargo: t.cargo, coal: t.coal, head: t.tiles[Math.round(t.at)] })) });`);
  const cargo = (t: any) => t.cargo.reduce((n: number, x: any) => n + x.n, 0);
  if (part === "build") {
    const start = await run(`
      const me = w.player.pos, k = w.world.tileShift / 2, s = structuredClone(j.session.state);
      let best = null;
      for (let ox = Math.floor(me.x - k) - 30; ox <= me.x - k + 8; ox += 2) for (let oy = Math.floor(me.z - k) - 24; oy <= me.z - k + 10; oy += 2) {
        let lo = 1e9, hi = -1e9, wet = 0;
        for (let x = ox - 2; x < ox + 22; x += 1) for (let y = oy - 4; y < oy + 12; y += 1) {
          const g = w.world.groundAt(x + k + 0.5, y + k + 0.5);
          if (s.placed.some((q) => q.cells.some((e) => e.x === x && e.y === y))) wet += 3;
          if (!g || !g.dry) wet++; else (lo = Math.min(lo, g.y), hi = Math.max(hi, g.y));
        }
        const score = wet * 10 + (hi - lo) + Math.hypot(ox + k + 10 - me.x, oy + k + 4 - me.z) * 0.02;
        if (!best || score < best.score) best = { ox, oy, score, wet, step: hi - lo };
      }
      const { ox, oy } = best;
      s.age = 7;
      s.unlocks = [...s.unlocks, "rail_mine"];
      for (let x = ox - 4; x < ox + 24; x++) for (let y = oy - 6; y < oy + 14; y++) s.harvested[x + "," + y] = null;
      let id = s.nextId;
      const put = (build, x, y, store) => s.placed.push({ id: id++, build, x, y, r: 0, built: true, progress: 0, cells: [{ x, y }, { x: x + 1, y }, { x, y: y + 1 }, { x: x + 1, y: y + 1 }], input: [], store });
      put("stonepicker", ox + 1, oy - 4, [{ id: "stone", n: 600 }]);
      put("woodpile", ox + 6, oy + 4, [{ id: "iron_ingot", n: 40 }, { id: "rail", n: 30 }]);
      put("woodpile", ox + 9, oy + 4, [{ id: "wood", n: 90 }, { id: "coal", n: 60 }]);
      put("woodpile", ox + 13, oy + 3, []);
      s.nextId = id;
      s.inventory = { ...s.inventory, slots: [] };
      j.session.state = s;
      console.log("DONNÉ: âge 7, recherche rail_mine, sol dégagé, un ramasseur de pierres avec 600 pierres, 3 réserves (40 lingots de fer, 30 rails, 90 bois, 60 charbon), sac vide");
      w.player.spawn(ox + k + 9.5, oy + k + 3.5);
      window.__o = { ox, oy };
      return best;`);
    console.log("start", JSON.stringify(start));
    await wait(4000);
    c.check("dock: the Trains button", await click("Trains"));
    c.check("lay rails button", await click("Tracer des rails"));
    await drag([0, 0], [16, 0]);
    await drag([16, 0], [16, 7]);
    const laid = await rail();
    if (laid.rails < 22) {
      await over(16, 3);
      await p.screenshot({ path: `${out}/joueur.png` as any });
      console.log("etat", JSON.stringify(await run(`return { mode: w.mode, view: w.player.view, tool: j.tool, aim: j.aim.tile, drawing: j.route.drawing, plan: j.route.plan?.route?.bad?.slice(0, 4), tiles: j.route.plan?.route?.tiles?.length, msg: [...document.querySelectorAll(".jeu-hud [role=status], .jeu-msg, .hud-msg")].map((e) => e.textContent).join(" | ") };`)));
      throw new Error("no rails");
    }
    c.check("rails drawn by dragging", laid.rails >= 22, laid.rails);
    console.log("après les rails", await all());
    const station = async (name: string, dx: number, dy: number) => {
      await click("Trains");
      await p.click(".dk-panel input");
      await p.keyboard.type(name);
      await click("Poser une gare");
      await over(dx, dy);
      await p.mouse.down();
      await p.mouse.up();
      await wait(500);
    };
    await station("La Carrière", 4, 0);
    await station("Le Bourg", 16, 3);
    const two = await rail();
    c.check("two named stations placed by a click", two.stations.join() === "La Carrière,Le Bourg", two.stations);
    console.log("après les gares", await all());
    await click("Trains");
    c.check("+ train", await click("+ train"));
    c.check("its line", await click("Faire la navette"));
    await p.screenshot({ path: `${out}/fenetre-2.png` as any });
    const made = (await rail()).train;
    c.check("a train with a line", !!made && made.stops.length === 2, made && { wagons: made.wagons, stops: made.stops });
    console.log("train acheté", await all());
    await click("✕");
    c.check("loads stone at the first station", await until((t) => cargo(t) >= 40), (await rail()).train?.why ?? "");
    console.log("chargé", await all());
    const kept = await run(`return { state: j.session.state, o: window.__o, pos: [w.player.pos.x, w.player.pos.z] };`);
    await Deno.writeTextFile(saveFile, JSON.stringify(kept));
  } else {
    const kept = JSON.parse(await Deno.readTextFile(saveFile));
    await p.evaluate((kept: any) => {
      const g = globalThis as any;
      g.__jeu.session.state = kept.state;
      g.__o = kept.o;
      g.__w3d.player.spawn(kept.pos[0], kept.pos[1]);
    }, kept);
    await wait(4000);
    c.check("the save brings back the train and its line", (await rail()).train?.stops.length === 2);
    c.check("runs to the town", await until((t) => t.speed > 2));
    await wait(1200);
    await p.screenshot({ path: `${out}/ligne-joueur.png` as any });
    c.check("unloads at the town", await until((t) => t.stop === 1 && cargo(t) === 0), (await rail()).train);
    const paid = await run(`return j.session.state.placed.filter((p) => p.build === "woodpile").map((p) => p.store.map((x) => x.n + " " + x.id).join(", "));`);
    console.log("réserves après", JSON.stringify(paid));
    console.log("livré", await all());
    c.check("comes back", await until((t) => t.stop === 0 && t.waiting));
    await p.screenshot({ path: `${out}/gare.png` as any, clip: { x: 280, y: 80, width: 640, height: 320 } });
    // driving by the keys (the player is put beside the locomotive by the script: walking there is not tried)
    await run(`const h = j.network.trains.heads.get(j.session.state.rail.trains[0].id); w.player.spawn(h.x, h.z + 1.5);`);
    await p.keyboard.press("KeyV");
    await wait(1500);
    const stood = (await rail()).train;
    await p.keyboard.down("KeyW");
    await wait(2500);
    await p.keyboard.up("KeyW");
    await p.keyboard.press("Space");
    const drove = (await rail()).train;
    await p.screenshot({ path: `${out}/conduire.png` as any });
    c.check("V gets in, W drives", stood.gas === 0 && drove.gas === 1 && drove.tiles[Math.round(drove.at)] !== stood.tiles[Math.round(stood.at)], { stood: stood.gas, drove: drove.gas, at: drove.at });
    await p.keyboard.press("KeyV");
    await wait(600);
    c.check("V gets off", (await rail()).train.gas === undefined);
  }
  c.finish();
} finally {
  await b.close();
}
