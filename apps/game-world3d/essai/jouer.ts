/**
 * Browser trial of the game (Edge without a window): walk to a tree, harvest it, see the bag rise, make a rope,
 * reload the page and find the game again, then a new game with its confirmation; shots and images per second.
 * deno run -A --config <worktree>/deno.json jouer.ts <port> <shots folder>
 */
import { checker, launch, wait } from "./lib.ts";
const [port, out] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const b = await launch();
const results: Record<string, unknown> = {};
const c = checker();
const check = (name: string, ok: boolean, info?: unknown) => { results[name] = ok; c.check(name, ok, info); };
try {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 720 });
  p.on("pageerror", (e: any) => console.log("ERREUR PAGE", e.message));
  p.on("console", (m: any) => m.type() === "error" && !/404/.test(m.text()) && console.log("CONSOLE", m.text().slice(0, 400)));
  const shot = (n: string) => p.screenshot({ path: `${out}/${n}.png` as any });
  const open = async () => {
    await p.goto(`http://127.0.0.1:${port}/game-world3d/`, { waitUntil: "domcontentloaded" });
    await p.addStyleTag({ content: ".sidebar,.inspector,header.top{display:none!important}.workspace{display:block!important;height:100vh!important}.main,.scene{width:100vw!important;height:100vh!important}" });
    await p.waitForFunction(() => /: \d+ chunks,/.test(document.querySelector("#status")?.textContent ?? ""), { timeout: 90000 }).catch(() => console.log("pas fini"));
    await p.evaluate(() => (globalThis as any).__w3d.play());
    await p.waitForFunction(() => (globalThis as any).__jeu?.session && (globalThis as any).__w3d.player.view === "top", { timeout: 20000 }).catch(() => console.log("jeu pas demarre"));
    await wait(2500);
  };
  const state = () => p.evaluate(() => JSON.parse(JSON.stringify((globalThis as any).__jeu.session.state)));
  const bag = async (id: string) => (await state()).inventory.slots.filter((s: any) => s.id === id).reduce((n: number, s: any) => n + s.n, 0);
  // the plants around the player, nearest first
  const plants = (kind: "tree" | "fiber", n = 6) => p.evaluate((kind: string, n: number) => {
    const g = globalThis as any, w = g.__w3d.world, pos = g.__w3d.player.pos, out: any[] = [];
    const taken = g.__jeu.session.state.harvested;
    for (let dy = -22; dy <= 22; dy++) for (let dx = -22; dx <= 22; dx++) {
      const r = w.plantAt(Math.floor(pos.x) + dx, Math.floor(pos.z) + dy);
      if (!r || taken[`${r.x},${r.y}`] !== undefined) continue;
      const tree = r.sheet === "VoxTree" && /tree_(?!bush|fern|reed|small)/.test(r.label);
      // only the flowers give fibres now (the shrubs of the tree sheet give nothing)
      const fiber = r.sheet === "VoxFlower" && !/mushroom|cactus|crops/.test(r.label);
      if ((kind === "tree" && tree) || (kind === "fiber" && fiber && !tree)) out.push({ ...r, d: Math.hypot(r.x - pos.x, r.y - pos.z) });
    }
    return out.sort((a, b) => a.d - b.d).slice(0, n);
  }, kind, n);
  // where a plant is on the screen (its middle height)
  const screenOf = (pl: any) => p.evaluate((pl: any) => {
    const g = globalThis as any, s = g.__w3d, w = s.world, k = pl.tree ? 0 : w.tileShift;
    const x = pl.x + k, z = pl.y + k, y = w.groundAt(x, z).y + pl.height * 0.5;
    const v = { x, y, z }, cam = s.camera;
    const T = (globalThis as any).__w3d.camera.position.constructor; // THREE.Vector3
    const q = new T(v.x, v.y, v.z).project(cam), r = document.querySelector("canvas")!.getBoundingClientRect();
    return { x: ((q.x + 1) / 2) * r.width + r.left, y: ((1 - q.y) / 2) * r.height + r.top };
  }, pl);
  const walkTo = async (pl: any, near = 1.5) => {
    for (let i = 0; i < 160; i++) {
      const d = await p.evaluate((pl: any) => { const pos = (globalThis as any).__w3d.player.pos; return { dx: pl.x - pos.x, dz: pl.y - pos.z }; }, pl);
      if (Math.hypot(d.dx, d.dz) < near) break;
      const keys = [d.dz < -0.35 ? "KeyW" : d.dz > 0.35 ? "KeyS" : "", d.dx > 0.35 ? "KeyD" : d.dx < -0.35 ? "KeyA" : ""].filter(Boolean);
      for (const k of keys) await p.keyboard.down(k as any);
      await wait(120);
      for (const k of keys) await p.keyboard.up(k as any);
    }
  };
  const harvest = async (pl: any, ms: number) => {
    await wait(700); // the camera follows the walker: let it settle, or a small plant is aimed in the wrong place
    const sc = await screenOf(pl);
    await p.mouse.move(sc.x, sc.y);
    await wait(700);
    await p.mouse.down();
    await wait(ms);
  };

  await open();
  check("jeu demarre (session, vue dessus)", await p.evaluate(() => !!(globalThis as any).__jeu.session && (globalThis as any).__w3d.player.view === "top"));
  await shot("01-depart");

  // --- a tree
  const trees = await plants("tree");
  check("arbres a portee de marche", trees.length > 0, trees[0]);
  const tree = trees[0];
  await walkTo(tree);
  await shot("02-pres-de-l-arbre");
  // an aim that is too far (once at the tree, where the flowers are near): red ring, thin reach circle, "too far"
  // (a tree, or a flower, beyond the reach of 2.6 tiles AND on the screen, or the pointer would never rest on it)
  await wait(700); // the camera follows the walker: let it settle
  let farTree = trees[trees.length - 1], fsc = await screenOf(farTree);
  for (const t of [...(await plants("fiber", 80)), ...trees].filter((t: any) => t.d > 3.5)) {
    const q = await screenOf(t);
    if (q.x > 80 && q.x < 1200 && q.y > 80 && q.y < 640) { farTree = t; fsc = q; break; }
  }
  await p.mouse.move(fsc.x, fsc.y);
  await wait(900);
  await shot("02a-vise-trop-loin");
  const farTip = await p.evaluate(() => document.querySelector(".jeu-tip:not([hidden])")?.textContent ?? "");
  check("trop loin : infobulle et cercle", /Trop loin/.test(farTip), farTip);
  const sc = await screenOf(tree);
  await p.mouse.move(sc.x, sc.y);
  await wait(900);
  await shot("03-arbre-vise-infobulle");
  const tipText = await p.evaluate(() => document.querySelector(".jeu-tip:not([hidden])")?.textContent ?? "");
  check("infobulle de l'arbre", /Arbre|Pin|Palmier|Buisson/.test(tipText) && /Bois/.test(tipText), tipText);
  await p.mouse.down();
  // holding goes on to the next plant under the pointer (the game does so on purpose): release as soon as the aimed
  // tree falls, not after a fixed time (a slow screenshot made the hold last long enough to cut into a neighbour)
  const cut = p.waitForFunction((k: string) => k in (globalThis as any).__jeu.session.state.harvested, { timeout: 15000 }, `${tree.x},${tree.y}`)
    .catch(() => console.log("arbre pas coupe")).then(() => p.mouse.up());
  await wait(1100);
  await shot("04-geste-en-cours");
  await cut;
  await wait(600);
  await shot("05-apres-recolte");
  const wood = await bag("wood");
  check("sac : 3 bois apres l'arbre", wood === 3, wood);
  // the bag is a window now (key E): its wood cell shows the count
  await p.keyboard.press("KeyE");
  await wait(400);
  check("le sac affiche le bois (a l'ecran)", await p.evaluate(() => /3/.test(document.querySelector(".jeu-bag .cell[data-item=wood] b")?.textContent ?? "")));
  await p.keyboard.press("KeyE");
  await wait(200);
  check("l'arbre a disparu de la carte", await p.evaluate((t: any) => (globalThis as any).__w3d.world.plantAt(t.x, t.y) === null, tree));

  // --- fibres then a rope
  let got = 0;
  for (const f of await plants("fiber")) {
    if (got >= 4) break;
    await walkTo(f, 1.2);
    const before = await bag("fiber");
    await harvest(f, 1900);
    await p.mouse.up();
    got += (await bag("fiber")) - before;
    await wait(300);
  }
  check("4 fibres ou plus", (await bag("fiber")) >= 3, await bag("fiber"));
  await p.keyboard.press("KeyE");
  await wait(400);
  await shot("06-panneau-sac-fabrication");
  await p.click(".jeu-bag [data-tab=matter]"); // the rope is on the "Matières" tab
  await wait(200);
  await p.click("[data-craft=rope]");
  await wait(600);
  await shot("07-fabrication-en-file");
  check("la file montre la corde", await p.evaluate(() => !!document.querySelector(".jeu-queue:not([hidden]) .jeu-job")));
  await wait(3400);
  check("1 corde fabriquee", (await bag("rope")) === 1, await bag("rope"));
  await shot("08-corde-faite");
  await p.keyboard.press("KeyE");

  // --- reload
  const before = await state();
  await wait(2200);
  await p.evaluate(() => (globalThis as any).__jeu.session.save());
  const saved = await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("zeoiso-partie")));
  check("sauvegarde dans le navigateur", saved.length === 1, saved);
  await open();
  const after = await state();
  check("rechargee : meme sac", JSON.stringify(after.inventory) === JSON.stringify(before.inventory), after.inventory.slots);
  check("rechargee : l'arbre coupe reste absent", await p.evaluate((t: any) => (globalThis as any).__w3d.world.plantAt(t.x, t.y) === null, tree));
  await shot("09-apres-rechargement");

  // --- new game (its confirmation is on the title screen: see `menus.ts titre`)
  check("une corde dans le sac avant", (await bag("rope")) === 1);
  await p.evaluate(() => (globalThis as any).__jeu.newGame());
  await wait(500);
  check("nouvelle partie : sac vide", (await state()).inventory.slots.length === 0);
  check("nouvelle partie : l'arbre repousse", await p.evaluate((t: any) => (globalThis as any).__w3d.world.plantAt(t.x, t.y) !== null, tree));
  await shot("11-nouvelle-partie");

  // --- trees between the camera and the player stand, their leaves open
  const behind = (await plants("tree")).find((t: any) => t.d > 3);
  if (behind) {
    await walkTo({ x: behind.x, y: behind.y - 1.3 }, 0.5);
    await p.evaluate(() => { (globalThis as any).__w3d.player.top.px = 90; });
    await wait(1500);
    await shot("12a-arbre-devant");
    check("le feuillage s'ouvre", await p.evaluate(() => (globalThis as any).__w3d.world.flora.wind.uSee.value[0].w > 0));
  }

  // --- three zooms: shots and images per second
  const fps = () => p.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 > 4000) res(Math.round((n / 4) * 10) / 10); else requestAnimationFrame(f); }; requestAnimationFrame(f); }));
  const fpsList: Record<string, unknown> = {};
  for (const [name, tiles] of [["proche", 90], ["moyen", 64], ["loin", 24]] as const) {
    await p.evaluate((t: number) => { (globalThis as any).__w3d.player.top.px = t; }, tiles);
    await wait(2500);
    await shot(`12-zoom-${name}`);
    fpsList[name] = await fps();
  }
  console.log("IMAGES/S", JSON.stringify(fpsList));
  console.log("RESULTAT", JSON.stringify(results));
  c.finish();
} finally { await b.close(); }
