/**
 * Essai dans le navigateur des gestes du joueur : barre rapide 1 à 9, pipette (touche A), pose en série,
 * Ctrl+Z / Ctrl+Y, fanions, panneau de production (P), alertes, inventaire (E) et quêtes (J).
 * deno run -A --no-lock gestes.ts <port> <dossier des captures>
 */
import puppeteer from "npm:puppeteer-core@23";
const [port, out] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const b = await puppeteer.launch({ executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
let rate = 0;
const check = (n: string, ok: boolean, info: unknown = "") => {
  if (!ok) rate++;
  console.log(ok ? "OK  " : "RATE", n, typeof info === "string" ? info : JSON.stringify(info));
};
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  p.on("pageerror", (e: any) => console.log("ERREUR PAGE", e.message));
  p.on("console", (m: any) => m.type() === "error" && !/404/.test(m.text()) && console.log("CONSOLE", m.text().slice(0, 600)));
  const ev = (f: any, ...a: any[]): Promise<any> => p.evaluate(f, ...a);
  const shot = (n: string) => p.screenshot({ path: `${out}/${n}.png` as any });
  await p.goto(`http://127.0.0.1:${port}/game-world3d/`, { waitUntil: "domcontentloaded" });
  await p.addStyleTag({ content: ".sidebar,.inspector,header.top{display:none!important}.workspace{display:block!important;height:100vh!important}.main,.scene{width:100vw!important;height:100vh!important}" });
  await p.waitForFunction(() => /: \d+ chunks,/.test(document.querySelector("#status")?.textContent ?? ""), { timeout: 45000 }).catch(() => console.log("pas fini"));
  await ev(() => { localStorage.clear(); });
  await ev(() => (globalThis as any).__w3d.play());
  await p.waitForFunction(() => (globalThis as any).__jeu?.session, { timeout: 15000 });
  await wait(1500);
  const spot = await ev(() => {
    const g = globalThis as any, j = g.__jeu, s = j.session.state, pos = g.__w3d.player.pos, w = g.__w3d.world;
    s.inventory.slots = [["wood", 20], ["wood", 20], ["wood", 20], ["stone", 20], ["stone", 20], ["fiber", 20], ["rope", 10], ["tablet", 5]].map(([id, n]) => ({ id, n }));
    let best: any = null;
    for (let y = -40; y < 40; y++) for (let x = -40; x < 40; x++) {
      const X = Math.floor(pos.x) + x, Y = Math.floor(pos.z) + y, cells = [];
      for (let b = 0; b < 5; b++) for (let a = 0; a < 9; a++) cells.push({ x: X + a, y: Y + b });
      const q0 = j.works.groundOf(cells);
      if (!q0 || !q0.dry || q0.slope > 0.9) continue;
      let trees = 0;
      for (let b = -4; b < 9; b++) for (let a = 4; a < 13; a++) { if (a < 9 && b >= 0 && b < 5) continue; const q = w.plantAt(X + a, Y + b); if (q?.tree && Math.hypot(a - 7, b - 1) < 5) trees++; }
      const d = Math.hypot(x, y);
      if (trees >= 7 && (!best || d < best.d)) best = { x: X, y: Y, d, trees };
    }
    if (best) for (let b = 0; b < 5; b++) for (let a = 0; a < 9; a++) if (w.plantAt(best.x + a, best.y + b)) s.harvested[`${best.x + a},${best.y + b}`] = null;
    j.syncTaken();
    if (best) g.__w3d.player.spawn(best.x + 4.5, best.y + 3.5);
    return best;
  });
  check("terrain plat avec arbres", !!spot, spot);
  if (!spot) Deno.exit(1);
  await wait(2000);
  const X = spot.x, Y = spot.y;
  const at = (x: number, z: number) => ev((x: number, z: number) => {
    const s = (globalThis as any).__w3d, T = s.camera.position.constructor, y = s.world.groundAt(x, z).y;
    const q = new T(x, y, z).project(s.camera), r = document.querySelector("canvas")!.getBoundingClientRect();
    return { x: ((q.x + 1) / 2) * r.width + r.left, y: ((1 - q.y) / 2) * r.height + r.top };
  }, x, z);
  const st = () => ev(() => JSON.parse(JSON.stringify((globalThis as any).__jeu.session.state)));
  const hand = () => ev(() => { const t = (globalThis as any).__jeu.tool; return t ? (t.kind === "path" ? "path" : t.id) : null; });
  const bag = (s: any) => JSON.stringify(s.inventory);
  const press = async (code: string, mods: string[] = []) => {
    for (const m of mods) await p.keyboard.down(m as any);
    await p.keyboard.press(code as any);
    for (const m of mods.reverse()) await p.keyboard.up(m as any);
    await wait(150);
  };
  const click = async (x: number, z: number, opts: any = {}) => {
    const q = await at(x, z);
    await p.mouse.move(q.x, q.y);
    await wait(250);
    await p.mouse.click(q.x, q.y, opts);
    await wait(200);
  };
  const slots = () => ev(() => (globalThis as any).__jeu.hotbar.slots);

  // ---------- G3 : barre rapide ----------
  await press("KeyB");
  for (const id of ["campfire", "hut", "woodpile", "gatherer"]) { await p.click(`[data-build=${id}]`); await wait(100); }
  await press("Escape");
  let s = await st();
  check("choisir au menu range seul dans la barre", JSON.stringify(await slots()) === JSON.stringify(["campfire", "hut", "woodpile", "gatherer", null, null, null, null, null]), await slots());
  await press("KeyB"); // ferme le menu
  await press("Digit1");
  check("touche 1 : le feu en main", (await hand()) === "campfire", await hand());
  await press("Digit1");
  check("touche 1 encore : on le lâche", (await hand()) === null);
  await press("Digit3");
  check("touche 3 : la réserve en main", (await hand()) === "woodpile", await hand());
  await shot("g3-01-barre-fantome");
  await press("Escape");

  // ---------- poser, Ctrl+Z, Ctrl+Y ----------
  let n0 = (await st()).placed.length, b0 = bag(await st());
  await press("Digit1");
  await click(X + 3.5, Y + 1.5);
  s = await st();
  check("pose du feu avec la barre", s.placed.length === n0 + 1 && (await hand()) === null, s.placed.length);
  const bAfter = bag(s);
  await press("KeyZ", ["Control"]);
  s = await st();
  check("Ctrl+Z : le feu part, le sac revient au même compte", s.placed.length === n0 && bag(s) === b0, [s.placed.length, bag(s) === b0]);
  await press("KeyY", ["Control"]);
  s = await st();
  check("Ctrl+Y : le feu revient, le sac est payé de nouveau", s.placed.length === n0 + 1 && bag(s) === bAfter);
  await press("Escape");

  // ---------- pipette sur un bâtiment tourné ----------
  await press("Digit2");
  await press("KeyR");
  await press("KeyR");
  await click(X + 1, Y + 1);
  s = await st();
  const hut = s.placed.find((x: any) => x.build === "hut");
  check("hutte posée, tournée de 2", !!hut && hut.r === 2, hut?.r);
  await press("Escape");
  const q = await at(X + 1, Y + 1);
  await p.mouse.move(q.x, q.y);
  await wait(250);
  await press("KeyQ"); // la touche A de l'AZERTY
  check("pipette sur la hutte : même bâtiment, même rotation", (await hand()) === "hut" && (await ev(() => (globalThis as any).__jeu.turn)) === 2, [await hand(), await ev(() => (globalThis as any).__jeu.turn)]);
  const v = await at(X + 6.5, Y + 1.5);
  await p.mouse.move(v.x, v.y);
  await wait(200);
  await press("KeyQ");
  check("pipette dans le vide : on lâche", (await hand()) === null);

  // ---------- pose en série : Maj, puis la ligne tirée à la souris ----------
  await press("Digit3");
  n0 = (await st()).placed.length;
  await p.keyboard.down("Shift");
  await click(X + 0.5, Y + 4.5);
  await click(X + 1.5, Y + 4.5);
  await p.keyboard.up("Shift");
  s = await st();
  check("Maj + clic : deux réserves, la main reste pleine", s.placed.length === n0 + 2 && (await hand()) === "woodpile", [s.placed.length - n0, await hand()]);
  await press("Escape");
  await press("KeyZ", ["Control"]);
  await press("KeyZ", ["Control"]);
  s = await st();
  check("Ctrl+Z deux fois : les deux réserves repartent", s.placed.length === n0, s.placed.length - n0);
  await press("Digit3");
  const a = await at(X + 2.5, Y + 4.5);
  await p.mouse.move(a.x, a.y);
  await wait(250);
  await p.mouse.down();
  for (const x of [3.5, 4.5, 5.5, 6.5]) { const c = await at(X + x, Y + 4.5); await p.mouse.move(c.x, c.y, { steps: 5 }); await wait(120); }
  await shot("g3-02-ligne-en-cours");
  await p.mouse.up();
  await wait(300);
  s = await st();
  check("clic tenu et glissé : une ligne de 5 réserves", s.placed.length === n0 + 5 && (await hand()) === "woodpile", [s.placed.length - n0, await hand()]);
  await press("Escape");
  await shot("g3-03-ligne-posee");
  await press("KeyZ", ["Control"]);
  s = await st();
  check("Ctrl+Z défait toute la ligne", s.placed.length === n0, s.placed.length - n0);

  // ---------- Maj + chiffre range l'outil en main ; clic droit vide ----------
  await press("KeyC");
  await press("Digit6", ["Shift"]);
  check("Maj + 6 : le sentier rangé dans la case 6", (await slots())[5] === "path", await slots());
  await press("Escape");
  const cell = await ev(() => { const r = document.querySelector(".jeu-hotbar [data-slot='5']")!.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await p.mouse.click(cell.x, cell.y, { button: "right" });
  await wait(200);
  check("clic droit sur la case 6 : vidée", (await slots())[5] === null, await slots());
  // un fantôme refusé dit pourquoi
  await press("Digit1");
  await click(X + 0.5, Y + 1.5, { button: "left" }); // sur la hutte : sol pris
  const msg = await ev(() => document.querySelector(".jeu-msg")?.textContent);
  check("pose refusée : la raison est dite", /sol|pris/i.test(msg ?? ""), msg);
  await press("Escape");
  await press("Digit3");
  await click(X + 5.5, Y + 3.5);
  await press("Digit4");
  await click(X + 8, Y + 1);
  console.log("poste:", await ev(() => document.querySelector(".jeu-msg")?.textContent), await hand());

  // ---------- on bâtit tout (E), un habitant arrive ----------
  await ev(() => { const j = (globalThis as any).__jeu; for (const p of j.session.state.placed) { p.built = true; p.progress = 1; } j.syncWorks(0, true); });
  await ev((x: number, z: number) => (globalThis as any).__w3d.player.spawn(x, z), X + 4.5, Y + 3.5);
  const faster = (sec: number) => ev((n: number) => { for (let i = 0; i < n * 4; i++) (globalThis as any).__jeu.session.dispatch({ type: "tick", dt: 0.25 }); }, sec);
  // ---------- chemins : trois gestes pour relier hutte, poste et réserve ----------
  await press("KeyC");
  const drag = async (pts: number[][], opts: { button?: "left" | "right"; shift?: boolean; shotBefore?: string; key?: string } = {}) => {
    const a = await at(pts[0][0], pts[0][1]);
    await p.mouse.move(a.x, a.y);
    await wait(80);
    if (opts.shift) await p.keyboard.down("Shift");
    await p.mouse.down({ button: opts.button ?? "left" });
    for (const [x, z] of pts.slice(1)) { const c = await at(x, z); await p.mouse.move(c.x, c.y, { steps: 6 }); await wait(120); }
    if (opts.key) { await p.keyboard.press(opts.key as any); await wait(150); }
    if (opts.shotBefore) await shot(opts.shotBefore);
    await p.mouse.up({ button: opts.button ?? "left" });
    if (opts.shift) await p.keyboard.up("Shift");
    await wait(250);
    console.log("  geste", JSON.stringify(opts), "main:", await hand(), "cases:", Object.keys((await st()).paths).length, "msg:", await ev(() => document.querySelector(".jeu-msg")?.textContent));
  };
  const nPaths = async () => Object.keys((await st()).paths).length;
  const tileHas = async (t: string) => !!(await st()).paths[t];
  // geste 1 : de la hutte au poste (on part de la hutte : le tracé s'accroche au bord)
  await drag([[X + 0.5, Y + 0.5], [X + 4.5, Y + 2.5], [X + 7.5, Y + 0.5]], { shotBefore: "route-01-fantome-hutte-poste" });
  const n1 = await nPaths();
  check("geste 1 : hutte vers poste, un chemin posé d'un coup", n1 >= 5, n1);
  const s1 = await st();
  const hutP = s1.placed.find((x: any) => x.build === "hut"), gatP = s1.placed.find((x: any) => x.build === "gatherer");
  console.log("bâtiments", JSON.stringify(s1.placed.map((x: any) => [x.build, x.cells[0]])));
  const side = (pl: any) => pl.cells.some((c: any) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => s1.paths[`${c.x + dx},${c.y + dy}`]));
  check("le chemin touche la hutte et le poste par un côté", side(hutP) && side(gatP));
  check("aucune diagonale : chaque case touche une autre par un côté", Object.keys(s1.paths).every((k) => { const [x, y] = k.split(",").map(Number); return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => s1.paths[`${x + dx},${y + dy}`]); }));
  // geste 2 : du poste à la réserve
  await drag([[X + 7.5, Y + 0.5], [X + 5.5, Y + 3.5]], { shotBefore: "route-02-fantome-poste-reserve" });
  const n2 = await nPaths();
  check("geste 2 : poste vers réserve", n2 > n1, [n1, n2]);
  // R : l'autre coude (le fantôme change, on regarde le tracé avant de relâcher)
  
  await drag([[X + 5.5, Y + 3.5], [X + 1.5, Y + 3.5], [X + 0.5, Y + 4.5]], { key: "KeyR", shotBefore: "route-03-autre-coude" });
  const n3 = await nPaths();
  check("geste 3 : réserve vers hutte, chemin posé", n3 > n2, [n2, n3]);
  await shot("route-04-trois-gestes");
  // une rangée de 6 cases libres (ni arbre, ni rocher, ni eau, ni chemin, ni bâtiment)
  const row = await ev((X: number, Y: number) => {
    const j = (globalThis as any).__jeu, w = (globalThis as any).__w3d.world, st = j.session.state;
    const taken = new Set<string>([...Object.keys(st.paths), ...st.placed.flatMap((q: any) => q.cells.map((c: any) => `${c.x},${c.y}`))]);
    let best: any = null;
    for (let y = Y - 10; y < Y + 16; y++) for (let x = X - 10; x < X + 18; x++) {
      let ok = true;
      for (let i = 0; i < 6 && ok; i++) {
        const t = { x: x + i, y }, q = w.plantAt(t.x, t.y);
        ok = !taken.has(`${t.x},${t.y}`) && !(q && (q.tree || q.sheet === "VoxRock")) && j.works.groundOf([t])?.dry === true && !j.works.blocked([t]);
      }
      const d = Math.hypot(x - X, y - Y);
      if (ok && (!best || d < best.d)) best = { x, y, d };
    }
    return best;
  }, X, Y);
  console.log("rangée libre", JSON.stringify(row));
  // Maj : la ligne droite
  const nA = await nPaths();
  const keysA = new Set(Object.keys((await st()).paths));
  await drag([[row.x + 0.5, row.y + 0.5], [row.x + 4.5, row.y + 1.5]], { shift: true, shotBefore: "route-07-ligne-droite" });
  const sB = await st();
  const ys = new Set(Object.keys(sB.paths).filter((k) => !keysA.has(k)).map((k) => k.split(",")[1]));
  check("Maj : une ligne droite (une seule rangée)", (await nPaths()) === nA + 5 && ys.size === 1, [...ys]);
  // un arbre sur le trajet : rien n'est posé, le jeu dit pourquoi
  const tree = await ev((X: number, Y: number) => {
    const w = (globalThis as any).__w3d.world;
    for (let y = Y + 5; y < Y + 8; y++) for (let x = X - 4; x < X + 12; x++) { const q = w.plantAt(x, y); if (q?.tree && !w.plantAt(x - 1, y)?.tree && !w.plantAt(x + 1, y)?.tree) return { x, y }; }
    return null;
  }, X, Y);
  if (tree) {
    const nT = await nPaths();
    await ev(() => { const m = document.querySelector(".jeu-msg"); if (m) { m.textContent = ""; m.className = "jeu-msg"; } });
    await drag([[tree.x - 1.5, tree.y + 0.5], [tree.x + 2.5, tree.y + 0.5]], { shift: true, shotBefore: "route-05-case-rouge" });
    const msg2 = await ev(() => document.querySelector(".jeu-msg")?.textContent);
    check("arbre sur le trajet : rien posé, la raison est dite", (await nPaths()) === nT && /arbre|rocher/i.test(msg2 ?? ""), msg2);
  } else console.log("pas d'arbre isolé trouvé pour le test de la case rouge");
  // effacer : clic droit glissé (même geste, en rouge)
  const nE = await nPaths();
  await drag([[row.x + 0.5, row.y + 0.5], [row.x + 3.5, row.y + 0.5]], { button: "right", shotBefore: "route-06-effacer" });
  check("clic droit glissé : 4 cases effacées", (await nPaths()) === nE - 4, [nE, await nPaths()]);
  // Échap pendant le tracé : rien n'est posé et la main garde le sentier
  const nX = await nPaths();
  const a0 = await at(row.x + 0.5, row.y + 0.5);
  await p.mouse.move(a0.x, a0.y);
  await p.mouse.down();
  const a1 = await at(row.x + 4.5, row.y + 0.5);
  await p.mouse.move(a1.x, a1.y, { steps: 5 });
  await press("Escape");
  await p.mouse.up();
  await wait(200);
  check("Échap annule le tracé, l'outil reste en main", (await nPaths()) === nX && (await hand()) === "path", [await hand(), (await nPaths()) - nX]);
  await press("Escape");
  let go = false;
  for (let i = 0; i < 24 && !go; i++) { await faster(5); go = (await st()).citizens.some((c: any) => c.phase === "toDepot"); }
  check("la partie tourne : un habitant porte", go);
  await faster(60);

  // ---------- G2 : fanions des quatre humeurs ----------
  // des postes de plus : le monde d'essai n'a pas assez d'arbres, on copie le poste bâti dans l'état pour voir les humeurs
  await ev((X: number, Y: number) => {
    const j = (globalThis as any).__jeu, s = j.session.state, post = s.placed.find((p: any) => p.build === "gatherer");
    const add = (build: string, a: number, b: number, built: boolean, extra: any = {}) => {
      const cells = [0, 1, 2, 3].map((i) => ({ x: X + a + (i % 2), y: Y + b + Math.floor(i / 2) }));
      s.placed.push({ ...JSON.parse(JSON.stringify(post)), id: s.nextId++, build, x: cells[0].x, y: cells[0].y, cells, built, progress: built ? 1 : 0.4, worker: null, ...extra });
    };
    add("gatherer", 3, -2, true, { empty: "plants_regrow" }); // les plantes repoussent : il attend (jaune)
    add("gatherer", 6, -2, true, { empty: "plants_gone" }); // plus de plantes : bloqué (rouge)
    add("hut", 0, 3, false); // un chantier (bleu)
    j.syncWorks(0, true);
  }, X, Y);
  await wait(900);
  await shot("g2-01-fanions");
  const looks = await ev(() => {
    const w = (globalThis as any).__jeu.works;
    return [...w.lights.values()].map((m: any) => m.userData.key);
  });
  console.log("fanions", JSON.stringify(looks));
  check("fanions : vert, jaune, rouge et bleu a l'ecran", ["work|", "wait|", "stuck|wood", "site|"].every((k) => looks.includes(k)), looks);
  // info-bulle d'un poste, après 0,4 s
  const post = (await st()).placed.find((x: any) => x.build === "gatherer");
  const pq = await at(post.cells[0].x + 1, post.cells[0].y + 1);
  await p.mouse.move(pq.x, pq.y);
  await wait(900);
  await shot("g2-02-info-bulle");
  // panneau de production
  await press("KeyP");
  await wait(1300);
  await shot("g2-03-production");
  const rows = await ev(() => [...document.querySelectorAll(".jeu-flows tr[data-item]")].map((r: any) => [r.dataset.item, r.querySelector(".made").textContent, r.querySelector(".used").textContent, r.querySelector(".stock").textContent]));
    console.log("panneau", JSON.stringify(rows));
  check("le panneau P montre des lignes", rows.length > 0, rows);
  await press("KeyP");
  // alertes : un clic amène la caméra
  const al = await ev(() => [...document.querySelectorAll(".jeu-alerts .alert")].map((x: any) => x.textContent));
  console.log("alertes", JSON.stringify(al));
  check("alertes : 1 à 3 lignes", al.length >= 1 && al.length <= 3, al);
  const f0 = await ev(() => (globalThis as any).__w3d.player.top.focus.toArray());
  await ev(() => (document.querySelector(".jeu-alerts .alert") as HTMLElement | null)?.click());
  await wait(900);
  const f1 = await ev(() => (globalThis as any).__w3d.player.top.focus.toArray());
  check("clic sur l'alerte : la caméra bouge", Math.hypot(f1[0] - f0[0], f1[2] - f0[2]) > 0.5, [f0, f1]);
  await shot("g2-04-alerte-camera");
  await ev(() => (globalThis as any).__w3d.player.spawn((globalThis as any).__w3d.player.pos.x + 0.3, (globalThis as any).__w3d.player.pos.z));
  await wait(600);

  // ---------- inventaire (E) ----------
  await ev((x: number, z: number) => (globalThis as any).__w3d.player.spawn(x, z), X + 4.5, Y + 3.5);
  await ev(() => { const j = (globalThis as any).__jeu; j.session.state.placed = j.session.state.placed.filter((q: any) => q.built); j.syncWorks(0, true); }); // le chantier d'essai part : E ouvrirait sinon le travail
  await wait(500);
  await press("KeyE");
  await wait(300);
  const invOuvert = await ev(() => !document.querySelector<HTMLElement>(".jeu-bag")!.hidden);
  check("E ouvre la grande fenêtre du sac", invOuvert);
  await p.hover(".jeu-bag .left .grid .cell:not(.empty)");
  await wait(200);
  const invInfo = await ev(() => document.querySelector(".jeu-bag .info-box")!.textContent);
  check("survol : nom et usage", /\S+.{12,}/.test(invInfo ?? ""), invInfo);
  await shot("inv-01-sac-et-fabrication");
  const invOnglets = await ev(() => [...document.querySelectorAll(".jeu-bag .tabs button")].map((b: any) => b.textContent));
  check("trois onglets : Outils, Matières, Savoir", JSON.stringify(invOnglets) === JSON.stringify(["Outils", "Matières", "Savoir"]), invOnglets);
  await ev(() => { const sl = (globalThis as any).__jeu.session.state.inventory; sl.slots = sl.slots.filter((x: any) => x.id !== "fiber").concat([{ id: "fiber", n: 20 }]); });
  await wait(400);
  await p.click(".jeu-bag [data-tab=matter]");
  await wait(150);
  const invF0 = await ev(() => (globalThis as any).__jeu.session.state.queue.length);
  const clickNode = (sel: string, shiftKey = false) => ev((sel: string, shiftKey: boolean) => document.querySelector(sel)!.dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey })), sel, shiftKey);
  await clickNode(".jeu-bag [data-craft=rope]");
  await wait(150);
  const invF1 = await ev(() => (globalThis as any).__jeu.session.state.queue.length);
  await clickNode(".jeu-bag [data-craft=rope]", true);
  await wait(150);
  const invF2 = await ev(() => (globalThis as any).__jeu.session.state.queue.length);
  check("clic : 1 corde ; Maj + clic : 5 de plus", invF1 === invF0 + 1 && invF2 === invF1 + 5, [invF0, invF1, invF2]);
  await shot("inv-02-onglet-matieres");
  await p.click(".jeu-bag [data-tab=know]");
  await wait(150);
  await shot("inv-03-onglet-savoir");
  // le même instant avant et après : la file de fabrication ne bouge pas entre les deux
  const sorted = await ev(() => {
    const tot = () => { const a: any = {}; for (const s of (globalThis as any).__jeu.session.state.inventory.slots) a[s.id] = (a[s.id] ?? 0) + s.n; return JSON.stringify(Object.entries(a).sort()); };
    const avant = tot();
    (document.querySelector(".jeu-bag [data-sort]") as HTMLElement).click();
    return { avant, apres: tot() };
  });
  check("Ranger : mêmes quantités", sorted.avant === sorted.apres, sorted);
  await wait(200);
  await press("Escape");
  const invPile = (await st()).placed.find((x: any) => x.build === "woodpile");
  const dq = await at(invPile.cells[0].x + 0.5, invPile.cells[0].y + 0.5);
  await p.mouse.move(dq.x, dq.y);
  await wait(300);
  await p.mouse.click(dq.x, dq.y);
  await wait(400);
  check("réserve ouverte : son contenu à côté du sac", await ev(() => !!document.querySelector(".jeu-bag .col.depot .cell[data-take]")));
  await shot("inv-04-reserve-a-cote");
  const invStock = () => ev(() => (globalThis as any).__jeu.session.state.placed.find((x: any) => x.build === "woodpile").store.reduce((n: number, x: any) => n + x.n, 0));
  const invN0 = await invStock();
  await clickNode(".jeu-bag .depot .cell[data-take]");
  await wait(200);
  check("clic sur la réserve : une pile prise", (await invStock()) < invN0, [invN0, await invStock()]);
  await press("Escape");

  // ---------- quêtes (J) ----------
  await press("KeyJ");
  await wait(300);
  const jOuvert = await ev(() => !document.querySelector<HTMLElement>(".jeu-journal")!.hidden);
  const jQuetes = await ev(() => [...document.querySelectorAll(".jeu-journal .quest")].map((q: any) => q.className));
  check("J ouvre le journal : faites, en cours, à venir", jOuvert && jQuetes.some((c: string) => c.includes("done")) && jQuetes.some((c: string) => c.includes("now")) && jQuetes.some((c: string) => c.includes("later")), jQuetes);
  const jAide = await ev(() => document.querySelector(".jeu-journal .quest.now small")?.textContent);
  check("la quête en cours dit quelle touche utiliser", !!jAide && jAide.length > 10, jAide);
  await shot("quetes-01-journal");
  await press("KeyJ");
  // une quête qui se finit : la fête dure deux secondes, le jeu n'est pas bloqué
  await ev(() => { const j = (globalThis as any).__jeu; j.session.state.stats.produced.stone = 3; j.session.dispatch({ type: "tick", dt: 0.25 }); });
  await wait(500);
  const fete = await ev(() => { const c = document.querySelector<HTMLElement>(".jeu-cheer")!; return { visible: !c.hidden, bloque: getComputedStyle(c).pointerEvents, txt: c.textContent }; });
  check("quête finie : la bannière s'affiche sans prendre la souris", fete.visible && fete.bloque === "none", fete);
  await shot("quetes-02-fete");
  await wait(2200);
  check("la bannière part après 2 secondes", await ev(() => document.querySelector<HTMLElement>(".jeu-cheer")!.hidden));

  // ---------- images par seconde ----------
  const fps = await ev(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 > 3000 ? res(Math.round(n / 3)) : requestAnimationFrame(f); }; requestAnimationFrame(f); }));
  console.log("IMAGES/S", fps);
  console.log(rate ? `${rate} RATE` : "TOUT EST BON");
} finally { await b.close(); }
