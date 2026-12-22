/**
 * The first buildings in the real page, at the normal zoom, by day and by night.
 *   deno run -A --no-lock premiers.ts <port> <folder of the pictures> [village]
 */
import puppeteer from "npm:puppeteer-core@23";
const [port, out, what = "camp"] = Deno.args, wait = (n: number) => new Promise((r) => setTimeout(r, n));
const b = await puppeteer.launch({ executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1200, height: 800 });
  p.on("pageerror", (x: any) => console.log("RATE page", x.message));
  p.on("console", (m: any) => m.type() === "error" && console.log("CONSOLE", m.text().slice(0, 400)));
  await p.goto(`http://127.0.0.1:${port}/game-3d/?direct`, { waitUntil: "domcontentloaded" });
  await p.evaluate(() => localStorage.setItem("zeoiso-tuto", "1"));
  await p.waitForFunction(() => (globalThis as any).__jeu?.session && document.querySelector(".jeu-hud"), { timeout: 60000 });
  await wait(2500);
  await p.evaluate((all) => {
    const j = (globalThis as any).__jeu, S = j.session, s = S.state, X = Math.floor(s.player.x), Y = Math.floor(s.player.y);
    // [piece, tile from the player (east, south), width]; "village": the whole first camp
    const camp = [["hutte", -4, -3, 2], ["feu_de_camp", -1, -2, 1], ["tas_de_bois", 2, -2, 1]];
    const village = [["hutte", -8, -6, 2], ["hutte", -5, -7, 2], ["hutte", -8, -2, 2], ["feu_de_camp", -3, -2, 1], ["totem_clan", -2, -5, 2], ["tas_de_bois", 1, -2, 1], ["pierre_plate", -4, 1, 1],
      ["poste_pierres", 2, -6, 2], ["poste_fibres", 5, -4, 2], ["poste_cueilleur", -8, 2, 2], ["relais", 1, 3, 2], ["ecole", -3, 3, 3], ["cueilleur_lin", 7, -1, 2], ["glaisiere", 4, 2, 3]];
    // one town for each later age: eight buildings on a loose grid round the player
    const ages: Record<string, string[]> = {
      "3": ["maison_colombages", "forge", "charpenterie", "four_pain", "entrepot", "roue_eau", "beffroi", "bas_fourneau_cuivre"],
      "5": ["poulieur", "caisserie", "cartographe", "fromagerie", "entrepot_tri", "caravanserail", "tour_guet", "phare"],
      "7": ["fabrique_encre", "wagonnerie", "gare", "moulin_vapeur", "ferblanterie", "conserverie", "atelier_locomotives", "bureau_depeches"],
      "9": ["raffinerie", "centre_calcul", "immeuble", "usine_circuits", "champ_solaire", "puits_petrole", "plasturgie", "usine_rations"],
    };
    const town = (ages[all] ?? []).map((p, i) => [p, -10 + (i % 4) * 5, i < 4 ? -6 : 2, 3]);
    (town.length ? town : all === "village" ? village : camp).forEach(([piece, x, y, w]: any, i: number) => {
      const def = S.rules.builds.find((d: any) => d.id === (piece === "hutte" ? "hut" : null) || d.building === piece);
      if (!def) return console.error("no build for " + piece);
      const cells = Array.from({ length: w * w }, (_, k) => ({ x: X + x + (k % w), y: Y + y + Math.floor(k / w) }));
      s.placed.push({ id: 900 + i, build: def.id, x: X + x, y: Y + y, r: 0, cells, progress: 1, built: true, store: piece === "tas_de_bois" ? [{ id: "wood", n: 999 }] : [], input: [], worker: null, supply: null });
    });
    // one row of each kind of path under the village
    if (all === "village") ["earth", true, "stone"].forEach((kind, k) => {
      for (let i = -9 + k * 4; i < -5 + k * 4; i++) for (const dy of [1, 2]) if (i < -3 || i > 2 || k === 1) s.paths[`${X + i},${Y - 4 + dy}`] = kind;
    });
    s.nextId = 1000;
    S.dispatch({ type: "tick", dt: 0.1 });
  }, what);
  await p.waitForFunction(() => !(globalThis as any).__jeu.works.pending, { timeout: 60000, polling: 500 }).catch(() => console.log("RATE not all drawn"));
  // the hints and the panels out of the way
  await p.addStyleTag({ content: ".jeu-hud, [class*=tip] { visibility: hidden }" });
  for (const [name, hour] of ([["jour", 12], ["nuit", 23]] as const).slice(0, /\d/.test(what) ? 1 : 2)) {
    // the calendar starts at 9 h: state.time alone gives the hour
    await p.evaluate((h) => {
      const S = (globalThis as any).__jeu.session;
      S.state.time = ((h - 9 + 24) % 24) / 24 * 24 * 60;
      S.dispatch({ type: "tick", dt: 0.1 });
    }, hour);
    await wait(3000);
    await p.screenshot({ path: `${out}/${what}-${name}.png` as any });
    console.log("OK", name);
  }
} finally { await b.close(); }
