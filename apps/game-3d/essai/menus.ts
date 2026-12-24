/**
 * Essai à la souris des écrans du jeu (Edge sans fenêtre) : titre, nouvelle partie, histoire, pause, paramètres, recherche.
 *   deno run -A --no-lock menus.ts <port> <dossier des captures> <suite> [largeur hauteur]
 * Suites (indépendantes, chacune environ une minute) : titre | pause | recherche | reglages | direct
 */
import { orders } from "./commandes.ts";
import { checker, launch, wait } from "./lib.ts";
const [port, out, suite = "titre", W = "1280", H = "720"] = Deno.args;
await Deno.mkdir(out, { recursive: true });
const b = await launch();
const { check, fail, finish } = checker(suite);
try {
  const p = await b.newPage();
  await p.setViewport({ width: Number(W), height: Number(H) });
  p.on("pageerror", (e: any) => { fail(); console.log("ERREUR PAGE", e.message); });
  p.on("console", (m: any) => m.type() === "error" && !/404/.test(m.text()) && console.log("CONSOLE", m.text().slice(0, 400)));
  const ev = (f: any, ...a: any[]): Promise<any> => p.evaluate(f, ...a);
  const tag = Number(W) === 1280 ? "" : `-${W}`;
  const shot = (n: string) => p.screenshot({ path: `${out}/${suite}-${n}${tag}.png` as any });
  const url = (q: string) => `http://127.0.0.1:${port}/game-3d/?${q}`;
  /** Clique, à la souris, le bouton qui porte ce texte (dans ce qui est visible). */
  const click = async (text: string, scope = ".zm-root") => {
    const r = await ev((text: string, scope: string) => {
      const el = [...document.querySelectorAll(`${scope} button, ${scope} .zr-mini`)].find((e: any) => (text.length === 1 ? e.textContent.trim() === text : e.textContent.trim().startsWith(text)) && e.offsetParent && !e.disabled) as HTMLElement | undefined;
      if (!el) return null;
      el.scrollIntoView({ block: "center" });
      const q = el.getBoundingClientRect();
      return { x: q.left + q.width / 2, y: q.top + q.height / 2 };
    }, text, scope);
    if (!r) throw new Error(`bouton introuvable : ${text}`);
    await p.mouse.click(r.x, r.y);
    await wait(250);
  };
  const visible = (sel: string) => ev((s: string) => { const e = document.querySelector(s) as HTMLElement | null; return !!e && !e.hidden && e.offsetParent !== null; }, sel);
  const jeu = (f: string) => ev(`(() => { const j = globalThis.__jeu, w = globalThis.__w3d; return (${f}); })()`);
  const inGame = () => p.waitForFunction(() => (globalThis as any).__w3d?.mode === "player" && document.querySelector(".jeu-hud:not([hidden])") && (globalThis as any).__jeu?.session, { timeout: 40000 });
  const toTitle = async (q = "") => {
    await p.goto(url(q), { waitUntil: "domcontentloaded" });
    await p.waitForSelector(".zm-loading:not([hidden])", { timeout: 15000 });
  };
  const faster = (sec: number) => ev((n: number) => { for (let i = 0; i < n * 4; i++) (globalThis as any).__jeu.session.dispatch({ type: "tick", dt: 0.25 }); }, sec);

  if (suite === "titre") {
    await toTitle();
    await wait(600);
    const bar = await ev(() => document.querySelector(".zm-loading .zm-bar i")?.getAttribute("style"));
    check("le chargement montre une barre", /width/.test(bar ?? ""), bar);
    await shot("1-chargement");
    await p.waitForSelector(".zm-title:not([hidden])", { timeout: 60000 });
    await wait(2500);
    check("barre de chargement cachée au titre", !(await visible(".zm-loading")));
    check("titre : ZeoIso, Continuer, Nouvelle partie, Paramètres", await ev(() => {
      const t = document.querySelector(".zm-title")!.textContent!;
      return ["ZeoIso", "Continuer", "Nouvelle partie", "Paramètres"].every((x) => t.includes(x));
    }));
    check("sans partie : Continuer grisé", await ev(() => (document.querySelector(".zm-title .zm-btn") as HTMLButtonElement).disabled));
    const cam1 = await jeu("w.camera.position.x.toFixed(2) + ',' + w.camera.position.z.toFixed(2)");
    await wait(1500);
    const cam2 = await jeu("w.camera.position.x.toFixed(2) + ',' + w.camera.position.z.toFixed(2)");
    check("le monde tourne derrière", cam1 !== cam2, [cam1, cam2]);
    await shot("2-titre");
    // nouvelle partie : sans partie gardée, on va droit à l'histoire
    await click("Nouvelle partie");
    await click("Partie normale");
    check("l'histoire s'ouvre (écran 1 sur 5)", await visible(".zm-story"));
    const first = await ev(() => document.querySelector(".zm-story-t")!.textContent);
    await shot("3-histoire");
    for (let i = 2; i <= 5; i++) {
      await p.mouse.click(Number(W) / 2, Number(H) / 2);
      await wait(200);
      const t = await ev(() => document.querySelector(".zm-story-t")!.textContent);
      check(`histoire : écran ${i}`, t !== first && (await visible(".zm-story")), t);
      if (i === 5) await shot("4-histoire-5");
    }
    await p.mouse.click(Number(W) / 2, Number(H) / 2);
    await inGame();
    await wait(2500);
    check("après le dernier clic, le jeu commence", await visible(".jeu-hud"));
    await shot("5-jeu");
    // retour au titre par la pause, puis Continuer garde la partie, Nouvelle partie demande confirmation
    await ev(() => { const s = (globalThis as any).__jeu.session; s.state.inventory.slots = [{ id: "wood", n: 7 }]; s.dispatch({ type: "tick", dt: 0.25 }); });
    await p.keyboard.press("Escape");
    await wait(300);
    await click("Sauver et revenir au titre");
    await p.waitForSelector(".zm-title:not([hidden])", { timeout: 15000 });
    await wait(600);
    const meta = await ev(() => document.querySelector(".zm-meta")!.textContent);
    check("titre après la pause : partie en cours montrée", /Partie en cours/.test(meta), meta);
    check("Continuer est dégrisé", !(await ev(() => (document.querySelector(".zm-title .zm-btn") as HTMLButtonElement).disabled)));
    await shot("6-titre-avec-partie");
    await click("Nouvelle partie");
    await click("Partie normale");
    check("avec une partie : confirmation demandée", await ev(() => document.querySelector(".zm-title")!.textContent!.includes("Effacer")));
    await shot("7-confirmation");
    await click("Non, garder");
    await click("Continuer");
    await inGame();
    await wait(1500);
    check("Continuer reprend la partie (7 bois dans le sac)", (await jeu("j.session.state.inventory.slots[0]?.n")) === 7);
    // nouvelle partie confirmée : sac vide
    await p.keyboard.press("Escape");
    await wait(300);
    await click("Sauver et revenir au titre");
    await p.waitForSelector(".zm-title:not([hidden])", { timeout: 15000 });
    await click("Nouvelle partie");
    await click("Partie normale");
    await p.waitForSelector(".ng-go:not([disabled])", { timeout: 60000 });
    await p.click(".ng-go");
    for (let i = 0; i < 5; i++) { await p.mouse.click(Number(W) / 2, Number(H) / 2); await wait(150); }
    await inGame();
    await wait(1500);
    check("nouvelle partie confirmée : sac vide", (await jeu("j.session.state.inventory.slots.length")) === 0);
    // "Tout débloqué": its own save, everything open, the normal game left as it is
    await p.keyboard.press("Escape");
    await wait(300);
    await click("Sauver et revenir au titre");
    await p.waitForSelector(".zm-title:not([hidden])", { timeout: 15000 });
    const normal = () => ev(() => Object.keys(localStorage).filter((k) => k.startsWith("zeoiso-partie-")).map((k) => localStorage.getItem(k)).join());
    const kept = await normal();
    await wait(600);
    await click("Nouvelle partie");
    const choice = await ev(() => document.querySelector(".zm-title .zm-menu")!.textContent);
    check("Nouvelle partie : le choix du type de partie", /Tout débloqué \(pour tester\)/.test(choice), choice);
    await click("Tout débloqué (pour tester)");
    await inGame();
    await wait(1500);
    check("Tout débloqué : la mention reste à l'écran", await visible(".free-panel"));
    check("Tout débloqué : toutes les recherches faites", await jeu("j.session.state.unlocks.length === j.rules.unlocks.length"));
    await click("Objets", ".free-panel");
    await click("+ 5 habitants", ".free-panel");
    await shot("8-tout-debloque");
    check("Tout débloqué : la partie normale n'a pas bougé", kept === (await normal()));
  }

  if (suite === "pause") {
    await toTitle("direct");
    await inGame();
    await wait(2500);
    await p.keyboard.press("Escape");
    await wait(400);
    check("Échap sans outil ni fenêtre : la pause s'ouvre", await visible(".zm-pause"));
    await shot("1-pause");
    const t1 = await jeu("j.session.state.time"), pos1 = await jeu("w.player.pos.x.toFixed(3)+','+w.player.pos.z.toFixed(3)");
    await p.keyboard.down("KeyW");
    await wait(1800);
    await p.keyboard.up("KeyW");
    const t2 = await jeu("j.session.state.time"), pos2 = await jeu("w.player.pos.x.toFixed(3)+','+w.player.pos.z.toFixed(3)");
    check("le temps du jeu est arrêté", t1 === t2, [t1, t2]);
    check("le personnage ne bouge pas", pos1 === pos2, [pos1, pos2]);
    await click("Reprendre");
    check("Reprendre ferme la pause", !(await visible(".zm-pause")));
    await wait(1500);
    const t3 = await jeu("j.session.state.time");
    check("le temps repart", t3 > t2, [t2, t3]);
    // un outil en main : Échap annule l'outil, ne met pas en pause
    await p.keyboard.press("KeyC");
    await wait(200);
    await p.keyboard.press("Escape");
    await wait(300);
    check("Échap avec un outil : pas de pause", !(await visible(".zm-pause")) && !(await jeu("j.hasTool")));
    // beside the crashed capsule E searches it instead of opening the bag: take it off this game
    await jeu("j.session.state.placed = j.session.state.placed.filter((q) => q.build !== 'capsule')");
    // le sac ouvert : Échap le ferme
    await p.keyboard.press("KeyE");
    await wait(300);
    check("E ouvre le sac", await visible(".jeu-bag"));
    await p.keyboard.press("Escape");
    await wait(300);
    check("Échap ferme le sac, sans pause", !(await visible(".jeu-bag")) && !(await visible(".zm-pause")));
    await p.keyboard.press("Escape");
    await wait(300);
    check("Échap encore : la pause", await visible(".zm-pause"));
    // paramètres depuis la pause
    await click("Paramètres");
    await wait(300);
    await shot("2-parametres");
    check("paramètres ouverts depuis la pause", await visible(".zm-wide"));
    await p.keyboard.press("Escape");
    await wait(300);
    check("Échap ferme les paramètres, pas la pause", !(await visible(".zm-wide")) && (await visible(".zm-pause")));
    // sauvegardes : 3 emplacements, fichier abîmé refusé, fichier bon rechargé
    const cost = await ev(() => {
      const s = (globalThis as any).__jeu.session, times: number[] = [];
      for (let i = 0; i < 30; i++) { const t = performance.now(); s.save(); s.autoSave(); times.push(performance.now() - t); }
      times.sort((a, b) => a - b);
      // a big game: the same save with 5000 paths and 3000 harvested plants
      const small = s.state, big = structuredClone(small), sizes = [JSON.stringify(small).length], slow: number[] = [];
      for (let i = 0; i < 5000; i++) big.paths[`${i},${-i}`] = 1;
      for (let i = 0; i < 3000; i++) big.harvested[`${-i},${i}`] = 1;
      s.state = big;
      for (let i = 0; i < 15; i++) { const t = performance.now(); s.save(); s.autoSave(); slow.push(performance.now() - t); }
      sizes.push(JSON.stringify(big).length);
      s.state = small;
      for (let i = 0; i < 3; i++) s.autoSave();
      s.save();
      slow.sort((a, b) => a - b);
      return { median: +times[15].toFixed(2), max: +times[29].toFixed(2), bigMedian: +slow[7].toFixed(2), bigMax: +slow[14].toFixed(2), sizes };
    });
    console.log("enregistrement (principal + automatique), ms :", JSON.stringify(cost));
    check("enregistrer prend moins d'une image (16 ms)", cost.median < 16 && cost.bigMedian < 16, cost);
    await click("Sauvegardes");
    check("3 sauvegardes automatiques affichées", (await ev(() => document.querySelectorAll(".zm-auto").length)) === 3);
    await shot("2c-sauvegardes");
    const state = () => jeu("JSON.stringify(j.session.state)") as Promise<string>;
    const before = await state();
    const pick = async (name: string, text: string) => {
      await Deno.writeTextFile(`${out}/${name}`, text);
      await ((await p.$(".zm-save-file")) as any).uploadFile(`${out}/${name}`);
      await wait(400);
    };
    await pick("abime.json", before.slice(0, 80));
    check("fichier abîmé refusé avec une phrase", await ev(() => !!document.querySelector(".zm-save-error")?.textContent?.includes("abîmé")));
    check("la partie en cours n'a pas bougé", (await state()) === before);
    await shot("2d-fichier-abime");
    await click("Retour");
    const other = JSON.parse(before);
    other.inventory.slots = [{ id: "bark", n: 9 }];
    await pick("bon.json", JSON.stringify(other));
    // loading a save goes through the title, then opens a new session: wait for that one, not the old one
    await ev(() => ((globalThis as any).__before = (globalThis as any).__jeu.session));
    await click("Oui, charger");
    await p.waitForFunction(() => { const g = globalThis as any; return g.__jeu.session && g.__jeu.session !== g.__before; }, { timeout: 20000 });
    await inGame();
    await wait(1500);
    check("fichier bon : la partie chargée est là", (await jeu("j.session.state.inventory.slots[0]?.n")) === 9);
    await p.keyboard.press("Escape");
    await wait(400);
    await click("Sauver et revenir au titre");
    await p.waitForSelector(".zm-title:not([hidden])", { timeout: 15000 });
    check("retour au titre", true);
    await shot("3-titre-retour");
  }

  if (suite === "recherche") {
    await toTitle("direct");
    await inGame();
    await wait(2500);
    await ev(() => {
      const s = (globalThis as any).__jeu.session;
      s.state.inventory.slots = [{ id: "tablet", n: 3 }, { id: "bark", n: 12 }];
    });
    await p.keyboard.press("KeyT");
    await wait(500);
    check("T ouvre la fenêtre de recherche", await visible(".zm-research"));
    await p.click(".zr-all"); // the tree is behind "Tout voir"
    const cards = await ev(() => [...document.querySelectorAll(".zr-card")].map((c: any) => [c.dataset.id, c.className.replace("zr-card ", "")]));
    check("une carte par recherche", cards.length === await ev(() => (globalThis as any).__jeu.session.rules.unlocks.length), cards.length);
    await shot("1-arbre");
    check("pont est bloquée (il faut la hotte)", cards.find((c: any) => c[0] === "pont")[1].startsWith("blocked"), cards);
    const mins = await ev(() => [...document.querySelectorAll(".zr-card")].every((c: any) => c.getBoundingClientRect().width > 0 && [...c.querySelectorAll("*")].every((e: any) => parseFloat(getComputedStyle(e).fontSize) >= 14)));
    check("texte d'au moins 14 px dans les cartes", mins);
    const fit = await ev(() => { const r = document.querySelector(".zr-panel")!.getBoundingClientRect(); return r.bottom <= innerHeight && r.right <= innerWidth && r.left >= 0 && r.top >= 0; });
    check("la fenêtre tient dans l'écran", fit);
    const hoverCard = await ev(() => { const q = document.querySelector(".zr-card[data-id=mines]")!.getBoundingClientRect(); return { x: q.left + 30, y: q.top + 20 }; });
    await p.mouse.click(hoverCard.x, hoverCard.y);
    await wait(250);
    const det = await ev(() => document.querySelector(".zr-detail")!.textContent);
    check("le côté gauche montre la recherche choisie", /mines/i.test(det), det);
    // lancer la hotte (5 tablettes : on en a 3, elle attend le reste)
    await p.click(".zr-card[data-id=hotte]");
    await p.click(".zr-go [data-start=hotte]");
    check("la recherche est lancée", (await jeu("j.session.state.research?.unlock")) === "hotte");
    await faster(8);
    await wait(500);
    await shot("2-en-cours");
    check("barre d'avancement dans la carte", await ev(() => !!document.querySelector(".zr-card.running .zm-bar i")));
    await p.keyboard.press("Escape");
    await wait(300);
    check("Échap ferme la fenêtre", !(await visible(".zm-research")));
    check("la petite barre est en haut de l'écran de jeu", await visible(".zm-mini"));
    await shot("3-petite-barre");
    // les tablettes arrivent : la hotte se finit, le pont devient possible
    await ev(() => { const s = (globalThis as any).__jeu.session; s.state.inventory.slots = [{ id: "tablet", n: 9 }]; });
    await faster(40);
    await wait(400);
    check("la hotte est découverte", (await jeu("j.session.state.unlocks")).includes("hotte"));
    await p.keyboard.press("KeyT");
    await wait(400);
    const kinds = await ev(() => Object.fromEntries([...document.querySelectorAll(".zr-card")].map((c: any) => [c.dataset.id, c.className.replace("zr-card ", "").split(" ")[0]])));
    check("hotte découverte, pont possible", kinds.hotte === "known" && kinds.pont === "possible", kinds);
    await shot("4-hotte-finie");
    await p.keyboard.press("KeyT");
    await wait(300);
    check("T referme la fenêtre", !(await visible(".zm-research")));
    await orders(p, check, shot); // the orders of the capsule (commandes.ts)
  }

  if (suite === "reglages") {
    await toTitle();
    await p.waitForSelector(".zm-title:not([hidden])", { timeout: 60000 });
    await wait(1500);
    await click("Paramètres");
    await wait(300);
    await shot("1-parametres");
    check("paramètres ouverts depuis le titre", await visible(".zm-wide"));
    await click("Basse");
    // luminosité : on tire le curseur de la souris
    const sl = await ev(() => { const q = document.querySelector("#zs-brightness")!.getBoundingClientRect(); return { x: q.left, y: q.top + q.height / 2, w: q.width }; });
    await p.mouse.click(sl.x + sl.w * 0.9, sl.y);
    await click("Remettre par défaut");
    check("remettre par défaut", (await ev(() => JSON.parse(localStorage.getItem("zeoiso-reglages")!).quality)) === "moyenne");
    await click("Basse");
    await p.mouse.click(sl.x + sl.w * 0.9, sl.y);
    const bright = await ev(() => JSON.parse(localStorage.getItem("zeoiso-reglages")!).brightness);
    check("la luminosité change et est gardée", bright > 1.2, bright);
    const expo = await jeu("w.renderer.toneMappingExposure");
    check("la luminosité est appliquée au moteur", Math.abs(expo - 0.5 * bright) < 0.001, [expo, bright]);
    await p.mouse.click(sl.x + sl.w * 0.5, sl.y);
    // texte plus grand
    const ts = await ev(() => { const q = document.querySelector("#zs-textScale")!.getBoundingClientRect(); return { x: q.left, y: q.top + q.height / 2, w: q.width }; });
    await p.mouse.click(ts.x + ts.w * 0.5, ts.y);
    const scale = await ev(() => getComputedStyle(document.documentElement).getPropertyValue("--zt"));
    check("la taille du texte s'applique tout de suite", Number(scale) > 1.1, scale);
    await shot("2-texte-grand");
    await p.mouse.click(ts.x, ts.y);
    // une touche changée : le sac -> B (déjà prise par la liste des bâtiments) donne un avertissement
    const key = (id: string) => p.click(`.zs-key button[data-action=${id}]`);
    await key("sac");
    check("la touche attend un appui", await ev(() => document.body.textContent!.includes("Appuie sur une touche")));
    await p.keyboard.press("KeyB");
    await wait(200);
    const warn = await ev(() => [...document.querySelectorAll(".zs-key em")].map((e) => e.textContent));
    check("avertissement si une touche sert deux fois", warn.length === 2 && /sert aussi/.test(warn[0]), warn);
    await shot("3-touches-en-double");
    await key("sac");
    await p.keyboard.press("KeyM");
    await wait(200);
    check("M est réservée à la carte", await ev(() => document.querySelector(".zs-keys")!.textContent!.includes("réservée à la carte")));
    await key("sac");
    await p.keyboard.press("KeyI");
    await wait(200);
    check("plus d'avertissement", (await ev(() => document.querySelectorAll(".zs-key em").length)) === 0);
    const keys = await ev(() => JSON.parse(localStorage.getItem("zeoiso-reglages")!).keys);
    check("la touche choisie est gardée", keys.sac === "KeyI" && keys.construire === "KeyB", keys);
    await ev(() => {
      const v = document.querySelector<HTMLInputElement>("#zs-musicVolume")!;
      v.value = "0.25";
      v.dispatchEvent(new Event("input", { bubbles: true }));
      v.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await ev(() => document.querySelector<HTMLButtonElement>("#zs-muted")!.click());
    // the real WebAudio: count the sources started, and the errors of the page
    const errors: string[] = [];
    p.on("pageerror", (e: unknown) => errors.push(String(e)));
    await p.evaluateOnNewDocument(() => {
      const w = window as any;
      w.started = 0;
      for (const C of [OscillatorNode, AudioBufferSourceNode]) {
        const start = C.prototype.start;
        C.prototype.start = function (this: any, ...a: any[]) {
          w.started++;
          return (start as any).apply(this, a);
        };
      }
    });
    // recharger : tout est gardé
    await p.reload({ waitUntil: "domcontentloaded" });
    await p.waitForSelector(".zm-title:not([hidden])", { timeout: 60000 });
    const after = await ev(() => JSON.parse(localStorage.getItem("zeoiso-reglages")!));
    check("après rechargement : qualité basse gardée", after.quality === "basse", after.quality);
    check("après rechargement : volume et coupure du son gardés", after.musicVolume === 0.25 && after.muted === true, [after.musicVolume, after.muted]);
    const scale2 = await ev(() => getComputedStyle(document.documentElement).getPropertyValue("--zt"));
    check("après rechargement : taille du texte appliquée", Math.abs(Number(scale2) - after.textScale) < 0.001, [scale2, after.textScale]);
    const shadows = await jeu("w.effects.shadows");
    check("après rechargement : qualité basse = sans ombres dans le moteur", shadows === false, shadows);
    await click("Paramètres");
    const pressed = await ev(() => [...document.querySelectorAll(".zs-seg[aria-label=\"Qualité\"] button")].map((b: any) => b.getAttribute("aria-pressed")));
    check("l'écran montre la qualité gardée", pressed.join() === "true,false,false", pressed);
    const started = () => ev(() => (window as any).started as number);
    check("son coupé : rien ne sonne", (await started()) === 0, await started());
    await ev(() => document.querySelector<HTMLButtonElement>("#zs-muted")!.click());
    await p.mouse.click(5, 5);
    await ev(() => document.querySelector<HTMLButtonElement>("#zs-muted")!.click());
    await ev(() => document.querySelector<HTMLButtonElement>("#zs-muted")!.click());
    check("son remis : un clic de menu sonne", (await started()) > 0, await started());
    check("aucune erreur de la page", errors.length === 0, errors);
    await shot("4-apres-rechargement");
    // la touche changée sert dans le jeu, après rechargement
    await toTitle("direct");
    await inGame();
    await wait(2500);
    await p.keyboard.press("KeyE");
    await wait(300);
    // the game alone keeps the game view all the time, as in Factorio
    await p.keyboard.press("KeyV");
    check("dans le jeu, la vue reste celle du jeu", (await jeu("w.player.view")) === "top");
    check("l'ancienne touche E ne fait plus rien", !(await visible(".jeu-bag")));
    await p.keyboard.press("KeyI");
    await wait(300);
    check("la nouvelle touche I ouvre le sac", await visible(".jeu-bag"));
    const small = () => ev(() => [...document.querySelectorAll<HTMLElement>(".jeu-hud *")].filter((e) => e.offsetParent && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) && parseFloat(getComputedStyle(e).fontSize) < 18).map((e) => `${e.className || e.tagName}:${getComputedStyle(e).fontSize}`));
    const bag = await small();
    await shot("4-sac");
    await p.keyboard.press("KeyI");
    await p.keyboard.press("KeyH");
    await wait(300);
    const help = await small();
    await shot("5-aide");
    console.log("textes sous 18 px :", JSON.stringify([...new Set([...bag, ...help])]));
    check("aucun texte sous 18 px (sac et aide)", bag.length + help.length === 0);
  }

  if (suite === "grand-texte") {
    // textes à 150 % : tout doit encore tenir dans l'écran
    await p.evaluateOnNewDocument(() => localStorage.setItem("zeoiso-reglages", JSON.stringify({ textScale: 1.5, quality: "basse" })));
    await toTitle("direct");
    await inGame();
    await wait(2000);
    await ev(() => { (globalThis as any).__jeu.session.state.inventory.slots = [{ id: "tablet", n: 3 }]; });
    await p.keyboard.press("KeyT");
    await wait(500);
    const fit = (sel: string) => ev((s: string) => { const r = document.querySelector(s)!.getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1 && r.left >= -1 && r.top >= -1; }, sel);
    check("recherche à 150 % : la fenêtre tient", await fit(".zr-panel"));
    await shot("1-recherche-150");
    await p.keyboard.press("Escape");
    await wait(300);
    await p.keyboard.press("Escape");
    await wait(400);
    check("pause à 150 % : le panneau tient", await fit(".zm-pause .zm-panel"));
    await shot("2-pause-150");
    await click("Paramètres");
    await wait(300);
    check("paramètres à 150 % : la fenêtre tient", await fit(".zm-wide"));
    await shot("2b-parametres-150");
    await p.keyboard.press("Escape");
    await wait(300);
    // le livre : une page allumée
    await ev(() => { const g = globalThis as any; localStorage.setItem(`zeoiso-livre-${g.__jeu.worldId()}`, JSON.stringify(["pierre_gravee", "capsule"])); });
    await click("Livre de la civilisation");
    await wait(300);
    const pages = await ev(() => [document.querySelectorAll(".zl-page").length, document.querySelectorAll(".zl-page.on").length]);
    check("livre : 12 pages, 2 trouvées, les autres en ???", pages[0] === 12 && pages[1] === 2 && (await ev(() => document.querySelectorAll(".zl-page:not(.on) b")[0].textContent)) === "???", pages);
    await shot("3-livre-150");
    check("livre : la fenêtre tient", await fit(".zm-wide"));
  }

  if (suite === "direct") {
    const t = Date.now();
    await toTitle("direct");
    await inGame();
    check("?direct entre dans la partie sans le titre", !(await visible(".zm-title")), `${(Date.now() - t) / 1000} s`);
    await wait(1500);
    await shot("1-jeu");
  }
} catch (e) {
  fail();
  console.log("ECHEC", (e as Error).message);
  try { await (await b.pages())[0]?.screenshot({ path: `${out}/${suite}-echec.png` as any }); } catch { /* rien */ }
} finally {
  await b.close();
}
finish();
