/**
 * The buildings with the worked-iron look beside the age 1 hut, in the real page, all at work:
 * normal zoom and a closer crop, by day and by night.
 *   deno run -A --no-lock usines.ts <port> <folder of the pictures> <prefix> [set: premier | a | b | c | r | d | e | f | g | h | i]
 */
import puppeteer from "npm:puppeteer-core@23";
const [port, out, prefix = "usines", which = "premier"] = Deno.args, wait = (n: number) => new Promise((r) => setTimeout(r, n));
const b = await puppeteer.launch({ executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1200, height: 800 });
  p.on("pageerror", (x: any) => console.log("RATE page", x.message));
  p.on("console", (m: any) => m.type() === "error" && console.log("CONSOLE", m.text().slice(0, 400)));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.evaluate(() => localStorage.setItem("zeoiso-tuto", "1"));
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 150000 });
  await wait(2500);
  await p.evaluate((which) => {
    const j = (globalThis as any).__jeu, S = j.session, s = S.state, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
    // [piece, tile from the player (east, south), width]
    const sets: Record<string, [string, number, number, number][]> = {
      premier: [["hutte", -3, 1, 2], ["charpentier", -7, -3, 3], ["forge", -2, -3, 3], ["machine_vapeur", 3, -3, 3], ["centrale", -7, 1, 4]],
      a: [["hutte", -3, 1, 2], ["mine_fer", -7, -3, 3], ["poste_pierres", -3, -3, 2], ["bas_fourneau", 0, -3, 2], ["four_briques", 3, -3, 2], ["mine_cuivre", -7, 1, 3]],
      b: [["hutte", -3, 1, 2], ["mine_charbon", -7, -3, 3], ["puits_petrole", -3, -3, 3], ["raffinerie", 1, -3, 3], ["four_chaux", 5, -3, 2]],
      c: [["hutte", -1, 1, 2], ["fonderie_vapeur", -8, -4, 3], ["scierie_vapeur", -4, -4, 3], ["tuyauterie", 1, -4, 3], ["taillerie_engrenages", 5, -4, 3], ["atelier_machines", -8, 0, 3], ["trefilerie", -5, 0, 3], ["usine_circuits", 3, 3, 3], ["plasturgie", -6, 4, 3]],
      d: [["hutte", -1, 1, 2], ["four_alliages", -8, -4, 3], ["atelier_coques", -4, -4, 3], ["champ_solaire", 1, -4, 3], ["usine_carburant", 5, -4, 3], ["chantier_traverses", -8, 0, 3], ["moulin_vapeur", -4, 0, 3], ["four_chaux", 3, -1, 2]],
      e: [["hutte", -1, 1, 2], ["atelier_locomotives", -8, -4, 3], ["wagonnerie", -4, -4, 3], ["serre_cristaux", 1, -4, 3], ["aimanterie", 5, -4, 3], ["atelier_dynamos", -8, 0, 3], ["fabrique_batteries", -4, 0, 3], ["four_chaux", 3, -1, 2]],
      f: [["hutte", -1, 1, 2], ["fromagerie", -8, -4, 3], ["verger", -4, -4, 3], ["lamperie", 1, -4, 3], ["conserverie", 5, -4, 3], ["atelier_locomotives", -8, 0, 3], ["chantier_traverses", -4, 0, 3], ["gare", 2, 0, 4]],
      g: [["hutte", -1, 2, 2], ["base_robots", -9, -5, 3], ["centre_calcul", -5, -5, 3], ["atelier_moteurs", -1, -5, 3], ["laboratoire_radio", 3, -5, 3], ["studio", -9, -1, 3], ["ferblanterie", -5, -1, 3], ["usine_rations", 3, -1, 3]],
      h: [["hutte", -1, 2, 2], ["bureau_depeches", -9, -5, 2], ["cartographe", -5, -5, 3], ["boussolier", -1, -5, 3], ["poulieur", 3, -5, 3], ["caisserie", -9, -1, 3], ["fabrique_encre", -5, -1, 2], ["conserverie_gres", 3, -1, 3], ["poteau", -6, 3, 1]],
      i: [["hutte", -1, 3, 2], ["aeroport", -9, -6, 5], ["pas_de_tir", -3, -6, 5], ["caravanserail", 3, -5, 4], ["port", -7, 1, 4]],
      r: [["hutte", -3, 1, 2], ["puits_petrole", -6, -3, 3], ["raffinerie", -1, -3, 3], ["four_chaux", 4, -3, 2]],
    };
    (sets[which] ?? sets.premier).forEach(([piece, x, y, w], i) => {
      const def = S.rules.builds.find((d: any) => d.id === (piece === "hutte" ? "hut" : null) || d.building === piece);
      if (!def) return console.error("no build for " + piece);
      const cells = Array.from({ length: w * w }, (_, k) => ({ x: X + x + (k % w), y: Y + y + Math.floor(k / w) }));
      s.placed.push({ id: 900 + i, build: def.id, x: X + x, y: Y + y, r: 0, cells, progress: 1, built: true, store: [], input: [], worker: null, supply: null });
    });
    s.nextId = 1000;
    // for the picture every building works
    const m = j.works.moving, set = m.setWorking.bind(m);
    m.setWorking = () => set(() => true);
    S.dispatch({ type: "tick", dt: 0.1 });
  }, which);
  await p.waitForFunction(() => !(globalThis as any).__jeu.works.pending, { timeout: 60000, polling: 500 }).catch(() => console.log("RATE not all drawn"));
  await p.addStyleTag({ content: ".jeu-hud, [class*=tip] { visibility: hidden }" });
  for (const [name, hour] of [["jour", 12], ["nuit", 23]] as const) {
    await p.evaluate((h) => {
      const j = (globalThis as any).__jeu, S = j.session;
      j.works.workingFrom = null;
      S.state.time = ((h - 9 + 24) % 24) / 24 * 24 * 60;
      S.dispatch({ type: "tick", dt: 0.1 });
    }, hour);
    await wait(14000);
    await p.screenshot({ path: `${out}/${prefix}-${name}.png` as any });
    // movement and stop: how many moving pieces change place in half a second, at work then stopped
    if (name === "jour") {
      const moved = () => p.evaluate(async () => {
        const g = (globalThis as any).__jeu.works.moving.group, read = () => g.children.map((m: any) => Array.from(m.instanceMatrix.array.slice(0, m.count * 16)).join());
        const before = read();
        await new Promise((r) => setTimeout(r, 500));
        return `${read().filter((v: string, i: number) => v !== before[i]).length}/${before.length}`;
      });
      console.log("MOVE at work", await moved());
      await p.screenshot({ path: `${out}/${prefix}-move.png` as any });
      await p.evaluate(() => {
        const m = (globalThis as any).__jeu.works.moving;
        m.setWorking = m.constructor.prototype.setWorking.bind(m);
        m.setWorking(() => false);
        m.setWorking = () => false;
      });
      await wait(400);
      console.log("MOVE stopped", await moved(), "smoke", await p.evaluate(() => (globalThis as any).__jeu.works.moving.smoke().length));
      await p.screenshot({ path: `${out}/${prefix}-stop.png` as any });
      await p.evaluate(() => {
        const m = (globalThis as any).__jeu.works.moving, set = m.constructor.prototype.setWorking.bind(m);
        set(() => true);
        m.setWorking = () => set(() => true);
      });
      await wait(400);
    }
    await p.setViewport({ width: 1200, height: 800, deviceScaleFactor: 2.4 });
    await wait(1500);
    await p.screenshot({ path: `${out}/${prefix}-${name}-pres.png` as any, clip: { x: 80, y: 70, width: 1000, height: 560 } });
    await p.setViewport({ width: 1200, height: 800 });
    await wait(500);
    if (name === "jour") console.log(await p.evaluate(() => {
      const w = (globalThis as any).__jeu.works, v = (globalThis as any).__w3d, f = w.fires.fires[0], cam = v.camera;
      const at = f && cam && new (cam.position.constructor)(f.x, f.y, f.z).project(cam);
      return JSON.stringify({ at, f, inScene: !!w.fires.mesh?.parent, visible: w.group.visible, ground: v.player?.pos });
    }));
    console.log("OK", name, await p.evaluate(() => {
      const w = (globalThis as any).__jeu.works;
      return JSON.stringify({ smoke: w.moving.smoke().slice(0, 3), n: w.moving.smoke().length, fires: w.fires.fires.length });
    }));
  }
  // the lime kiln only exists on the ocean world: travel there (the ending is forced) and place it beside the player
  if (which === "f") {
    console.log("OCEAN", await p.evaluate(async () => {
      const j = (globalThis as any).__jeu, S = j.session;
      const put = (building: string, id: number, dx: number, w: number) => {
        const s = S.state, def = S.rules.builds.find((d: any) => d.building === building), X = Math.floor(s.player.x) + dx, Y = Math.floor(s.player.y) - 3;
        if (!def) return false;
        const cells = Array.from({ length: w * w }, (_, k) => ({ x: X + (k % w), y: Y + Math.floor(k / w) }));
        s.placed.push({ id, build: def.id, x: X, y: Y, r: 0, cells, progress: 1, built: true, store: [{ id: "rocket_fuel", n: 60 }], input: [], worker: null, supply: null });
        return true;
      };
      S.state.ended = true;
      const pad = put("pas_de_tir", 990, -8, 5);
      S.dispatch({ type: "travel", planet: "oceane" });
      await new Promise((r) => setTimeout(r, 4000));
      const kiln = put("four_chaux", 991, 2, 3);
      S.state.time = (3 / 24) * 24 * 60;
      S.dispatch({ type: "tick", dt: 0.1 });
      return JSON.stringify({ pad, planet: S.state.planet, kiln });
    }));
    await wait(14000);
    await p.screenshot({ path: `${out}/${prefix}-ocean.png` as any });
  }
} finally { await b.close(); }
