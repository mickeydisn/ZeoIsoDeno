/* =====================================================================
   ÉCRAN — l'interface. Elle utilise le bloc, elle ne le modifie jamais.
   ===================================================================== */
{
  "use strict";
  const EMPREINTE = "bf778b36c5d6be7e"; // celle du bloc d'origine (bloc-sons.js)
  const A = Atelier, SR = 44100;
  // kept here: the game's engine, loaded after by the tab Musique, deletes the global (atelier/close.js)
  const SONS_DEPART = globalThis.SONS_DEPART;
  const $ = (id) => document.getElementById(id);
  const h = (balise, props, ...enfants) => {
    const e = document.createElement(balise);
    for (const [k, v] of Object.entries(props || {})) {
      if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (k === "class") e.className = v; else if (k in e && k !== "list" && k !== "style") e[k] = v; else if (v !== false && v != null) e.setAttribute(k, v === true ? "" : v);
    }
    e.append(...enfants.filter((x) => x != null && x !== false));
    return e;
  };
  const lire = (k, d) => { try { return JSON.parse(localStorage.getItem("atelier-sons:" + k)) ?? d; } catch { return d; } };
  const ecrire = (k, v) => { try { localStorage.setItem("atelier-sons:" + k, JSON.stringify(v)); } catch { /* sans mémoire locale, la page marche quand même */ } };
  const copie = (x) => JSON.parse(JSON.stringify(x));
  const borne = A.outils.borne;
  let minuterieToast;
  const dire = (t) => { $("toast").textContent = t; $("toast").classList.add("vu"); clearTimeout(minuterieToast); minuterieToast = setTimeout(() => $("toast").classList.remove("vu"), 3200); };
  const pause = () => new Promise((r) => setTimeout(r));
  const hote = globalThis.claude && typeof globalThis.claude.use === "function" ? globalThis.claude : null;

  /* ---------- dessins ---------- */
  const COULEURS = { "Mes sons": "#e2a53a", Gestes: "#d9925f", Menus: "#8fb0e6", Machines: "#c3bda9", Nature: "#8fbf6a", Film: "#d58aa0", "Rétro": "#e6cf5a", Instruments: "#b79be0", "Dans le jeu": "#7fc2b4" };
  const ICONES = { Instruments: "M6 12.500V3.500l7-1.500v9M6 12.500a2 2 0 1 1-4 0 2 2 0 0 1 4 0zM13 11a2 2 0 1 1-4 0 2 2 0 0 1 4 0z", "Dans le jeu": "M2 12.500 8 9l6 3.500L8 16zM4.500 8 8 6l3.500 2M8 1v5", "Mes sons": "M8 13.5 2.8 8.4a3.2 3.2 0 0 1 4.6-4.5l.6.6.6-.6a3.2 3.2 0 0 1 4.6 4.5z", Gestes: "M3 14 9.5 7.5M7 3.5c3-2 5.5-1 7 1.5l-3.2 3.2L7 4.5z", Menus: "M2.5 3h11v10h-11zM5 6h6M5 9h4", Machines: "M8 5.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M12.6 3.4l-1.4 1.4M4.8 11.2l-1.4 1.4", Nature: "M13.5 2.5C6 2.5 3 6 3 10c0 1 .3 2 .8 2.8C8 13 13.5 11 13.5 2.5zM2.5 14 8 8", Film: "M2 4h12v8H2zM5 4v8M11 4v8M2 8h3M11 8h3", "Rétro": "M4.5 5h7a3 3 0 0 1 3 3.5c-.3 3-2.5 3.5-4 1.5h-5c-1.5 2-3.700 1.5-4-1.5a3 3 0 0 1 3-3.5zM5.5 6.800v2.400M4.300 8h2.400M10.800 8h.1",
    mots: "M3 13l1-3 7-7 2 2-7 7zM9.5 4.5l2 2", micro: "M8 1.5a2 2 0 0 1 2 2v4a2 2 0 0 1-4 0v-4a2 2 0 0 1 2-2zM3.5 7.5a4.5 4.5 0 0 0 9 0M8 12v2.5", de: "M3 3h10v10H3zM5.800 5.800h.1M10.200 10.200h.1M8 8h.1", eclat: "M8 1.5l1.600 4.900L14.5 8l-4.900 1.600L8 14.5 6.400 9.600 1.5 8l4.900-1.600z", retour: "M6 3 2.5 6.5 6 10M2.5 6.5H10a3.5 3.5 0 0 1 0 7H7", avant: "M10 3l3.5 3.5L10 10M13.5 6.5H6a3.5 3.5 0 0 0 0 7h3", coeur: "M8 2v8M4.5 7 8 10.5 11.5 7M2.5 13.5h11", garder: "M4 2h8v12l-4-3-4 3z" };
  const svg = (vue, classe, ...traits) => { const n = "http://www.w3.org/2000/svg", v = document.createElementNS(n, "svg"); v.setAttribute("viewBox", vue); v.setAttribute("aria-hidden", "true"); v.setAttribute("class", classe); for (const t of traits) { const p = document.createElementNS(n, "path"); for (const [k, x] of Object.entries(t)) p.setAttribute(k, x); v.append(p); } return v; };
  const icone = (nom) => svg("0 0 16 16", "ico", { d: ICONES[nom], fill: "none", stroke: "currentColor", "stroke-width": 1.6, "stroke-linecap": "round", "stroke-linejoin": "round" });
  const cube = (c) => { const k = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), t = (m) => `rgb(${k.map((v) => Math.round(v * m)).join()})`; return svg("0 0 20 22", "cube", { d: "M10 1 19 5.5 10 10 1 5.5z", fill: t(1) }, { d: "M1 5.5 10 10V21L1 16.5z", fill: t(0.62) }, { d: "M19 5.5 10 10V21l9-4.5z", fill: t(0.42) }); };
  const PALETTE = ["#d9925f", "#8fbf6a", "#8fb0e6", "#e6cf5a", "#d58aa0", "#c3bda9", "#7fc2b4", "#b79be0"];
  const couleurGen = (id) => PALETTE[[...id].reduce((a, x) => a + x.charCodeAt(0), 0) % PALETTE.length];
  const remplir = (i) => i.style.setProperty("--v", (i.value - i.min) / (i.max - i.min) * 100 + "%");
  addEventListener("input", (e) => { if (e.target.type === "range") remplir(e.target); }, true);

  /* ---------- bibliothèque ---------- */
  const base = new Map(SONS_DEPART.map((s) => [s.id, A.valider(s).recette]));
  let miens = new Map();
  const incomplets = new Set(); // sons qui utilisent un vrai enregistrement absent de cet appareil
  const lireRecette = (id, s) => {
    const v = A.valider(s); if (v.erreurs.some((e) => e.includes("vrai-"))) { incomplets.add(id); if (!v.ok) return A.valider({ ...s, couches: [{ gen: "bruit", muet: true }] }).recette; } else incomplets.delete(id);
    return v.ok ? v.recette : null;
  };
  let scenes = new Map(Object.entries(lire("scenes", {})));
  const tous = () => new Map([...base, ...miens]);
  // les sons et les instruments du jeu (iso-config/game-sounds), donnés par la page musique (jeu.ts)
  const jeu = new Map();
  let avantDuJeu = null;
  const attente = new Set(lire("attente", []));
  let db = null;
  const noter = () => { ecrire("sons", { ...lire("sons", {}), ...Object.fromEntries([...miens].filter(([id]) => !incomplets.has(id))) }); const g = lire("sons", {}); for (const id of Object.keys(g)) if (!miens.has(id)) delete g[id]; ecrire("sons", g); ecrire("scenes", Object.fromEntries(scenes)); ecrire("attente", [...attente]); };
  const envoyer = async (coll, id, valeur) => {
    const cle = coll + "/" + id;
    if (!db) { if (valeur) attente.add(cle); else attente.delete(cle); noter(); return; }
    try { if (valeur) await db.doc(cle).set({ json: JSON.stringify(valeur), maj: Date.now() }); else await db.doc(cle).delete(); attente.delete(cle); }
    catch { if (valeur) attente.add(cle); dire("Gardé sur cet appareil seulement"); }
    noter();
  };
  if (hote) Promise.all([hote.use("db"), VraisSons.pret]).then(([d]) => {
    if (!d) return;
    db = d;
    const suivre = (coll, lireUn, poser) => d.collection(coll).onSnapshot((snap) => {
      if (snap.metadata && snap.metadata.fromCache) return;
      const m = new Map();
      snap.docs.forEach((x) => { try { const v = lireUn(JSON.parse(x.data().json), x.id); if (v) m.set(x.id, v); } catch { /* fiche illisible : on passe */ } });
      const avant = coll === "sons" ? miens : scenes;
      for (const c of attente) { const [k, id] = c.split("/"); if (k === coll && avant.has(id)) { m.set(id, avant.get(id)); envoyer(coll, id, avant.get(id)); } }
      poser(m); noter();
    }, () => { db = null; });
    suivre("sons", (s, id) => lireRecette(id, s), (m) => { miens = m; dessinerListe(); if (onglet === "brancher") dessinerBrancher(); });
    suivre("scenes", (s) => (s && Array.isArray(s.pistes) ? s : null), (m) => { scenes = m; if (onglet === "scene" && !sceneSale) dessinerScene(); });
  }).catch(() => {});

  /* ---------- état ---------- */
  let r = copie(base.get("couper-bois"));
  let onglet = "sons", cat = lire("cat", "Gestes"), propre = JSON.stringify(r), histo = [propre], ici = 0;
  let son = null, spectreFixe = null, seule = -1, zone = -1, mode = "sculpte", point = 3;

  /* ---------- audio ---------- */
  let ac = null, noeuds = null, source = null, depart = 0, duree = 0, enBoucle = false, voulu = false;
  const audio = () => {
    if (!ac) {
      ac = new (globalThis.AudioContext || globalThis.webkitAudioContext)({ latencyHint: "interactive" });
      const eq = A.eqBase.map((_, i) => { const f = ac.createBiquadFilter(); f.type = i === 0 ? "lowshelf" : i === A.eqBase.length - 1 ? "highshelf" : "peaking"; f.Q.value = 1.1; return f; });
      const ph = ac.createBiquadFilter(), pb = ac.createBiquadFilter(), g = ac.createGain(), lim = ac.createDynamicsCompressor(), an = ac.createAnalyser();
      ph.type = "highpass"; pb.type = "lowpass"; lim.threshold.value = -3; lim.ratio.value = 20; lim.knee.value = 0; lim.attack.value = 0.002; lim.release.value = 0.1;
      an.fftSize = 4096; an.smoothingTimeConstant = 0.75;
      [...eq, ph, pb, g, lim, an].reduce((a, b) => (a.connect(b), b)); an.connect(ac.destination);
      noeuds = { entree: eq[0], eq, ph, pb, g, an, direct: lim };
      reglerLive();
    }
    if (ac.state !== "running") ac.resume();
    return ac;
  };
  const ZONES = [["Gronde", 20, 60], ["Poids", 60, 250], ["Corps", 250, 800], ["Voix", 800, 2500], ["Attaque", 2500, 6000], ["Air", 6000, 20000]];
  const reglerLive = () => {
    if (!noeuds) return;
    const t = ac.currentTime;
    r.eq.forEach((b, i) => { noeuds.eq[i].frequency.setTargetAtTime(b.f, t, 0.01); noeuds.eq[i].gain.setTargetAtTime(b.g, t, 0.01); });
    noeuds.ph.frequency.setTargetAtTime(zone < 0 ? 10 : ZONES[zone][1], t, 0.01); noeuds.pb.frequency.setTargetAtTime(zone < 0 ? 21000 : Math.min(21000, ZONES[zone][2]), t, 0.01);
  };
  const tampon = (rendu) => { const b = ac.createBuffer(rendu.canaux.length, rendu.canaux[0].length, rendu.sr); rendu.canaux.forEach((c, i) => b.copyToChannel(c, i)); return b; };
  const couper = () => { if (source) { source.onended = null; try { source.stop(); } catch { /* déjà fini */ } source = null; } };
  const lancer = (rendu, options) => {
    audio(); const o = options || {}, pos = o.reprendre && source ? ((ac.currentTime - depart) % duree) / duree : o.a || 0;
    couper();
    source = ac.createBufferSource(); source.buffer = tampon(rendu); source.loop = !!o.boucle; source.connect(o.direct ? noeuds.direct : noeuds.entree);
    duree = rendu.duree; enBoucle = !!o.boucle; depart = ac.currentTime - pos * duree; source.start(0, pos * duree);
    source.onended = () => { source = null; bouton(); peindre(); if (o.fin) o.fin(); };
    bouton(); animer();
  };
  const arreter = () => { couper(); if (film) film.pause(); voulu = false; bouton(); peindre(); };
  const bouton = () => {
    const on = !!source; $("jouer").classList.toggle("joue", on); $("txtJouer").textContent = on ? "Arrêter" : "Écouter"; $("icoJouer").setAttribute("d", on ? "M3 2h10v12H3z" : "M3 1.5v13l11-6.5z");
  };
  const position = () => (source ? (enBoucle ? ((ac.currentTime - depart) % duree) / duree : Math.min(1, (ac.currentTime - depart) / duree)) : -1);

  /* ---------- calcul du son ---------- */
  let minuterieCalcul, aRejouer = false;
  const recetteAudible = () => { const x = copie(r); if (seule >= 0) x.couches.forEach((c, i) => { c.muet = i !== seule; }); return x; };
  const calculer = () => {
    clearTimeout(minuterieCalcul);
    son = A.rendre(recetteAudible(), { sr: SR, sansEq: true });
    spectreFixe = moyenne(son);
    tranches = Array.from({ length: RANGS - 1 }, (_, k) => { const x = son.canaux[0], a = Math.floor(x.length * k / (RANGS - 1)); return moyenne({ canaux: [x.subarray(a, Math.max(a + 512, Math.floor(x.length * (k + 1) / (RANGS - 1))))] }); });
    if (son.rapport.length) dire(son.rapport[0]);
    if (aRejouer || (source && onglet === "sons")) { aRejouer = false; const b = $("boucler").checked; lancer(son, { boucle: b, reprendre: b && !!source }); }
    peindre();
  };
  const demander = (rejouer, delai) => { aRejouer = aRejouer || !!rejouer; clearTimeout(minuterieCalcul); minuterieCalcul = setTimeout(calculer, delai ?? 60); };
  const retenir = () => {
    const t = JSON.stringify(r);
    if (t !== histo[ici]) { histo = histo.slice(0, ici + 1).slice(-60); histo.push(t); ici = histo.length - 1; }
    ecrire("brouillon", r); entete();
  };
  const change = (rejouer) => { retenir(); demander(rejouer !== false); };
  const allerHisto = (d) => { if (histo[ici + d] === undefined) return; ici += d; r = JSON.parse(histo[ici]); ecrire("brouillon", r); seule = -1; reglerLive(); dessinerSon(); demander(true); };

  /* ---------- fréquences : dessin ---------- */
  const fft = (re, im) => {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; } }
    for (let l = 2; l <= n; l <<= 1) {
      const a = -2 * Math.PI / l, wr = Math.cos(a), wi = Math.sin(a), m = l >> 1;
      for (let i = 0; i < n; i += l) { let cr = 1, ci = 0; for (let k = i; k < i + m; k++) { const xr = re[k + m] * cr - im[k + m] * ci, xi = re[k + m] * ci + im[k + m] * cr; re[k + m] = re[k] - xr; im[k + m] = im[k] - xi; re[k] += xr; im[k] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
    }
  };
  const moyenne = (s) => {
    const N = 4096, x = s.canaux[0], P = new Float32Array(N / 2), n = Math.min(40, Math.max(1, Math.ceil(x.length / N)));
    for (let k = 0; k < n; k++) {
      const re = new Float32Array(N), im = new Float32Array(N), p = n > 1 ? Math.floor(k * (x.length - N) / (n - 1)) : 0;
      for (let i = 0; i < N; i++) re[i] = (x[p + i] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
      fft(re, im); for (let i = 0; i < N / 2; i++) P[i] = Math.max(P[i], Math.hypot(re[i], im[i]) / N * 4);
    }
    return P;
  };
  const FMIN = 20, FMAX = 20000, DBMAX = 24;
  const xDe = (f, l) => Math.log(f / FMIN) / Math.log(FMAX / FMIN) * l, fDe = (x, l) => FMIN * Math.pow(FMAX / FMIN, borne(x / l, 0, 1));
  const yDe = (g, H) => H / 2 - g / DBMAX * (H / 2 - 22), gDe = (y, H) => borne((H / 2 - y) / (H / 2 - 22) * DBMAX, -DBMAX, DBMAX);
  /** Gain de l'égaliseur à la fréquence f, en dB (mêmes formules que le bloc). */
  const reponse = (f) => {
    let db = 0;
    const w = 2 * Math.PI * f / SR, c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
    r.eq.forEach((b, i) => {
      if (Math.abs(b.g) < 0.05) return;
      const Q = Math.pow(10, b.g / 40), v = 2 * Math.PI * b.f / SR, cs = Math.cos(v), sn = Math.sin(v); let n, d;
      if (i === 0 || i === r.eq.length - 1) { const s = i ? -1 : 1, q = 2 * Math.sqrt(Q) * sn / 2 * Math.SQRT2; n = [Q * (Q + 1 - s * (Q - 1) * cs + q), s * 2 * Q * (Q - 1 - s * (Q + 1) * cs), Q * (Q + 1 - s * (Q - 1) * cs - q)]; d = [Q + 1 + s * (Q - 1) * cs + q, s * -2 * (Q - 1 + s * (Q + 1) * cs), Q + 1 + s * (Q - 1) * cs - q]; }
      else { const al = sn / 2.2; n = [1 + al * Q, -2 * cs, 1 - al * Q]; d = [1 + al / Q, -2 * cs, 1 - al / Q]; }
      const m = (k) => (k[0] + k[1] * c1 + k[2] * c2) ** 2 + (k[1] * s1 + k[2] * s2) ** 2;
      db += 10 * Math.log10(m(n) / m(d));
    });
    return db;
  };
  const toile = (c) => { const d = Math.min(2, devicePixelRatio || 1), l = c.clientWidth, H = c.clientHeight; if (c.width !== Math.round(l * d) || c.height !== Math.round(H * d)) { c.width = Math.round(l * d); c.height = Math.round(H * d); } const g = c.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, l, H); return [g, l, H]; };
  const direF = (f) => (f >= 1000 ? (f / 1000).toFixed(f < 10000 ? 1 : 0).replace(".", ",") + " kHz" : Math.round(f) + " Hz");
  let doigt = null;
  /* Le paysage : une colonne de blocs par bande de fréquences, posée sur le terrain de sa zone.
     Au premier plan, tout le son (ou ce qu'on entend) ; derrière, ses différents moments. */
  const TERRAINS = [[78, 104, 150], [124, 92, 50], [104, 140, 76], [150, 178, 98], [214, 192, 150], [232, 226, 210]];
  const teinte = (c, k) => `rgb(${c.map((v) => Math.round(borne(v * k, 0, 255))).join()})`;
  const colonnes = (P, sr, log, nb) => {
    const o = new Float32Array(nb), n = P.length;
    for (let i = 0; i < nb; i++) {
      const f1 = fDe(i, nb), f2 = fDe(i + 1, nb), a = f1 / (sr / 2) * n, b = Math.max(a, f2 / (sr / 2) * n - 1); let m = -200;
      for (let k = Math.round(a); k <= Math.round(b); k++) { const v = P[Math.min(n - 1, k)]; m = Math.max(m, log ? v : 20 * Math.log10(v + 1e-9)); }
      o[i] = m + 1.8 * Math.log2(Math.sqrt(f1 * f2) / 1000) + (log ? 6 : 0);
    }
    return o;
  };
  const RANGS = 7;
  let passe = [], dernierPasse = 0, fixes = null, tranches = [];
  const paysage = (g, l, H) => {
    if (!spectreFixe) return;
    const nb = Math.max(24, Math.min(56, Math.floor(l / 13))), w = l / nb, q = w / 4;
    if (!fixes || fixes.de !== spectreFixe || fixes.nb !== nb) { fixes = { de: spectreFixe, nb, face: colonnes(spectreFixe, SR, false, nb), dos: tranches.map((t) => colonnes(t, SR, false, nb)) }; passe = []; }
    const eq = Array.from({ length: nb }, (_, i) => reponse(fDe(i + 0.5, nb)));
    let rangs;
    if (source && noeuds && onglet === "sons") {
      const P = new Float32Array(noeuds.an.frequencyBinCount); noeuds.an.getFloatFrequencyData(P); const vif = colonnes(P, ac.sampleRate, true, nb), t = performance.now();
      if (t - dernierPasse > 70 || !passe.length) { passe.unshift(vif); passe.length = Math.min(passe.length, RANGS); dernierPasse = t; }
      rangs = [vif, ...passe.slice(1)];
    } else { passe = []; rangs = [fixes.face, ...fixes.dos].map((r) => r.map((v, i) => v + eq[i])); }
    const haut = (H - RANGS * q - 24) * 0.86;
    for (let r = RANGS - 1; r >= 0; r--) {
      const R = rangs[Math.min(r, rangs.length - 1)], y0 = H - 10 - r * q, dx = r % 2 ? -w / 2 : 0, ombre = 1 - r * 0.085, ech = haut * (1 - r * 0.045);
      for (let i = 0; i < nb + (r % 2); i++) {
        const v = R ? R[Math.min(nb - 1, i)] : -200, h1 = 3 + Math.pow(borne((v + 80) / 74, 0, 1), 1.15) * ech, x = i * w + dx, c = TERRAINS[Math.max(0, ZONES.findIndex((z) => fDe(Math.min(nb - 1, i) + 0.5, nb) < z[2]))], y = y0 - h1, m = x + w / 2, k = ombre * (0.72 + 0.28 * Math.min(1, h1 / ech * 1.6));
        g.fillStyle = teinte(c, k * 0.78); g.beginPath(); g.moveTo(x, y); g.lineTo(m, y + q); g.lineTo(m, y0 + q); g.lineTo(x, y0); g.fill();
        g.fillStyle = teinte(c, k * 0.52); g.beginPath(); g.moveTo(m, y + q); g.lineTo(x + w, y); g.lineTo(x + w, y0); g.lineTo(m, y0 + q); g.fill();
        g.fillStyle = teinte(c, k * 1.3); g.beginPath(); g.moveTo(x, y); g.lineTo(m, y - q); g.lineTo(x + w, y); g.lineTo(m, y + q); g.fill();
      }
    }
  };
  const peindreSpectre = () => {
    const c = $("spectre"); if (!c.clientWidth) return;
    const [g, l, H] = toile(c);
    if (zone >= 0) { g.fillStyle = "rgba(226,165,58,.16)"; const a = xDe(ZONES[zone][1], l); g.fillRect(a, 0, xDe(Math.min(FMAX, ZONES[zone][2]), l) - a, H); }
    g.font = "12px ui-monospace,Menlo,Consolas,monospace"; g.textBaseline = "bottom";
    for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) { const x = xDe(f, l); g.fillStyle = "rgba(243,239,228,.07)"; g.fillRect(x, 0, 1, H); }
    paysage(g, l, H);
    g.textBaseline = "top"; g.fillStyle = "rgba(243,239,228,.75)";
    for (const f of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) if (l > 560 || [100, 1000, 10000].includes(f)) g.fillText(direF(f), xDe(f, l) + 5, 6);
    g.setLineDash([3, 6]); g.strokeStyle = "rgba(243,239,228,.4)"; g.lineWidth = 1; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(l, H / 2); g.stroke(); g.setLineDash([]);
    g.beginPath(); for (let x = 0; x <= l; x += 3) { const y = yDe(reponse(fDe(x, l)), H); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.lineJoin = "round"; g.lineWidth = 9; g.strokeStyle = "rgba(16,18,13,.55)"; g.stroke(); g.lineWidth = 3.5; g.strokeStyle = "#f0b64a"; g.stroke();
    r.eq.forEach((b, i) => { const x = xDe(b.f, l), y = yDe(b.g, H), on = i === point && mode === "sculpte"; g.beginPath(); g.arc(x, y, on ? 12 : 9, 0, 7); g.fillStyle = on ? "#f3efe4" : "#e2a53a"; g.fill(); g.lineWidth = 3; g.strokeStyle = "#10120d"; g.stroke(); });
    if (doigt && mode === "ecoute") { g.fillStyle = "#f3efe4"; g.fillRect(doigt.x - 1, 0, 2, H); }
  };
  const peindreOnde = () => {
    const c = $("onde"); if (!c.clientWidth || !son) return;
    const [g, l, H] = toile(c), x = son.canaux[0], p = position(), n = x.length;
    const e = 4, c1 = COULEURS[miens.has(r.id) ? "Mes sons" : r.cat] || COULEURS["Mes sons"];
    g.lineCap = "round"; g.lineWidth = 2.4;
    for (let i = 2; i < l; i += e) {
      let m = 0; for (let k = Math.floor((i - 2) / l * n), f = Math.min(n, Math.floor((i + 2) / l * n) + 1), pas = Math.max(1, (f - k) >> 6); k < f; k += pas) m = Math.max(m, Math.abs(x[k]));
      const y = Math.max(0.6, m / 0.9 * (H / 2 - 8)); g.strokeStyle = p >= 0 && i / l < p ? "#f0b64a" : c1; g.globalAlpha = p >= 0 && i / l >= p ? 0.45 : 1; g.beginPath(); g.moveTo(i, H / 2 - y); g.lineTo(i, H / 2 + y); g.stroke();
    }
    g.globalAlpha = 1;
    if (p >= 0) { g.fillStyle = "#f3efe4"; g.fillRect(p * l, 0, 2, H); }
  };
  const peindre = () => { if (onglet !== "sons") return; peindreOnde(); peindreSpectre(); };
  let anime = false;
  const animer = () => { if (anime) return; anime = true; const tour = () => { if (onglet === "scene") teteScene(); else peindre(); if (source) requestAnimationFrame(tour); else anime = false; }; requestAnimationFrame(tour); };

  /* ---------- fréquences : le doigt ---------- */
  const NOTES = ["Do", "Do♯", "Ré", "Ré♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"];
  const noteDe = (f) => { const m = Math.round(69 + 12 * Math.log2(f / 440)); return NOTES[((m % 12) + 12) % 12] + " " + (Math.floor(m / 12) - 2); };
  const zoneDe = (f) => (ZONES.find((z) => f >= z[1] && f < z[2]) || ZONES[5])[0].toLowerCase();
  let pur = null;
  const finirPur = () => { if (pur) { pur.g.gain.setTargetAtTime(0, ac.currentTime, 0.02); pur.o.stop(ac.currentTime + 0.15); pur = null; } };
  const lireDoigt = (e) => { const b = $("spectre").getBoundingClientRect(); return { x: borne(e.clientX - b.left, 0, b.width), y: borne(e.clientY - b.top, 0, b.height), l: b.width, H: b.height }; };
  const direPoint = () => { const b = r.eq[point]; $("lecture").textContent = `${direF(b.f)} · ${b.g > 0 ? "+" : ""}${b.g.toFixed(1).replace(".", ",")} dB · ${zoneDe(b.f)}`; };
  const bougerPoint = (f, g) => { const e = r.eq, a = point ? e[point - 1].f * 1.12 : 20, z = point < e.length - 1 ? e[point + 1].f / 1.12 : 18000; e[point] = { f: Math.round(borne(f, a, z)), g: Math.abs(g) < 0.8 ? 0 : Math.round(g * 10) / 10 }; reglerLive(); direPoint(); if (!source) peindreSpectre(); };
  $("spectre").addEventListener("pointerdown", (e) => {
    e.preventDefault(); $("spectre").setPointerCapture(e.pointerId); $("spectre").focus({ preventScroll: true }); audio();
    const d = lireDoigt(e); doigt = d;
    if (mode === "sculpte") {
      point = r.eq.reduce((m, b, i) => (Math.abs(xDe(b.f, d.l) - d.x) < Math.abs(xDe(r.eq[m].f, d.l) - d.x) ? i : m), 0);
      d.dx = xDe(r.eq[point].f, d.l) - d.x; d.dy = yDe(r.eq[point].g, d.H) - d.y;
      if (!source && son) { voulu = true; lancer(son, { boucle: true }); }
      direPoint(); peindreSpectre();
    } else { couper(); bouton(); const o = ac.createOscillator(), g = ac.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(0.25, ac.currentTime, 0.01); o.connect(g).connect(ac.destination); o.frequency.value = fDe(d.x, d.l); o.start(); pur = { o, g }; suivrePur(); }
  });
  const suivrePur = () => { const f = fDe(doigt.x, doigt.l); pur.o.frequency.setTargetAtTime(f, ac.currentTime, 0.01); $("lecture").textContent = `${direF(f)} · ${noteDe(f)} · ${zoneDe(f)}`; peindreSpectre(); };
  $("spectre").addEventListener("pointermove", (e) => { if (!doigt) return; const d = lireDoigt(e); d.dx = doigt.dx; d.dy = doigt.dy; doigt = d; if (mode === "sculpte") bougerPoint(fDe(d.x + d.dx, d.l), gDe(d.y + d.dy, d.H)); else if (pur) suivrePur(); });
  const lever = () => { if (!doigt) return; doigt = null; finirPur(); if (mode === "sculpte") { retenir(); if (voulu && !$("boucler").checked) { voulu = false; if (source) { source.loop = false; enBoucle = false; } } } peindreSpectre(); };
  $("spectre").addEventListener("pointerup", lever); $("spectre").addEventListener("pointercancel", lever);
  $("spectre").addEventListener("dblclick", () => { if (mode === "sculpte") { bougerPoint(r.eq[point].f, 0); retenir(); } });
  $("spectre").addEventListener("keydown", (e) => {
    const b = r.eq[point];
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { point = borne(point + (e.key === "ArrowLeft" ? -1 : 1), 0, r.eq.length - 1); direPoint(); peindreSpectre(); }
    else if (e.key === "ArrowUp" || e.key === "ArrowDown") { bougerPoint(b.f, b.g + (e.key === "ArrowUp" ? 1.5 : -1.5)); retenir(); } else return;
    e.preventDefault();
  });
  const choisirMode = (m) => { mode = m; $("modeSculpte").setAttribute("aria-pressed", m === "sculpte"); $("modeEcoute").setAttribute("aria-pressed", m === "ecoute"); $("lecture").textContent = ""; peindreSpectre(); };
  $("modeSculpte").onclick = () => choisirMode("sculpte"); $("modeEcoute").onclick = () => choisirMode("ecoute");
  $("plat").onclick = () => { r.eq = A.eqBase.map((f) => ({ f, g: 0 })); reglerLive(); $("lecture").textContent = ""; retenir(); peindre(); };
  ZONES.forEach(([nom, a, b], i) => $("zones").append(h("button", { "aria-pressed": "false", style: `flex:${Math.log(b / a)};--c:rgb(${TERRAINS[i].join()})`, title: nom, onclick: () => { zone = zone === i ? -1 : i; [...$("zones").children].forEach((x, k) => x.setAttribute("aria-pressed", k === zone)); audio(); reglerLive(); if (zone >= 0 && !source && son) lancer(son, { boucle: $("boucler").checked }); peindreSpectre(); } }, nom, h("small", {}, a < 1000 ? `${a} Hz` : `${String(a / 1000).replace(".", ",")} kHz`))));
  $("onde").addEventListener("click", (e) => { if (!son) return; const b = $("onde").getBoundingClientRect(); lancer(son, { boucle: $("boucler").checked, a: borne((e.clientX - b.left) / b.width, 0, 0.98) }); });

  /* ---------- curseurs ---------- */
  const ecrit = (v, d) => { const u = d.unite || ""; if (u === "Hz") return direF(v); const n = Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2; return (d.entier ? Math.round(v) : +v.toFixed(n)).toString().replace(".", ",") + (u ? " " + ({ "demi-tons": "crans", octaves: "oct" }[u] || u) : ""); };
  /** d : {nom,min,max,def,unite,courbe,aide} ; `lache` est appelé quand on relâche. */
  const curseur = (d, valeur, poser, lache) => {
    const e = d.courbe === "exp", vers = (v) => (e ? Math.log(v / d.min) / Math.log(d.max / d.min) : (v - d.min) / (d.max - d.min)), de = (t) => (e ? d.min * Math.pow(d.max / d.min, t) : d.min + t * (d.max - d.min));
    const sortie = h("output", {}, ecrit(valeur, d)), i = h("input", { type: "range", min: 0, max: 1000, step: 1, "aria-label": d.nom });
    i.value = Math.round(vers(valeur) * 1000); remplir(i); i.setAttribute("aria-valuetext", sortie.textContent);
    i.oninput = () => { let v = de(i.value / 1000); if (d.entier) v = Math.round(v); poser(+v.toPrecision(5)); sortie.textContent = ecrit(v, d); i.setAttribute("aria-valuetext", sortie.textContent); };
    i.onchange = () => (lache || change)();
    const remet = () => { poser(d.def); i.value = Math.round(vers(d.def) * 1000); remplir(i); sortie.textContent = ecrit(d.def, d); (lache || change)(); };
    sortie.ondblclick = remet; sortie.title = "Double clic : valeur de départ";
    return [h("label", { class: "st-slider" }, d.nom, i, sortie), d.aide ? h("p", { class: "help" }, d.aide) : null].filter(Boolean);
  };
  const liste = (nom, choix, valeur, poser) => { const s = h("select", { "aria-label": nom, onchange: () => poser(s.value) }, ...choix.map(([v, t]) => h("option", { value: v }, t))); s.value = valeur; return s; };
  const reglages = (id, p) => { const m = A.lister().find((x) => x.id === id); return m ? Object.entries(m.params).flatMap(([k, d]) => (d.choix ? [h("label", { class: "champ" }, d.nom, liste(d.nom, d.choix, p[k], (v) => { p[k] = v; change(); }))] : curseur(d, p[k], (v) => { p[k] = v; }))) : []; };
  const depuis = (id) => Object.fromEntries(Object.entries(A.lister().find((x) => x.id === id).params).map(([k, d]) => [k, d.def]));

  const dessinerRapides = () => {
    const esp = r.fx.find((e) => e.fx === "espace");
    $("rapides").replaceChildren(...[
      curseur({ nom: "Grave ↔ aigu", min: -36, max: 36, def: 0, unite: "demi-tons", entier: true, aide: "Déplace toutes les fréquences d'un coup : plus gros ou plus petit objet." }, r.hauteur, (v) => { r.hauteur = v; }),
      curseur({ nom: "Durée", min: 0.03, max: 40, def: 1, unite: "s", courbe: "exp" }, r.duree, (v) => { r.duree = v; }),
      curseur({ nom: "Espace", min: 0, max: 1, def: 0, aide: "Autour du son : 0 = contre l'oreille, 1 = perdu dans une vallée." }, esp ? esp.p.dose : 0, (v) => { let e = r.fx.find((x) => x.fx === "espace"); if (!e) { e = { fx: "espace", p: depuis("espace") }; r.fx.push(e); } e.p.dose = v; }, () => { dessinerInsp(); change(); }),
      curseur({ nom: "Volume", min: -40, max: 0, def: 0, unite: "dB" }, r.volume, (v) => { r.volume = v; }),
    ].map((x) => h("div", {}, ...x)));
  };

  /* ---------- inspecteur ---------- */
  const ouverts = lire("sections", { couches: true });
  const section = (id, titre, info, ...corps) => h("details", { class: "insp-sec", open: !!ouverts[id], ontoggle: (e) => { if (e.target === e.currentTarget) { ouverts[id] = e.currentTarget.open; ecrire("sections", ouverts); } } }, h("summary", {}, h("h2", {}, titre), h("span", { class: "hint mono" }, info)), h("div", { class: "corps" }, ...corps));
  const effets = (l, titre) => [
    ...l.map((e, i) => h("div", { class: "st-card" }, h("header", {}, h("h3", { style: "flex:1" }, A.lister("fx").find((x) => x.id === e.fx).nom), h("button", { class: "danger", "aria-label": "Enlever l'effet", onclick: () => { l.splice(i, 1); dessinerSon(); change(); } }, "Enlever")), ...reglages(e.fx, e.p))),
    liste(titre, [["", titre], ...A.lister("fx").map((x) => [x.id, x.nom])], "", (v) => { if (v) { l.push({ fx: v, p: depuis(v) }); dessinerSon(); change(); } }),
  ];
  const C = {
    debut: { nom: "Départ", min: 0, max: 10, def: 0, unite: "s" }, duree: { nom: "Longueur", min: 0, max: 10, def: 0, unite: "s", aide: "0 = jusqu'à la fin." }, att: { nom: "Montée", min: 0, max: 6, def: 0, unite: "s", aide: "Temps pour arriver au plus fort." },
    dec: { nom: "Retombée", min: 0, max: 5, def: 0, unite: "s", aide: "0 = reste au même niveau. Petit = coup sec." }, fin: { nom: "Fondu", min: 0, max: 6, def: 0, unite: "s" }, rep: { nom: "Se répète", min: 0, max: 5, def: 0, unite: "s", aide: "Un coup toutes les x secondes. 0 = une seule fois." },
    alea: { nom: "Pas pareil", min: 0, max: 1, def: 0, aide: "Chaque répétition un peu différente." }, pan: { nom: "Gauche ↔ droite", min: -1, max: 1, def: 0 },
  };
  const dessinerInsp = () => {
    const mien = miens.has(r.id);
    $("insp").replaceChildren(
      section("couches", "Couches", `${r.couches.length} / 12`,
        ...r.couches.map((c, i) => h("div", { style: `--c:${couleurGen(c.gen)}`, class: "st-card" + (c.muet ? " muet" : "") },
          h("header", {}, cube(couleurGen(c.gen)), liste("Générateur", A.lister("gen").map((g) => [g.id, g.nom]), c.gen, (v) => { c.gen = v; c.p = depuis(v); dessinerSon(); change(); }),
            h("button", { class: "bascule", "aria-pressed": String(seule === i), title: "N'entendre que cette couche", onclick: () => { seule = seule === i ? -1 : i; dessinerInsp(); demander(true); } }, "Seule"),
            h("button", { class: "bascule", "aria-pressed": String(c.muet), title: "Couper cette couche", onclick: () => { c.muet = !c.muet; dessinerInsp(); change(); } }, "Muet")),
          h("p", { class: "help" }, A.lister("gen").find((g) => g.id === c.gen).note),
          ...curseur({ nom: "Force", min: -48, max: 12, def: 0, unite: "dB" }, c.gain, (v) => { c.gain = v; }), ...reglages(c.gen, c.p),
          h("details", {}, h("summary", {}, "Dans le temps"), ...Object.entries(C).flatMap(([k, d]) => curseur(d, c[k], (v) => { c[k] = v; }))),
          h("details", { open: c.fx.length > 0 }, h("summary", {}, "Effets de cette couche"), ...effets(c.fx, "Ajouter un effet")),
          h("div", { class: "boutons" }, h("button", { onclick: () => { r.couches.splice(i + 1, 0, copie(c)); seule = -1; dessinerSon(); change(); }, disabled: r.couches.length > 11 }, "Dupliquer"), h("button", { class: "danger", disabled: r.couches.length < 2, onclick: () => { r.couches.splice(i, 1); seule = -1; dessinerSon(); change(); } }, "Supprimer")))),
        r.couches.length < 12 && liste("Ajouter une couche", [["", "Ajouter une couche"], ...A.lister("gen").map((g) => [g.id, g.nom])], "", (v) => { if (v) { r.couches.push(A.valider({ couches: [{ gen: v }] }).recette.couches[0]); seule = -1; dessinerSon(); change(); } })),
      section("effets", "Effets sur tout le son", String(r.fx.length), ...effets(r.fx, "Ajouter un effet")),
      section("fiche", "Fiche du son", mien ? "à moi" : "de départ",
        h("label", { class: "champ" }, "Nom", h("input", { type: "text", id: "nomSon", value: r.nom, maxLength: 60, onchange: (e) => { r.nom = e.target.value.trim() || "Sans nom"; retenir(); } })),
        h("label", { class: "champ" }, "Fait pour", h("span", {}, liste("Fait pour", [["non", "Un coup"], ["oui", "Tourner en boucle"]], r.boucle ? "oui" : "non", (v) => { r.boucle = v === "oui"; $("boucler").checked = r.boucle; change(); }))),
        h("div", { class: "boutons" }, h("button", { onclick: copierRecette }, "Copier la recette"), h("button", { onclick: collerRecette }, "Coller une recette"),
          base.has(r.id) && h("button", { onclick: () => charger(base.get(r.id)) }, "Revenir au son de départ"),
          mien && deuxFois("Supprimer ce son", () => { const id = r.id; miens.delete(id); envoyer("sons", id, null); charger(base.get("couper-bois")); dire("Son supprimé"); }))));
  };
  const deuxFois = (texte, faire) => { let arme = false; const b = h("button", { class: "danger", onclick: () => { if (arme) return faire(); arme = true; b.textContent = "Appuie encore pour confirmer"; setTimeout(() => { arme = false; b.textContent = texte; }, 3000); } }, texte); return b; };

  /* ---------- liste ---------- */
  const formes = new Map();
  /** Petite silhouette du son, devinée à partir de la recette (sans le calculer). */
  const silhouette = (s, pleine) => {
    const cle = s.id + JSON.stringify(s.couches).length + s.duree + !!pleine, N = pleine ? 60 : 12, bas = [];
    if (formes.has(cle)) return formes.get(cle);
    let d = "";
    const rng = (() => { let a = s.id.length * 77 + s.duree * 1000; return () => ((a = (a * 16807 + 11) % 2147483647) / 2147483647); })();
    for (let i = 0; i < N; i++) {
      const t = i / N * s.duree; let y = 0;
      for (const c of s.couches) {
        let u = t - c.debut; if (u < -s.duree / 24) continue; u = Math.max(0, u); if (c.rep) u %= c.rep;
        const court = ["impact", "matiere"].includes(c.gen) ? 0.12 * s.duree + 0.05 : 1e9, e = Math.exp(-u / (c.dec || court)) * (c.att ? Math.min(1, (u + 0.02) / c.att) : 1);
        if (!c.duree || u < c.duree) y = Math.max(y, e * Math.pow(10, Math.min(0, c.gain) / 30));
      }
      const H = Math.max(1, borne(y, 0, 1) * (0.7 + 0.3 * rng()) * 9); if (pleine) { d += `${i ? "L" : "M"}${(i * 46 / (N - 1)).toFixed(1)} ${(10 - H).toFixed(1)}`; bas.unshift(`L${(i * 46 / (N - 1)).toFixed(1)} ${(10 + H).toFixed(1)}`); } else d += `M${i * 4 + 1} ${10 - H}V${10 + H}`;
    }
    if (pleine) d += bas.join("") + "z";
    formes.set(cle, d); return d;
  };
  const dessinerListe = () => {
    const q = $("cherche").value.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), t = [...tous().values()], cats = [...new Set(SONS_DEPART.map((s) => s.cat))];
    cats.unshift(...new Set([...jeu.values()].map((x) => x.cat)));
    if (miens.size) cats.unshift("Mes sons");
    if (!cats.includes(cat)) cat = "Gestes";
    $("cats").replaceChildren(...cats.map((c) => h("button", { "aria-pressed": String(!q && c === cat), onclick: () => { cat = c; ecrire("cat", c); $("cherche").value = ""; dessinerListe(); $("liste").scrollLeft = 0; }, style: `--c:${COULEURS[c]}` }, icone(c), c)));
    const vus = t.filter((s) => (q ? s.nom.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(q) : cat === "Mes sons" ? miens.has(s.id) : s.cat === cat && !miens.has(s.id)));
    $("liste").replaceChildren(...vus.map((s) => {
      const v = svg("0 0 46 20", "forme", { d: silhouette(s), stroke: "currentColor", "stroke-width": 2.4, "stroke-linecap": "round" });
      return h("button", { class: "menu-item", style: `--c:${COULEURS[miens.has(s.id) ? "Mes sons" : s.cat] || COULEURS["Mes sons"]}`, "aria-current": s.id === r.id ? "true" : null, onclick: () => { audio(); charger(s); demander(true, 0); } }, v, h("span", { class: "name" }, s.nom), h("small", {}, s.boucle ? "boucle" : ecrit(s.duree, { unite: "s" })));
    }), ...(vus.length ? [] : [h("p", { class: "hint" }, "Aucun son avec ce nom.")]));
  };
  addEventListener("claude:export", (e) => e.detail.setRows("#liste", [...tous().values()].map((s) => ({ Son: s.nom, Catégorie: s.cat, Durée: s.duree + " s", Boucle: s.boucle ? "oui" : "non" }))));
  const entete = () => {
    const sale = JSON.stringify(r) !== propre;
    $("titre").textContent = r.nom; $("badge").textContent = sale ? "modifié" : miens.has(r.id) ? "à moi" : "de départ"; $("badge").className = "badge " + (sale ? "or" : miens.has(r.id) ? "ok" : "");
    $("note").textContent = r.couches.map((c) => A.lister("gen").find((g) => g.id === c.gen).nom.toLowerCase()).join(" + "); $("annuler").disabled = ici <= 0; $("refaire").disabled = ici >= histo.length - 1;
  };
  const dessinerSon = () => { dessinerJeu(); entete(); dessinerRapides(); dessinerInsp(); };
  /** Pour un son du jeu : l'enregistrer dans le jeu, et entendre celui d'avant. */
  const dessinerJeu = () => {
    const x = jeu.get(r.id); $("mettre").hidden = !x || onglet !== "sons"; $("avantJeu").hidden = !(x && x.avant) || onglet !== "sons";
  };
  const mettre = async () => {
    const x = jeu.get(r.id); if (!x || !avantDuJeu) return;
    try { await avantDuJeu(x.fichier, copie(r)); base.set(r.id, copie(r)); propre = JSON.stringify(r); entete(); dire("Enregistré dans le jeu : recharge le jeu pour l'entendre"); }
    catch (e) { dire("Pas enregistré : " + (e && e.message ? e.message : e)); }
  };
  const charger = (s) => { if (incomplets.has(s.id)) dire("Ce son utilise un vrai enregistrement resté sur l'autre appareil"); r = copie(s); propre = JSON.stringify(r); histo = [propre]; ici = 0; seule = -1; $("boucler").checked = r.boucle; $("lecture").textContent = ""; ecrire("brouillon", r); reglerLive(); dessinerSon(); [...$("liste").children].forEach((b) => b.removeAttribute("aria-current")); dessinerListeCourant(); demander(false, 0); };
  const dessinerListeCourant = () => { const g = $("liste").scrollLeft; dessinerListe(); $("liste").scrollLeft = g; };

  /* ---------- garder, exporter ---------- */
  const garder = () => {
    let id = r.id;
    if (base.has(id) || incomplets.has(id) || !id) { const b = A.valider({ ...r, id: r.nom }).recette.id; id = b; for (let n = 2; base.has(id) || miens.has(id); n++) id = `${b}-${n}`; if (r.nom === (base.get(r.id) || {}).nom) r.nom += " (à moi)"; }
    r.id = id; r.cat = "Mes sons"; r = A.valider(r).recette; miens.set(id, copie(r)); cat = "Mes sons"; propre = JSON.stringify(r); retenir(); envoyer("sons", id, r); dessinerListe(); dessinerInsp(); dire("Gardé dans « Mes sons »");
  };
  const enregistrer = async (nom, octets) => {
    if (hote) {
      const d = await hote.use("downloads");
      if (!d) return dire("Impossible d'enregistrer un fichier ici : ouvre le site sur l'ordinateur");
      try { await d.save({ filename: nom, data: new Blob([octets]) }); dire("Enregistré : " + nom); }
      catch (e) { dire(e.code === "declined" ? "Enregistrement annulé" : e.code === "rate_limited" ? "Attends un peu puis réessaie" : "Cette appli ne peut pas enregistrer : ouvre le site dans un navigateur"); }
      return;
    }
    const a = h("a", { href: URL.createObjectURL(new Blob([octets])), download: nom }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); dire("Enregistré : " + nom);
  };
  const fichiersDe = (s, usage, nb) => {
    const film = usage === "film", o = film ? { sr: 48000, canaux: 2 } : { sr: SR, canaux: 1 }, res = [];
    for (let k = 0; k < (s.boucle || film ? 1 : nb); k++) res.push({ nom: `${s.id}${nb > 1 && !s.boucle && !film ? "_" + String(k + 1).padStart(2, "0") : ""}.wav`, donnees: A.wav(A.rendre(s, { ...o, graine: s.graine + k }), { bits: film ? 24 : 16 }) });
    return res;
  };
  const ouvrir = (titre, ...corps) => { $("dlg").replaceChildren(h("h2", {}, titre), ...corps); $("dlg").showModal(); };
  const fermer = (texte) => h("button", { onclick: () => $("dlg").close() }, texte || "Fermer");
  const exporter = () => {
    const usage = liste("Pour", [["jeu", "Un jeu : mono, 44,1 kHz, 16 bits"], ["film", "Un film : stéréo, 48 kHz, 24 bits"]], lire("usage", "jeu"), (v) => { ecrire("usage", v); nb.disabled = v === "film" || r.boucle; });
    const nb = liste("Variantes", [["1", "1 fichier"], ["3", "3 variantes"], ["5", "5 variantes"]], "1", () => {}); nb.disabled = usage.value === "film" || r.boucle;
    ouvrir("Exporter « " + r.nom + " »", h("label", { class: "champ" }, "Pour", usage), h("label", { class: "champ" }, "Combien", nb), h("p", { class: "hint" }, r.boucle ? "Ce son tourne en boucle : le raccord est déjà propre et le point de boucle est écrit dans le fichier." : "Plusieurs variantes évitent d'entendre dix fois exactement le même coup dans le jeu."), hote && h("p", { class: "hint" }, "Le .wav arrive dans un .zip : ouvre-le pour le sortir."),
      h("div", { class: "boutons" }, h("button", { class: "primary", onclick: () => { const f = fichiersDe(r, usage.value, +nb.value); $("dlg").close(); enregistrer(...(f.length === 1 && !hote ? [f[0].nom, f[0].donnees] : [r.id + ".zip", A.zip(f)])); } }, "Enregistrer"), fermer("Annuler")));
  };
  const copier = async (t, quoi) => { try { await navigator.clipboard.writeText(t); dire(quoi + " copié"); } catch { ouvrir("À copier", h("textarea", { readOnly: true, value: t, id: "aCopier" }), fermer()); $("aCopier").select(); } };
  const copierRecette = () => copier(JSON.stringify(r, null, 1), "Texte de la recette");
  const collerRecette = () => {
    const t = h("textarea", { id: "recetteCollee", placeholder: "Colle ici le texte d'une recette", "aria-label": "Recette" }), err = h("p", { class: "hint", style: "color:var(--danger)" });
    ouvrir("Coller une recette", h("p", { class: "hint" }, "Demande un son à Claude, il te donne sa recette, tu la colles ici."), t, err, h("div", { class: "boutons" }, h("button", { class: "primary", onclick: () => { try { const x = t.value, v = A.valider(JSON.parse(x.slice(x.indexOf("{"), x.lastIndexOf("}") + 1))); if (!v.ok) throw new Error(v.erreurs.join(", ")); $("dlg").close(); allerOnglet("sons"); charger({ ...v.recette, id: base.has(v.recette.id) ? v.recette.id + "-x" : v.recette.id }); propre = ""; entete(); demander(true, 0); if (v.erreurs.length) dire("Partie ignorée : " + v.erreurs[0]); } catch (e) { err.textContent = "Cette recette ne marche pas : " + (e instanceof SyntaxError ? "le texte n'est pas complet" : e.message); } } }, "Ouvrir"), fermer("Annuler")));
  };

  $("jouer").onclick = () => { if (source) return arreter(); audio(); if (onglet === "scene") return jouerScene(); if (!son) calculer(); lancer(son, { boucle: $("boucler").checked }); };
  $("boucler").onchange = () => { if (source && onglet === "sons") { source.loop = $("boucler").checked; if (enBoucle && !source.loop) depart = ac.currentTime - position() * duree; enBoucle = source.loop; } };
  $("garder").onclick = garder; $("exporter").onclick = () => (onglet === "scene" ? exporterScene() : exporter());
  $("annuler").onclick = () => allerHisto(-1); $("refaire").onclick = () => allerHisto(1);
  $("tirage").onclick = () => { r.graine = (r.graine + 1) >>> 0; change(); };
  $("surprise").onclick = () => {
    for (const c of r.couches) { const m = A.lister("gen").find((g) => g.id === c.gen); for (const [k, d] of Object.entries(m.params)) if (!d.choix && Math.random() < 0.6) { const t = (Math.random() - 0.5) * 0.4; c.p[k] = d.courbe === "exp" ? borne(c.p[k] * Math.pow(d.max / d.min, t * 0.35), d.min, d.max) : borne(c.p[k] + (d.max - d.min) * t * (d.min < 0 ? 0.3 : 0.6), d.min, d.max); } }
    r.graine = Math.floor(Math.random() * 1e6); dessinerSon(); change();
  };
  $("nouveau").onclick = () => { charger(A.valider({ id: "nouveau-son", nom: "Nouveau son", cat: "Mes sons", duree: 1, couches: [{ gen: "impact" }] }).recette); propre = ""; ouverts.couches = true; dessinerSon(); demander(true); };
  $("importer").onclick = () => $("fichierSon").click();
  $("fichierSon").onchange = async () => {
    const l = [...$("fichierSon").files]; $("fichierSon").value = ""; let dernier = null;
    for (const f of l) { dire("Lecture de " + f.name); await pause(); try { dernier = await VraisSons.ajouter(f); } catch (e) { dire(f.name + " : " + e.message); await new Promise((x) => setTimeout(x, 1200)); } }
    if (!dernier) return;
    allerOnglet("sons"); audio();
    charger(A.valider({ id: "x-" + dernier.nom, nom: dernier.nom, cat: "Mes sons", duree: Math.max(0.05, dernier.duree), couches: [{ gen: dernier.id }] }).recette); propre = ""; entete(); demander(true, 0); dire(VraisSons.garde() ? "Importé : règle-le, puis appuie sur Garder" : "Importé, mais cet appareil ne pourra pas le retenir");
  };

  /* ---------- décrire un son avec des mots ---------- */
  let demanderClaude = null;
  if (hote) hote.use("sample").then((x) => { demanderClaude = x; $("decrire").hidden = !x; }).catch(() => {});
  const consigne = (texte, modele) => {
    const fiche = (m) => `${m.id} (${m.nom}. ${m.note}) : ` + Object.entries(m.params).map(([k, d]) => `${k}=` + (d.choix ? d.choix.map((c) => c[0]).join("|") : `${d.min}..${d.max}${d.unite ? " " + d.unite : ""}`)).join(", ");
    const ex = (id) => { const s = SONS_DEPART.find((y) => y.id === id); return JSON.stringify(s); };
    return `Tu es bruiteur. Tu écris la recette d'un son pour un synthétiseur. Réponds avec un seul objet JSON, sans texte autour.
Forme : {"nom":"court, en français","duree":secondes (0.03 à 40),"boucle":true|false,"hauteur":0,"couches":[...1 à 7 couches...],"fx":[...effets sur tout le son...]}
Couche : {"gen":"id","p":{réglages},"debut":s,"duree":s (0 = jusqu'à la fin),"gain":dB (-30 à 6),"pan":-1 à 1,"att":montée en s,"dec":retombée exponentielle en s (0 = constant),"fin":fondu en s,"rep":répétition toutes les x s (0 = une fois),"alea":0 à 1,"fx":[{"fx":"id","p":{}}]}
Générateurs :\n${A.lister("gen").filter((m) => !m.id.startsWith("vrai-")).map(fiche).join("\n")}
Effets :\n${A.lister("fx").map(fiche).join("\n")}
Conseils : un choc = une attaque (2 à 5 kHz) + un corps + une traîne. Superpose 2 à 5 couches différentes. Évite de tout mettre dans le grave : le milieu (300 à 3000 Hz) fait reconnaître le son. Un son continu a "boucle":true et pas de dec. La durée doit contenir la fin de la réverbération.
Exemples réussis :\n${["pioche-pierre", "cri-machine", "presse"].map(ex).join("\n")}
${modele ? "Voici le son à modifier, garde ce qui n'est pas concerné :\n" + JSON.stringify(modele) + "\nChangement demandé : " : "Son demandé (peut être écrit en phonétique) : "}${texte}`;
  };
  $("decrire").onclick = () => {
    const t = h("textarea", { id: "description", placeholder: "Un vieux robot qui se réveille sous la pluie", "aria-label": "Description du son", maxLength: 600 }), etat = h("p", { class: "hint", role: "status" });
    const quoi = liste("Que faire", [["neuf", "Fabriquer un nouveau son"], ["change", "Changer « " + r.nom + " »"]], "neuf", () => {}); let ctl = null;
    const b = h("button", { class: "primary", onclick: async () => {
      if (!t.value.trim()) return t.focus();
      ctl = new AbortController(); b.disabled = true; audio(); etat.textContent = "Claude écrit la recette, compte 10 à 60 secondes…"; const change1 = quoi.value === "change";
      try {
        const x = await demanderClaude.json(consigne(t.value.trim(), change1 ? r : null), { signal: ctl.signal, cache: false }), v = A.valider({ ...x, graine: 7, cat: "Mes sons", id: change1 ? r.id : x && x.nom, eq: change1 ? r.eq : undefined, volume: change1 ? r.volume : 0, nom: change1 ? r.nom : x && x.nom });
        if (!v.ok) throw { code: "invalid_json" };
        $("dlg").close(); if (change1) { r = v.recette; seule = -1; $("boucler").checked = r.boucle; dessinerSon(); change(); } else { const id = base.has(v.recette.id) || miens.has(v.recette.id) ? v.recette.id + "-" + Date.now().toString(36).slice(-4) : v.recette.id; charger({ ...v.recette, id }); propre = ""; entete(); demander(true, 0); }
        dire(change1 ? "Changé. Annuler pour revenir en arrière" : "Voilà. S'il te va, appuie sur Garder");
      } catch (e) {
        if (e.code === "cancelled") return;
        etat.textContent = { not_granted: "Tu as refusé l'accès à Claude : recharge la page pour changer d'avis.", rate_limited: "Limite atteinte pour le moment, réessaie plus tard.", refused: "Claude ne veut pas faire ce son. Essaie autrement.", invalid_json: "La recette reçue est abîmée. Réessaie.", session_expired: "Reconnecte-toi à Claude." }[e.code] || "Ça n'a pas marché. Réessaie."; b.disabled = false;
      }
    } }, "Fabriquer");
    $("dlg").addEventListener("close", () => ctl && ctl.abort(), { once: true });
    ouvrir("Décrire un son", t, h("label", { class: "champ" }, "Que faire", quoi), h("p", { class: "hint" }, "Écris comme tu parles. Ça utilise un peu de ton quota Claude."), etat, h("div", { class: "boutons" }, b, fermer("Annuler"))); t.focus();
  };
  $("cherche").oninput = dessinerListe;
  $("aide").checked = lire("aide", false); const aide = () => { document.body.classList.toggle("show-help", $("aide").checked); ecrire("aide", $("aide").checked); }; $("aide").onchange = aide; aide();
  addEventListener("keydown", (e) => {
    const champ = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== "range" && e.target.type !== "checkbox";
    if ((e.ctrlKey || e.metaKey) && onglet === "sons" && !champ) { const k = e.key.toLowerCase(); if (k === "z" && !e.shiftKey) { e.preventDefault(); allerHisto(-1); } else if (k === "y" || k === "z") { e.preventDefault(); allerHisto(1); } else if (k === "s") { e.preventDefault(); garder(); } }
    else if (e.key === " " && !champ && e.target.tagName !== "BUTTON" && e.target.tagName !== "SUMMARY" && onglet !== "brancher" && !$("dlg").open) { e.preventDefault(); $("jouer").click(); }
  });

  /* ---------- scène ---------- */
  let scene = copie(lire("scene", null) || SCENES_DEPART[0]), mixe = null, sceneSale = false, calculEnCours = 0;
  const cacheScene = new Map();
  const toutesScenes = () => new Map([...SCENES_DEPART.map((s) => [s.id, s]), ...scenes]);
  const sonDe = (id) => tous().get(id);
  const longueur = (p) => { const s = sonDe(p.son); return s ? (s.boucle ? p.duree || s.duree : s.duree) : 0; };
  const noterScene = () => { sceneSale = true; mixe = null; ecrire("scene", scene); };
  /** Mélange la scène. Avance par petits bouts pour ne pas bloquer l'écran. */
  const melanger = async (sr) => {
    const tour = ++calculEnCours, N = Math.round(scene.duree * sr), G = new Float32Array(N), D = new Float32Array(N), manque = [];
    for (let i = 0; i < scene.pistes.length; i++) {
      const p = scene.pistes[i], s = sonDe(p.son);
      if (!s) { manque.push(p.son); continue; }
      $("txtJouer").textContent = `Calcul ${i + 1}/${scene.pistes.length}`; await pause();
      if (tour !== calculEnCours) return null;
      const cle = sr + JSON.stringify(s) + i; let x = cacheScene.get(cle);
      if (!x) { x = A.rendre(s, { sr, graine: s.graine + i }); if (cacheScene.size > 30) cacheScene.clear(); cacheScene.set(cle, x); }
      const a = x.canaux[0], b = x.canaux[1], n = Math.round(longueur(p) * sr), d = Math.round(p.debut * sr), g = Math.pow(10, p.gain / 20), f = s.boucle ? Math.min(n / 2, sr * 0.8) : 1;
      for (let k = 0; k < n && d + k < N; k++) { const q = g * (s.boucle ? Math.min(1, k / f, (n - k) / f) : 1), j = k % a.length; G[d + k] += a[j] * q; D[d + k] += b[j] * q; }
    }
    const c = A.outils.crete([G, D]); if (c > 0.95) for (const v of [G, D]) for (let i = 0; i < N; i++) v[i] *= 0.95 / c;
    const f = Math.min(N, Math.round(sr * 0.05)); for (const v of [G, D]) for (let i = 0; i < f; i++) v[N - 1 - i] *= i / f;
    if (manque.length) dire("Son introuvable : " + manque[0]);
    return { canaux: [G, D], sr, duree: N / sr, boucle: false, rapport: [] };
  };
  let film = null; // la vidéo posée au-dessus de la scène ; elle reste sur l'appareil
  const jouerScene = async () => {
    if (!mixe) { const m = await melanger(SR); if (!m) return; mixe = m; }
    if (onglet !== "scene") return bouton();
    if (film) { film.pause(); film.currentTime = 0; try { await film.play(); } catch { /* la vidéo refuse : le son part quand même */ } }
    lancer(mixe, { direct: true });
  };
  $("fichierVideo").onchange = () => {
    const f = $("fichierVideo").files[0]; $("fichierVideo").value = ""; if (!f) return;
    arreter(); if (film) URL.revokeObjectURL(film.src);
    const v = h("video", { class: "film", muted: true, playsInline: true, preload: "auto", src: URL.createObjectURL(f) });
    v.onloadedmetadata = () => { film = v; const d = Math.ceil(v.duration * 10) / 10; if (d > 60) dire("Vidéo longue : la scène garde ses 60 premières secondes"); if (isFinite(d)) scene.duree = borne(d, 1, 60); noterScene(); dessinerScene(); };
    v.onerror = () => dire("Ce format de vidéo ne se lit pas ici");
  };
  const exporterScene = async () => { arreter(); const m = await melanger(48000); bouton(); if (!m) return; const nom = A.valider({ id: scene.nom }).recette.id, w = A.wav(m, { bits: 24 }); await enregistrer(...(hote ? [nom + ".zip", A.zip([{ nom: nom + ".wav", donnees: w }])] : [nom + ".wav", w])); };
  const teteScene = () => { const p = position(); document.querySelectorAll(".tete").forEach((t) => { t.style.left = p * 100 + "%"; t.hidden = p < 0; }); };
  const dessinerScene = () => {
    if (calculEnCours) calculEnCours++;
    const choix = [...toutesScenes().values()], pas = scene.duree <= 12 ? 1 : scene.duree <= 40 ? 5 : 10;
    const glisser = (rail, el, p, bord) => (e) => {
      e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId); const l = rail.clientWidth, x0 = e.clientX, d0 = p.debut, n0 = longueur(p); arreter();
      const va = (m) => { const d = (m.clientX - x0) / l * scene.duree; if (bord) p.duree = Math.round(borne(n0 + d, 0.5, scene.duree - p.debut) * 10) / 10; else { p.debut = Math.round(borne(d0 + d, 0, scene.duree - 0.1) * 10) / 10; if (film) film.currentTime = p.debut; } placer(el, p); };
      const fini = () => { el.removeEventListener("pointermove", va); noterScene(); }; el.addEventListener("pointermove", va); el.addEventListener("pointerup", fini, { once: true }); el.addEventListener("pointercancel", fini, { once: true });
    };
    const placer = (el, p) => { el.style.left = `min(${p.debut / scene.duree * 100}%, calc(100% - 52px))`; el.style.width = `max(24px, ${longueur(p) / scene.duree * 100}%)`; el.firstChild.textContent = ecrit(p.debut, { unite: "s" }); el.setAttribute("aria-label", `${(sonDe(p.son) || { nom: p.son }).nom}, départ à ${ecrit(p.debut, { unite: "s" })}`); };
    const lignes = scene.pistes.map((p, i) => {
      const s = sonDe(p.son), rail = h("div", { class: "rail", style: `--pas:${pas / scene.duree * 100}%` }), el = h("div", { class: "bloc" + (s && s.boucle ? " b" : ""), style: `--c:${s ? couleurGen(s.couches[0].gen) : "#a9a494"}`, tabIndex: 0, role: "slider", "aria-valuemin": 0, "aria-valuemax": scene.duree, "aria-valuenow": p.debut }, h("span", {}));
      if (s) { const f = svg("0 0 46 20", "forme", { d: silhouette(s, true), fill: "currentColor" }); f.setAttribute("preserveAspectRatio", "none"); el.append(f); }
      placer(el, p); el.addEventListener("pointerdown", glisser(rail, el, p, false));
      el.addEventListener("keydown", (e) => { const d = { ArrowLeft: -0.1, ArrowRight: 0.1 }[e.key]; if (d) { e.preventDefault(); p.debut = Math.round(borne(p.debut + d, 0, scene.duree - 0.1) * 10) / 10; if (film) film.currentTime = p.debut; placer(el, p); noterScene(); } });
      if (s && s.boucle) { const b = h("i", { title: "Tirer pour allonger" }); b.addEventListener("pointerdown", glisser(rail, el, p, true)); el.append(b); }
      rail.append(el, h("div", { class: "tete", hidden: true }));
      const g = h("input", { type: "range", min: -36, max: 6, step: 1, "aria-label": "Volume", title: "Volume" }); g.value = p.gain; remplir(g); g.oninput = () => { p.gain = +g.value; }; g.onchange = noterScene;
      return h("div", { class: "piste" }, h("button", { class: "nom calme", title: "Écouter ce son", onclick: () => { if (s) { audio(); lancer(A.rendre(s, { sr: SR }), { direct: true }); } } }, h("span", {}, s ? s.nom : p.son + " (introuvable)")), rail, g, h("button", { class: "danger", "aria-label": "Enlever la piste", onclick: () => { arreter(); scene.pistes.splice(i, 1); noterScene(); dessinerScene(); } }, "✕"));
    });
    const mienne = scenes.has(scene.id);
    $("scene").replaceChildren(
      h("div", { class: "ligne" }, liste("Scène", [...choix.map((s) => [s.id, s.nom]), ...(toutesScenes().has(scene.id) ? [] : [[scene.id, scene.nom]])], scene.id, (v) => { arreter(); scene = copie(toutesScenes().get(v)); sceneSale = false; mixe = null; ecrire("scene", scene); dessinerScene(); }),
        h("button", { onclick: () => { arreter(); scene = { id: "scene-" + Date.now().toString(36), nom: "Nouvelle scène", duree: 15, pistes: [] }; noterScene(); dessinerScene(); } }, "Nouvelle scène"),
        mienne && deuxFois("Supprimer", () => { scenes.delete(scene.id); envoyer("scenes", scene.id, null); scene = copie(SCENES_DEPART[0]); sceneSale = false; mixe = null; dessinerScene(); })),
      h("div", { class: "ligne" }, h("input", { type: "text", id: "nomScene", value: scene.nom, "aria-label": "Nom de la scène", maxLength: 60, onchange: (e) => { scene.nom = e.target.value.trim() || "Scène"; noterScene(); } }),
        h("label", { class: "check" }, "Durée (s)", h("input", { type: "number", id: "dureeScene", min: 1, max: 60, value: scene.duree, onchange: (e) => { scene.duree = borne(+e.target.value || 15, 1, 60); arreter(); noterScene(); dessinerScene(); } }))),
      film || "", h("div", { class: "ligne" }, h("button", { onclick: () => $("fichierVideo").click() }, film ? "Changer de vidéo" : "Poser une vidéo"), film && h("button", { class: "calme", onclick: () => { arreter(); URL.revokeObjectURL(film.src); film = null; dessinerScene(); } }, "Enlever la vidéo"), h("span", { class: "hint" }, film ? "Glisse un bloc : la vidéo montre l'image à cet instant." : "Pour caler les sons sur les images. Elle reste sur ton appareil.")),
      h("p", { class: "help" }, "Glisse un bloc pour le placer. Un trait toutes les " + pas + " s. Les blocs verts tournent en boucle : tire leur bord droit pour les allonger. Pour un film, exporte la scène puis pose le fichier sous ta vidéo."),
      h("div", { class: "pistes" }, ...lignes, ...(lignes.length ? [] : [h("p", { class: "hint" }, "Scène vide. Ajoute un premier son juste en dessous.")])),
      h("div", { class: "ligne" }, (() => { const s = h("select", { "aria-label": "Ajouter un son", onchange: () => { if (!s.value) return; arreter(); const x = sonDe(s.value); scene.pistes.push({ son: x.id, debut: 0, gain: x.boucle ? -10 : -4, ...(x.boucle ? { duree: scene.duree } : {}) }); noterScene(); dessinerScene(); } }, h("option", { value: "" }, "Ajouter un son"), ...[...new Set([...tous().values()].map((x) => x.cat))].map((c) => h("optgroup", { label: c }, ...[...tous().values()].filter((x) => x.cat === c).map((x) => h("option", { value: x.id }, x.nom))))); return s; })(),
        h("button", { onclick: () => { if (SCENES_DEPART.some((s) => s.id === scene.id)) { scene.id = scene.id + "-" + Date.now().toString(36); if (SCENES_DEPART.some((s) => s.nom === scene.nom)) scene.nom += " (à moi)"; } scenes.set(scene.id, copie(scene)); sceneSale = false; envoyer("scenes", scene.id, scene); ecrire("scene", scene); dessinerScene(); dire("Scène gardée"); } }, "Garder la scène")));
  };

  /* ---------- brancher ---------- */
  const paquetsPrets = { ZeoIso: () => Object.values(BRANCHEMENTS.evenements), "Gestes et machines": () => SONS_DEPART.filter((s) => ["Gestes", "Machines", "Menus"].includes(s.cat)).map((s) => s.id), Film: () => SONS_DEPART.filter((s) => s.cat === "Film").map((s) => s.id), "Mes sons": () => [...miens.keys()], Rien: () => [] };
  let choisis = new Set(paquetsPrets.ZeoIso());
  const fairePaquet = async (nb, b) => {
    const ids = [...choisis].filter((id) => tous().has(id)); if (!ids.length) return dire("Coche au moins un son");
    b.disabled = true; const f = [], j = { format: 1, evenements: {}, sons: {} };
    for (let i = 0; i < ids.length; i++) { b.textContent = `Son ${i + 1} sur ${ids.length}`; await pause(); const s = tous().get(ids[i]), w = fichiersDe(s, "jeu", nb); w.forEach((x) => f.push({ nom: "sons/" + x.nom, donnees: x.donnees })); j.sons[s.id] = { nom: s.nom, fichiers: w.map((x) => x.nom), boucle: s.boucle, duree: s.duree, echantillons: Math.round(s.duree * SR), recette: s }; }
    for (const [e, id] of Object.entries(BRANCHEMENTS.evenements)) if (j.sons[id]) j.evenements[e] = id;
    f.push({ nom: "sons/sons.json", donnees: JSON.stringify(j, null, 1) }, { nom: "sons/Sons.gd", donnees: BRANCHEMENTS.godot }, { nom: "zeoiso-sons.ts", donnees: BRANCHEMENTS.zeoiso }, { nom: "LISEZMOI.txt", donnees: BRANCHEMENTS.lisezmoi.replace(/\n/g, "\r\n") });
    b.disabled = false; b.textContent = "Faire le paquet"; await enregistrer("paquet-sons.zip", A.zip(f));
  };
  const EXEMPLE = `Atelier.brancher({
  id: "mon-son", type: "gen", api: 1, version: "1",
  nom: "Mon son", note: "Ce qu'il fait.",
  params: {
    freq: { nom: "Fréquence", min: 20, max: 8000, def: 440, unite: "Hz", courbe: "exp" },
  },
  rendre(ctx, p) {
    const son = new Float32Array(ctx.n);
    for (let i = 0; i < ctx.n; i++)
      son[i] = 0.5 * Math.sin(2 * Math.PI * ctx.hz(p.freq) * i / ctx.sr);
    return son;
  },
});`;
  const dessinerBrancher = () => {
    const intact = A.empreinte === EMPREINTE, plus = A.lister().filter((m) => ["sonar"].includes(m.id) || !ORIGINE.includes(m.id)), nb = liste("Variantes par son", [["1", "1 fichier par son"], ["3", "3 variantes par son"], ["5", "5 variantes par son"]], "3", () => {});
    const cases = h("div", { class: "cases" }, ...[...tous().values()].map((s) => h("label", { class: "check" }, h("input", { type: "checkbox", checked: choisis.has(s.id), onchange: (e) => { if (e.target.checked) choisis.add(s.id); else choisis.delete(s.id); } }), h("span", {}, s.nom))));
    const b = h("button", { class: "primary", onclick: () => fairePaquet(+nb.value, b) }, "Faire le paquet");
    $("brancher").replaceChildren(
      h("div", { class: "schema" }, h("div", {}, cube("#8fbf6a"), h("b", {}, "Tes ajouts"), h("span", {}, "recettes et modules")), h("i", {}, "→"), h("div", { class: "coeur" }, cube("#e2a53a"), h("b", {}, "Le bloc"), h("span", {}, "verrouillé, version " + A.version)), h("i", {}, "→"), h("div", {}, cube("#8fb0e6"), h("b", {}, "Tes projets"), h("span", {}, "jeu, film, autre"))),
      h("div", { class: "ligne" }, h("span", { class: "badge " + (intact ? "ok" : "or") }, intact ? "bloc intact" : "bloc modifié"), h("span", { class: "hint" }, `${A.lister("gen").length} générateurs, ${A.lister("fx").length} effets, dont ${plus.length} ajouté${plus.length > 1 ? "s" : ""} par-dessus : ${plus.map((m) => m.nom).join(", ")}`)),
      ...A.refus().map((x) => h("p", { style: "color:var(--danger)" }, `Module « ${x.id} » refusé : ${x.erreurs.join(", ")}`)),
      h("div", { class: "deux" },
        h("section", { class: "carte" }, h("h2", {}, "Un paquet pour ton jeu"), h("p", { class: "hint" }, "Un .zip avec les sons, leur liste et le fichier qui les branche dans Godot ou dans ZeoIso."),
          h("div", { class: "st-chips", style: "padding:0" }, ...Object.entries(paquetsPrets).map(([n, f]) => h("button", { onclick: () => { choisis = new Set(f()); dessinerBrancher(); } }, n))), cases, nb, h("div", { class: "boutons" }, b)),
        h("section", { class: "carte" }, h("h2", {}, "Ajouter sans toucher au bloc"),
          h("h3", {}, "Un nouveau son"), h("p", { class: "hint" }, "Demande-le à Claude, puis colle sa recette. C'est du texte : aucun code à toucher."), h("div", { class: "boutons" }, h("button", { onclick: collerRecette }, "Coller une recette")),
          h("h3", {}, "Un vrai enregistrement"), h("p", { class: "hint" }, "Un son de Pixabay ou Mixkit, ou enregistré avec ton téléphone. Il devient une couche comme les autres et reste sur cet appareil."),
          ...VraisSons.liste().map((v) => h("div", { class: "ligne" }, h("span", { style: "flex:1" }, v.nom), h("span", { class: "hint mono" }, ecrit(v.duree, { unite: "s" })), deuxFois("Supprimer", async () => { await VraisSons.supprimer(v.id); dire("Supprimé"); dessinerBrancher(); }))),
          h("div", { class: "boutons" }, h("button", { onclick: () => $("importer").click() }, "Importer un vrai son")),
          h("h3", {}, "Un nouveau générateur ou effet"), h("p", { class: "hint" }, "Dans le fichier ", h("code", {}, "mes-modules.js"), ". Un module qui se trompe est refusé ou mis en silence, le reste continue de marcher."), h("pre", { tabIndex: 0 }, EXEMPLE), h("div", { class: "boutons" }, h("button", { onclick: () => copier(EXEMPLE, "Exemple") }, "Copier l'exemple")),
          h("h3", {}, "Dans Godot"), h("pre", { tabIndex: 0 }, 'Sons.jouer("couper-bois")\nvar feu = Sons.jouer("feu-camp")\nSons.jouer_a("foreuse", position)'))));
  };
  const ORIGINE = ["ton", "fm", "bruit", "matiere", "impact", "grains", "vent", "feu", "tonnerre", "moteur", "nappe", "gorge", "filtre", "sature", "echo", "espace", "tremble", "robot", "retro", "envers", "large"];

  for (const [id, n] of [["decrire", "mots"], ["importer", "micro"], ["tirage", "de"], ["surprise", "eclat"], ["annuler", "retour"], ["refaire", "avant"], ["exporter", "coeur"], ["garder", "garder"]]) $(id).prepend(icone(n));

  /* ---------- onglets et départ ---------- */
  const ONGLETS = ["sons", "musique", "scene", "brancher"];
  const allerOnglet = (o) => {
    if (o !== onglet && ac) arreter();
    onglet = o; for (const k of ONGLETS) $("vue-" + k).hidden = k !== o;
    document.querySelectorAll("[data-onglet]").forEach((b) => (b.dataset.onglet === o ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
    document.body.classList.toggle("fixe", o === "sons" || o === "musique"); $("barre").hidden = o === "brancher" || o === "musique"; dessinerJeu(); $("garder").hidden = o === "scene"; $("boucler").parentElement.hidden = o === "scene";
    if (o === "scene") dessinerScene(); else if (o === "brancher") dessinerBrancher(); else if (o === "sons") peindre();
    dispatchEvent(new CustomEvent("atelier-onglet", { detail: o }));
    scrollTo(0, 0);
  };
  document.querySelectorAll("[data-onglet]").forEach((b) => { b.onclick = () => { location.hash = b.dataset.onglet; allerOnglet(b.dataset.onglet); }; });
  addEventListener("hashchange", () => { const o = location.hash.slice(1); if (ONGLETS.includes(o) && o !== onglet) allerOnglet(o); });
  const taille = new ResizeObserver(() => peindre()); taille.observe($("spectre"));
  const chaud = globalThis.claude && globalThis.claude.hot;
  const demarrer = (d) => {
    for (const [id, s] of Object.entries(lire("sons", {}))) { const x = lireRecette(id, s); if (x && !miens.has(id)) miens.set(id, x); }
    const b = A.valider(lire("brouillon", null)); if (b.ok) r = b.recette;
    if (d && d.r) { const v = A.valider(d.r); if (v.ok) r = v.recette; if (d.scene) scene = d.scene; }
    propre = JSON.stringify(tous().get(r.id) || null); histo = [JSON.stringify(r)]; ici = 0;
    $("boucler").checked = r.boucle; dessinerListe(); dessinerSon(); allerOnglet(ONGLETS.includes(location.hash.slice(1)) ? location.hash.slice(1) : (d && d.onglet) || "sons"); demander(false, 0);
  };
  $("mettre").onclick = mettre;
  $("avantJeu").onclick = () => { const x = jeu.get(r.id); if (x && x.avant) { audio(); const v = A.valider(x.avant).recette; lancer(A.rendre(v, { sr: SR }), { boucle: v.boucle, direct: true }); } };
  /* ---------- porte pour la page musique (musique.ts) ---------- */
  globalThis.EcranSons = {
    onglet: () => onglet, dire, arreter: () => { if (ac) arreter(); },
    /** Liste de { id, fichier, cat, recette, avant } ; `enregistrer(fichier, recette)` écrit dans le jeu. */
    sonsDuJeu: (liste, enregistrer) => {
      avantDuJeu = enregistrer;
      for (const x of liste) { const v = A.valider({ ...x.recette, id: x.id, cat: x.cat }); if (!v.ok) continue; v.recette.id = x.id; base.set(x.id, v.recette); jeu.set(x.id, x); }
      if (jeu.has(r.id)) { propre = JSON.stringify(base.get(r.id)); entete(); }
      dessinerListe(); dessinerJeu();
    },
    ouvrir: (id) => { const s = tous().get(id); if (!s) return dire("Son introuvable"); cat = s.cat; ecrire("cat", cat); location.hash = "sons"; allerOnglet("sons"); audio(); charger(s); dessinerListe(); demander(true, 0); },
  };
  if (chaud && chaud.snapshot) chaud.snapshot(() => ({ r, scene, onglet }));
  VraisSons.pret.then(() => { if (chaud && chaud.ready) chaud.ready(demarrer); else demarrer(null); });
}
