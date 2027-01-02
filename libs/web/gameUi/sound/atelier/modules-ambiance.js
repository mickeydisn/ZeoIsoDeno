/* =====================================================================
   MODULES D'AMBIANCE — instruments et effets pour la musique lente :
   nappes, bourdon, basse, séquence filtrée, corde, cloche, chœur, poussière,
   grosse caisse, balais, flûte ; écho ping-pong, grande salle, ensemble,
   vague lente, bande. Branchés comme les autres : Atelier.brancher().
   ===================================================================== */
(function () {
  "use strict";
  const { PI2, borne, bruit, filtrer, houle } = Atelier.outils;
  const hz = (nom, min, max, def, aide) => ({ nom, min, max, def, unite: "Hz", courbe: "exp", aide });
  const part = (nom, def, aide) => ({ nom, min: 0, max: 1, def, aide });
  const val = (nom, min, max, def, unite, aide) => ({ nom, min, max, def, unite, aide });
  const exp = (nom, min, max, def, unite, aide) => ({ nom, min, max, def, unite, courbe: "exp", aide });
  const tempo = val("Tempo", 40, 140, 72, "bpm", "Dans un morceau, c'est le tempo du morceau qui compte.");
  const gen = (id, nom, note, params, rendre) => Atelier.brancher({ id, type: "gen", api: 1, version: "1", nom, note, params, rendre });
  const fx = (id, nom, note, params, traiter) => Atelier.brancher({ id, type: "fx", api: 1, version: "1", nom, note, params, traiter });

  const coin = (t, dt) => (t < dt ? (t /= dt, t + t - t * t - 1) : t > 1 - dt ? (t = (t - 1) / dt, t * t + t + t + 1) : 0);
  const demi = (d) => Math.pow(2, d / 12);
  const lisse = (x, t) => x[Math.min(x.length - 1, Math.floor(t * x.length))];
  const ACCORDS = { unisson: [0], octave: [0, 12, 0], quinte: [0, 7, 12], suspendu: [0, 5, 7, 12], neuvieme: [0, 7, 14, 12], mineur: [0, 3, 7, 12] };
  const accord = (def) => ({ nom: "Accord", choix: [["unisson", "Une seule note"], ["octave", "Octaves"], ["quinte", "Quinte"], ["suspendu", "Suspendu (ouvert)"], ["neuvieme", "Neuvième (rêveur)"], ["mineur", "Mineur"]], def });
  /** Pose une voix entre la gauche (0) et la droite (1). */
  const poser = (g, d, x, pan, gain) => { const a = Math.cos(pan * Math.PI / 2) * gain, b = Math.sin(pan * Math.PI / 2) * gain; for (let i = 0; i < x.length; i++) { g[i] += x[i] * a; d[i] += x[i] * b; } };
  /** Une note pure dont la force suit `force(i)`. */
  const pure = (c, f, ph, force) => { const x = new Float32Array(c.n), w = PI2 * f / c.sr, k = 2 * Math.cos(w); let y1 = Math.sin(ph - w), y2 = Math.sin(ph - 2 * w); for (let i = 0; i < c.n; i++) { const y = k * y1 - y2; y2 = y1; y1 = y; x[i] = y * force(i); } return x; };

  gen("impulsion", "Clic nu", "Un seul point de son. Sert à écouter un effet tout seul : la salle, l'écho.", {
    force: part("Force", 1),
  }, (c, p) => { const o = new Float32Array(c.n); o[Math.min(c.n - 1, Math.round(c.sr * 0.002))] = p.force; return o; });

  /* ---------- Nappe chaude ---------- */
  gen("nappe-chaude", "Nappe chaude", "Des ondes riches, un peu désaccordées, derrière un filtre qui s'ouvre et se ferme très lentement.", {
    freq: hz("Fréquence", 30, 1200, 220), accord: accord("unisson"), voix: val("Voix", 2, 9, 6, ""), desaccord: val("Désaccord", 0, 40, 11, "cents", "La chaleur : les voix se frottent."),
    coupe: hz("Filtre", 80, 8000, 700, "Bas : sombre et feutré. Haut : clair."), ouvre: val("Mouvement du filtre", 0, 3, 1.1, "octaves"), lenteur: exp("Lenteur", 2, 40, 9, "s", "Durée d'un aller du filtre."),
    resonne: exp("Résonance", 0.5, 8, 0.9, ""), creux: part("Rondeur", 0.4, "0 = scie, 1 = onde creuse et douce."),
  }, (c, p) => {
    const g = new Float32Array(c.n), d = new Float32Array(c.n), A = ACCORDS[p.accord], n = Math.max(Math.round(p.voix), A.length), f0 = c.hz(p.freq);
    for (let k = 0; k < n; k++) {
      const x = new Float32Array(c.n), f = f0 * demi(A[k % A.length] + ((k / (n - 1) - 0.5) * 2 + (c.rng() - 0.5) * 0.4) * p.desaccord / 100), h = houle(c.n, c.sr, c.rng, 0.35), force = houle(c.n, c.sr, c.rng, 1.7 / p.lenteur);
      let ph = c.rng(), dt = f / c.sr, q = 1;
      for (let i = 0; i < c.n; i++) {
        if ((i & 63) === 0) { dt = f * (1 + (h[i] - 0.5) * 0.0035) / c.sr; q = 0.45 + 0.75 * force[i]; }
        ph += dt; if (ph >= 1) ph -= 1;
        x[i] = ((2 * ph - 1 - coin(ph, dt)) * (1 - p.creux) + (1 - 4 * Math.abs(ph - 0.5)) * p.creux * 1.3) * q;
      }
      poser(g, d, x, 0.12 + 0.76 * ((k * 0.618) % 1), 0.5 / Math.sqrt(n));
    }
    const m = houle(c.n, c.sr, c.rng, 1 / p.lenteur), f = c.hz(p.coupe), lire = (t, v) => f * Math.pow(2, (lisse(m, t) - 0.5 + v) * p.ouvre);
    return [g, d].map((v, i) => filtrer(filtrer(v, c.sr, "bas", (t) => lire(t, i * 0.06), p.resonne), c.sr, "bas", (t) => lire(t, 0) * 1.6, 0.6));
  });

  /* ---------- Nappe de verre ---------- */
  gen("nappe-verre", "Nappe de verre", "Des notes pures et très douces, chacune gonfle et s'efface à son rythme.", {
    freq: hz("Fréquence", 60, 2000, 440), accord: accord("quinte"), eclat: part("Éclat", 0.35, "Combien d'harmoniques brillent."), lenteur: exp("Lenteur", 1, 30, 6, "s", "Durée des gonflements."),
    frotte: val("Frottement", 0, 20, 5, "cents"), air: part("Air", 0.15, "Un souffle accordé autour des notes."),
  }, (c, p) => {
    const g = new Float32Array(c.n), d = new Float32Array(c.n), A = ACCORDS[p.accord], f0 = c.hz(p.freq), P = [[1, 1], [2, 0.5], [3.01, 0.28], [4.02, 0.2], [5.43, 0.1], [6.8, 0.06]];
    A.forEach((a, ia) => P.forEach(([r, force], ip) => {
      if (ip > 1 + p.eclat * 4.5) return;
      for (const cote of [-1, 1]) {
        const f = f0 * demi(a + cote * p.frotte / 200) * r;
        if (f > c.sr * 0.42) continue;
        const h = houle(c.n, c.sr, c.rng, 1 / p.lenteur);
        poser(g, d, pure(c, f, c.rng() * PI2, (i) => h[i] * h[i]), 0.5 + cote * (0.2 + 0.25 * c.rng()), force * (ip ? 0.35 + p.eclat : 1) * 0.45 / A.length * (ia ? 0.8 : 1));
      }
    }));
    if (p.air > 0.01) for (const v of [g, d]) { const b = filtrer(bruit(c.n, c.rng, "rose"), c.sr, "bande", f0 * 2, 9), h = houle(c.n, c.sr, c.rng, 0.3); for (let i = 0; i < c.n; i++) v[i] += b[i] * p.air * h[i] * 0.9; }
    return [g, d];
  });

  /* ---------- Bourdon ---------- */
  gen("bourdon", "Bourdon", "Une note grave tenue, dont les harmoniques montent et descendent toutes seules, comme un chant de gorge.", {
    freq: hz("Fréquence", 25, 400, 73.4), harmoniques: val("Harmoniques", 2, 14, 8, ""), sombre: part("Sombre", 0.6), lenteur: exp("Lenteur", 1, 40, 7, "s"), souffle: part("Souffle", 0.25), frotte: val("Frottement", 0, 25, 6, "cents"),
  }, (c, p) => {
    const g = new Float32Array(c.n), d = new Float32Array(c.n), f0 = c.hz(p.freq);
    for (let k = 1; k <= Math.round(p.harmoniques); k++) for (const cote of [-1, 1]) {
      const f = f0 * k * demi(cote * p.frotte / 200 / Math.sqrt(k));
      if (f > c.sr * 0.4) break;
      const h = houle(c.n, c.sr, c.rng, 1 / p.lenteur);
      poser(g, d, pure(c, f, c.rng() * PI2, (i) => k === 1 ? 0.7 + 0.3 * h[i] : h[i] * h[i] * 1.5), k < 3 ? 0.5 : 0.5 + cote * 0.35, Math.pow(k, -0.7 - 1.3 * p.sombre) * 0.4);
    }
    if (p.souffle > 0.01) for (const v of [g, d]) { const h = houle(c.n, c.sr, c.rng, 0.25), b = filtrer(bruit(c.n, c.rng, "rose"), c.sr, "bande", (t) => f0 * (5 + 5 * lisse(h, t)), 1.6); for (let i = 0; i < c.n; i++) v[i] += b[i] * p.souffle * h[i] * 0.55; }
    return [g, d];
  });

  /* ---------- Basse ronde ---------- */
  gen("basse-ronde", "Basse ronde", "Un grave presque pur, un peu chauffé pour qu'on l'entende aussi sur de petits haut-parleurs.", {
    freq: hz("Fréquence", 25, 200, 55), chaleur: part("Chaleur", 0.4, "Ajoute ce qu'un petit haut-parleur sait jouer."), attaque: exp("Attaque", 0.003, 1, 0.03, "s"), tenue: exp("Tenue", 0.1, 8, 1.6, "s"), glisse: val("Glissé", -12, 12, 0, "demi-tons", "Part d'à côté et rejoint la note."),
  }, (c, p) => {
    const o = new Float32Array(c.n), f0 = c.hz(p.freq), k = 1 + 3.5 * p.chaleur;
    let ph = 0;
    for (let i = 0; i < c.n; i++) {
      const t = i / c.sr, a = t < p.attaque ? 0.5 - 0.5 * Math.cos(Math.PI * t / p.attaque) : 1, e = c.boucle ? 1 : a * Math.exp(-Math.max(0, t - p.attaque) / p.tenue);
      ph += PI2 * f0 * demi(p.glisse * Math.exp(-t / 0.06)) / c.sr;
      o[i] = Math.tanh((Math.sin(ph) + 0.22 * p.chaleur * Math.sin(2 * ph + 0.4)) * k * (0.35 + 0.65 * e)) / Math.tanh(k) * e * 0.8;
    }
    return o;
  });

  /* ---------- Séquence filtrée ---------- */
  /** Un hasard à part : le motif ne dépend que de son numéro, pas du tirage. */
  const motifs = (n) => { let a = Math.round(n) * 7919 + 13; const de = () => { a = (a * 48271) % 2147483647; return a / 2147483647; }; for (let i = 0; i < 5; i++) de(); return de; };
  const MODES = { mineur: [0, 3, 5, 7, 10, 12], dorien: [0, 2, 3, 7, 9, 10, 12], suspendu: [0, 2, 5, 7, 12], octaves: [0, 0, 12, 7] };
  gen("sequence", "Séquence filtrée", "De petites notes régulières qui tournent en rond derrière un filtre résonant : liquide, jamais agressif.", {
    freq: hz("Fréquence", 30, 440, 110, "La note de base."), tempo, division: { nom: "Pas", choix: [["2", "Croches"], ["3", "Triolets"], ["4", "Doubles croches"]], def: "4" }, pas: val("Longueur", 3, 32, 16, "pas", "Un nombre impair fait tourner le motif contre la mesure."),
    motif: val("Motif", 1, 99, 12, "", "Chaque nombre est une autre suite de notes."), mode: { nom: "Gamme", choix: [["mineur", "Mineur"], ["dorien", "Dorien"], ["suspendu", "Suspendu"], ["octaves", "Octaves"]], def: "mineur" }, trous: part("Silences", 0.3),
    coupe: hz("Filtre", 60, 4000, 420), resonne: part("Résonance", 0.5), balaye: val("Ouverture", 0, 4, 1.6, "octaves", "Combien le filtre s'ouvre à chaque note."), chute: exp("Chute", 0.03, 1, 0.17, "s"), glisse: part("Notes liées", 0.25),
  }, (c, p) => {
    const de = motifs(p.motif), N = Math.round(p.pas), L = MODES[p.mode], x = new Float32Array(c.n), pasS = 60 / p.tempo / Number(p.division) * c.sr, f0 = c.hz(p.freq), coupe = c.hz(p.coupe);
    const suite = Array.from({ length: N }, (_, i) => ({ d: (i ? L[Math.floor(de() * L.length)] : 0) + (de() < 0.12 ? 12 : 0), on: de() > p.trous || !i, acc: i % 4 ? 0.55 + 0.35 * de() : 1, lie: de() < p.glisse }));
    const k = Math.exp(-1 / (p.chute * c.sr)), reso = 3.4 * p.resonne, monte = 1 - Math.exp(-1 / (0.004 * c.sr)), baisse = 1 - Math.exp(-1 / (0.03 * c.sr)), va = 1 - Math.exp(-1 / (0.02 * c.sr));
    let ph = 0, f = f0, but = f0, acc = 0, env = 0, vol = 0, dernier = -1, q = suite[0], a = 0, b = 0, e = 0, d = 0, g = 0;
    for (let i = 0; i < c.n; i++) {
      const s = Math.floor(i / pasS);
      if (s !== dernier) { dernier = s; q = suite[s % N]; if (q.on) { but = f0 * demi(q.d); acc = q.acc; if (!q.lie) { env = 1; f = but; } } }
      f += (but - f) * va; env *= k;
      const cible = q.on && (q.lie || i - s * pasS < pasS * 0.8) ? acc : 0;
      vol += (cible - vol) * (cible > vol ? monte : baisse);
      const dt = f / c.sr; ph += dt; if (ph >= 1) ph -= 1;
      if ((i & 7) === 0) g = 1 - Math.exp(-PI2 * borne(coupe * Math.pow(2, p.balaye * env * (0.4 + 0.6 * acc)), 20, c.sr * 0.3) / c.sr);
      // un filtre en échelle à quatre étages, doux et résonant
      const v = Math.tanh((2 * ph - 1 - coin(ph, dt)) * 0.55 * vol * (1 + reso * 0.6) - reso * d);
      a += g * (v - a); b += g * (a - b); e += g * (b - e); d += g * (e - d); x[i] = d;
    }
    return x;
  });

  /* ---------- Corde pincée ---------- */
  gen("corde", "Corde pincée", "Une vraie corde calculée : elle est pincée, vibre, et ses aigus meurent avant ses graves.", {
    freq: hz("Fréquence", 40, 2000, 220), tenue: exp("Tenue", 0.1, 12, 2.5, "s"), douceur: part("Douceur du doigt", 0.55, "0 = ongle, 1 = pulpe du doigt."), place: part("Place du doigt", 0.3, "Près du bord : nasal. Au milieu : rond."), corps: part("Caisse", 0.4, "Le bois creux autour de la corde."),
  }, (c, p) => {
    const f = c.hz(p.freq), mou = 0.5 - 0.32 * (1 - p.douceur), P = c.sr / f - mou, n = Math.max(2, Math.floor(P - 0.2)), frac = borne(P - n, 0.05, 1.3), ap = (1 - frac) / (1 + frac), o = new Float32Array(c.n);
    const ex = filtrer(bruit(n, c.rng, "blanc"), c.sr, "bas", borne(f * (3 + 16 * (1 - p.douceur)), 200, c.sr * 0.45), 0.6), s = Math.max(1, Math.round(n * (0.04 + 0.46 * p.place))), L = new Float32Array(n);
    for (let i = 0; i < n; i++) L[i] = ex[i] - ex[(i + n - s) % n];
    const g = Math.pow(0.001, 1 / f / p.tenue);
    let j = 0, prec = 0, x1 = 0, y1 = 0;
    for (let i = 0; i < c.n; i++) {
      const v = L[j], bas = v * (1 - mou) + prec * mou, y = ap * bas + x1 - ap * y1;
      prec = v; x1 = bas; y1 = y; L[j] = y * g; if (++j >= n) j = 0; o[i] = v;
    }
    const b1 = filtrer(o, c.sr, "bande", 190, 3), b2 = filtrer(o, c.sr, "bande", 410, 4);
    for (let i = 0; i < c.n; i++) o[i] = (o[i] * (1 - 0.4 * p.corps) + (b1[i] + b2[i]) * p.corps * 0.9) * Math.min(1, i / (c.sr * 0.0015));
    return o;
  });

  /* ---------- Cloche lointaine ---------- */
  gen("tintement", "Cloche lointaine", "Une petite cloche ou un verre, frappé doucement, avec des battements lents.", {
    freq: hz("Fréquence", 80, 3000, 660), verre: part("Lame ou bronze", 0.4, "0 = lame douce, 1 = cloche de bronze."), tenue: exp("Tenue", 0.2, 12, 3.5, "s"), mou: part("Maillet", 0.7, "1 = maillet de laine."), bat: exp("Battement", 0.1, 6, 0.7, "Hz"),
  }, (c, p) => {
    const g = new Float32Array(c.n), d = new Float32Array(c.n), f0 = c.hz(p.freq), monte = c.sr * (0.001 + 0.011 * p.mou);
    const P = [[1, 1, 1], [2, 0.42, 0.62], [2 + 0.76 * p.verre, 0.34 * p.verre + 0.08, 0.45], [3 + 0.4 * p.verre, 0.2, 0.36], [4.1 + 1.3 * p.verre, 0.13, 0.22], [0.5, 0.35 * p.verre, 1.1]];
    for (const [r, a, t] of P) for (const cote of [-1, 1]) {
      const f = f0 * r + cote * p.bat / 2;
      if (f > c.sr * 0.44) continue;
      const m = Math.exp(-2.2 / (p.tenue * t * c.sr));
      let e = a * Math.exp(-(r - 1) * p.mou * 0.75) * 0.3;
      poser(g, d, pure(c, f, 0, (i) => (e *= m) * (i < monte ? i / monte : 1)), 0.5 + cote * 0.2, 1);
    }
    return [g, d];
  });

  /* ---------- Chœur de souffle ---------- */
  const BOUCHES = { a: [[700, 1], [1150, 0.5], [2700, 0.18]], o: [[420, 1], [800, 0.45], [2600, 0.08]], u: [[320, 1], [680, 0.25], [2300, 0.04]], m: [[260, 1], [900, 0.1], [2200, 0.03]] };
  const bouche = (nom, def) => ({ nom, choix: [["a", "A"], ["o", "O"], ["u", "OU"], ["m", "Fermée"]], def });
  gen("choeur-souffle", "Chœur de souffle", "Des voix lointaines, sans aucune parole, plus d'air que de voix.", {
    freq: hz("Fréquence", 70, 900, 220), accord: accord("unisson"), voix: val("Chanteurs", 2, 10, 6, ""), bouche: bouche("Bouche", "o"), vers: bouche("Va vers", "a"), souffle: part("Souffle", 0.5), lenteur: exp("Lenteur", 1, 30, 6, "s"), desaccord: val("Désaccord", 0, 40, 14, "cents"),
  }, (c, p) => {
    const A = ACCORDS[p.accord], n = Math.max(A.length, Math.round(p.voix)), f0 = c.hz(p.freq), g = new Float32Array(c.n), d = new Float32Array(c.n), m = houle(c.n, c.sr, c.rng, 1 / p.lenteur);
    for (let k = 0; k < n; k++) {
      const x = new Float32Array(c.n), h = houle(c.n, c.sr, c.rng, 1.3), v = houle(c.n, c.sr, c.rng, 1.4 / p.lenteur), b = bruit(c.n, c.rng, "rose"), vib = 4.4 + 1.2 * c.rng(), f = f0 * demi(A[k % A.length] + (c.rng() - 0.5) * 2 * p.desaccord / 100);
      let ph = c.rng(), dt = f / c.sr;
      for (let i = 0; i < c.n; i++) {
        if ((i & 31) === 0) dt = f * (1 + 0.0035 * Math.sin(PI2 * vib * i / c.sr) * h[i] + (h[i] - 0.5) * 0.008) / c.sr;
        ph += dt; if (ph >= 1) ph -= 1;
        // une bouffée d'air arrondie par tour ; le souffle passe surtout quand la gorge s'ouvre
        const u = ph < 0.6 ? Math.sin(Math.PI * ph / 0.6) : 0, pulse = u * u - 0.3;
        x[i] = (pulse * (1 - 0.75 * p.souffle) + b[i] * p.souffle * (0.5 + 0.5 * pulse)) * (0.3 + 0.8 * v[i]);
      }
      poser(g, d, x, 0.1 + 0.8 * ((k * 0.618 + 0.3) % 1), 0.8 / Math.sqrt(n));
    }
    const U = BOUCHES[p.bouche], V = BOUCHES[p.vers];
    return [g, d].map((x) => { const o = new Float32Array(c.n); for (let k = 0; k < 3; k++) { const y = filtrer(x, c.sr, "bande", (t) => U[k][0] + (V[k][0] - U[k][0]) * lisse(m, t), 5 + k * 2), q = (U[k][1] + V[k][1]) * 1.1; for (let i = 0; i < c.n; i++) o[i] += y[i] * q; } return o; });
  });

  /* ---------- Poussière ---------- */
  gen("poussiere", "Poussière de sons", "Des centaines de minuscules morceaux de notes qui flottent, chacun à sa place.", {
    freq: hz("Fréquence", 60, 3000, 440), accord: accord("suspendu"), densite: exp("Densité", 0.5, 80, 9, "/s"), taille: exp("Taille", 15, 1500, 220, "ms"), haut: val("Étendue", 0, 4, 2, "octaves"), air: part("Notes ou souffles", 0.35), envers: part("À l'envers", 0.4, "Les grains qui gonflent au lieu de mourir."),
  }, (c, p) => {
    const g = new Float32Array(c.n), d = new Float32Array(c.n), A = ACCORDS[p.accord], f0 = c.hz(p.freq);
    let t = 0;
    for (let k = 0; k < 6000 && t < c.duree; k++) {
      const s = Math.floor(t * c.sr), n = Math.max(1, Math.min(c.n - s, Math.round(p.taille / 1000 * (0.4 + 1.2 * c.rng()) * c.sr))), f = borne(f0 * demi(A[Math.floor(c.rng() * A.length)] + 12 * Math.floor(c.rng() * (p.haut + 0.99))), 20, c.sr * 0.42), pan = 0.05 + 0.9 * c.rng(), a = (0.25 + 0.75 * c.rng() * c.rng()) * 0.35, w = PI2 * f / c.sr, dos = c.rng() < p.envers, air = c.rng() < p.air;
      const pg = Math.cos(pan * Math.PI / 2) * a, pd = Math.sin(pan * Math.PI / 2) * a, b = air ? filtrer(bruit(n, c.rng, "rose"), c.sr, "bande", f, 8) : null;
      for (let i = 0; i < n; i++) { const u = dos ? 1 - i / n : i / n, e = u < 0.12 ? Math.sin(u / 0.12 * Math.PI / 2) ** 2 : Math.cos((u - 0.12) / 0.88 * Math.PI / 2) ** 2, v = (b ? b[i] * 2.4 : Math.sin(w * i) + 0.15 * Math.sin(2 * w * i)) * e; g[s + i] += v * pg; d[s + i] += v * pd; }
      t += -Math.log(1 - c.rng()) / p.densite;
    }
    return [g, d];
  });

  /* ---------- Grosse caisse douce ---------- */
  gen("caisse-douce", "Grosse caisse douce", "Un coup profond et rond, sans claquement, comme un cœur sous une couverture.", {
    freq: hz("Fréquence", 30, 200, 46), chute: val("Chute", 0, 3, 1.1, "octaves"), tenue: exp("Tenue", 0.05, 1.5, 0.28, "s"), feutre: part("Feutre", 0.75, "0 = on entend le maillet, 1 = presque rien."), peau: part("Peau", 0.25, "La peau tendue qui résonne au-dessus du grave."),
  }, (c, p) => {
    const o = new Float32Array(c.n), f = c.hz(p.freq), b = filtrer(bruit(c.n, c.rng, "rose"), c.sr, "bas", 240 + 1500 * (1 - p.feutre), 0.7);
    let ph = 0, p2 = 0;
    for (let i = 0; i < c.n; i++) {
      const t = i / c.sr;
      if (t > p.tenue * 12) break;
      const e = Math.exp(-t / p.tenue) * (1 - Math.exp(-t / (0.0015 + 0.004 * p.feutre))), F = f * Math.pow(2, p.chute * Math.exp(-t / 0.045));
      ph += PI2 * F / c.sr; p2 += PI2 * F * 1.59 / c.sr;
      o[i] = Math.tanh(1.5 * Math.sin(ph) * e) * 0.75 + (Math.sin(p2) + 0.5 * Math.sin(p2 * 1.35)) * p.peau * 0.4 * Math.exp(-t / (p.tenue * 0.35)) * (1 - Math.exp(-t / 0.003)) + b[i] * (0.15 + 0.6 * (1 - p.feutre)) * Math.exp(-t / 0.014) * Math.min(1, t / 0.001);
    }
    return o;
  });

  /* ---------- Balais et petits bois ---------- */
  gen("balais", "Balais et petits bois", "Une percussion légère qui boite un peu : balais, graines, petits bois. Chaque numéro est un autre rythme.", {
    tempo, motif: val("Motif", 1, 99, 5, ""), pas: val("Longueur", 5, 32, 16, "pas"), balance: part("Balancement", 0.45, "Retarde un pas sur deux."), densite: part("Densité", 0.5), bois: part("Petits bois", 0.35), graines: part("Graines", 0.6), hauteur: hz("Hauteur du bois", 150, 2000, 520),
  }, (c, p) => {
    const de = motifs(p.motif), g = new Float32Array(c.n), d = new Float32Array(c.n), N = Math.round(p.pas), pasS = 15 / p.tempo * c.sr, brosse = Math.round(0.16 * c.sr);
    const suite = Array.from({ length: N }, (_, i) => ({ graine: de() < p.densite * (i % 4 === 2 ? 1.5 : i % 2 ? 0.7 : 0.95) ? 0.3 + 0.7 * de() : 0, bois: de() < p.densite * 0.42 ? 0.35 + 0.65 * de() : 0, h: [0, 0, 5, 7, -5][Math.floor(de() * 5)], pan: 0.2 + 0.6 * de(), balai: i % 8 === 4 }));
    for (let s = 0; s * pasS < c.n; s++) {
      const q = suite[s % N], debut = Math.max(0, Math.round((s + (s % 2) * p.balance * 0.33) * pasS + (c.rng() - 0.5) * 0.008 * c.sr)), vif = 0.75 + 0.5 * c.rng();
      const mettre = (n, pan, gain, son) => { const l = Math.cos(pan * Math.PI / 2) * gain, r = Math.sin(pan * Math.PI / 2) * gain; for (let i = 0; i < n && debut + i < c.n; i++) { const v = son(i, i / c.sr); g[debut + i] += v * l; d[debut + i] += v * r; } };
      if (q.graine && p.graines > 0.01) { const n = Math.round(0.07 * c.sr), x = filtrer(bruit(n, c.rng, "blanc"), c.sr, "bande", 4200 + 1500 * c.rng(), 1.1); mettre(n, 1 - q.pan, q.graine * vif * p.graines * 0.5, (i, t) => x[i] * Math.min(1, t / 0.009) * Math.exp(-t / 0.016)); }
      if (q.bois && p.bois > 0.01) { const f = PI2 * c.hz(p.hauteur) * demi(q.h); mettre(Math.round(0.14 * c.sr), q.pan, q.bois * vif * p.bois * 0.55, (_, t) => (Math.sin(f * t) + 0.3 * Math.sin(f * 2.57 * t) * Math.exp(-t / 0.01)) * Math.exp(-t / 0.028) * Math.min(1, t / 0.002)); }
      if (q.balai) { const x = filtrer(bruit(brosse, c.rng, "rose"), c.sr, "bande", 1900, 0.6); mettre(brosse, 0.45, 0.38 * vif * p.densite, (i) => x[i] * Math.sin(Math.PI * Math.pow(i / brosse, 0.6)) ** 2); }
    }
    return [g, d];
  });

  /* ---------- Flûte de souffle ---------- */
  gen("flute-souffle", "Flûte de souffle", "Une flûte d'os ou de bois : l'air d'abord, puis la note, un vibrato qui vient tard.", {
    freq: hz("Fréquence", 100, 2000, 440), souffle: part("Souffle", 0.45), attaque: exp("Attaque", 0.01, 1, 0.11, "s"), vibre: part("Vibrato", 0.35), bois: part("Bois ou os", 0.4, "1 = plus rond, plus nasal."), tombe: val("Fin de note", -3, 1, -0.4, "demi-tons", "La note baisse un peu quand l'air manque."),
  }, (c, p) => {
    const o = new Float32Array(c.n), f0 = c.hz(p.freq), h = houle(c.n, c.sr, c.rng, 2.2), b = bruit(c.n, c.rng, "rose"), etroit = filtrer(b, c.sr, "bande", f0, 14), large = filtrer(b, c.sr, "bande", borne(f0 * 2.6, 200, c.sr * 0.4), 0.9);
    let ph = 0;
    for (let i = 0; i < c.n; i++) {
      const t = i / c.sr, u = i / c.n, e = c.boucle ? 1 : 1 - Math.exp(-t / p.attaque * 2.2), vib = Math.min(1, Math.max(0, t - 0.45) / 0.8) * p.vibre, m = Math.sin(PI2 * 4.8 * t);
      ph += PI2 * f0 * demi(vib * 0.22 * m + (h[i] - 0.5) * 0.1 + (c.boucle ? 0 : p.tombe * Math.pow(u, 6)) - 0.5 * Math.exp(-t / 0.035)) / c.sr;
      const note = Math.sin(ph) + (0.16 + 0.1 * p.bois) * Math.sin(2 * ph) + 0.34 * p.bois * Math.sin(3 * ph) + 0.05 * Math.sin(4 * ph);
      o[i] = note * e * (0.85 + 0.15 * vib * m) * (0.75 + 0.25 * h[i]) * 0.5 * (1 - 0.35 * p.souffle) + (etroit[i] * 1.5 + large[i] * (0.35 + 1.3 * Math.exp(-t / 0.05))) * p.souffle * (0.35 + 0.65 * h[i]) * Math.min(1, t / 0.02) * 0.8;
    }
    return o;
  });

  /* =================== EFFETS =================== */
  /** Dans une boucle, la queue de la fin doit déjà être là au début : le son passe deux fois et on garde la seconde. */
  const deuxTours = (c, v, faire) => {
    const a = v[0], b = v[1] || v[0];
    if (!c.boucle) return faire(a, b, c.n);
    const x = new Float32Array(c.n * 2), y = new Float32Array(c.n * 2);
    x.set(a); x.set(a, c.n); y.set(b); y.set(b, c.n);
    return faire(x, y, c.n * 2).map((s) => s.slice(c.n));
  };
  fx("ping-pong", "Écho ping-pong", "L'écho saute de gauche à droite, au tempo, et s'assombrit à chaque retour.", {
    tempo, division: { nom: "Écart", choix: [["0.25", "Double croche"], ["0.5", "Croche"], ["0.75", "Croche pointée"], ["1", "Noire"], ["1.5", "Noire pointée"], ["2", "Blanche"]], def: "0.75" }, retour: val("Retours", 0, 0.92, 0.55, ""), sombre: part("S'assombrit", 0.55), dose: part("Dose", 0.4),
  }, (c, v, p) => deuxTours(c, v, (a, b, n) => {
    const D = Math.max(1, Math.round(60 / p.tempo * Number(p.division) * c.sr)), l = new Float32Array(D), r = new Float32Array(D), x = new Float32Array(n), y = new Float32Array(n), k = 1 - 0.85 * p.sombre, hp = 1 - Math.exp(-PI2 * 140 / c.sr);
    let j = 0, ml = 0, mr = 0, gl = 0, gr = 0;
    for (let i = 0; i < n; i++) {
      const el = l[j], er = r[j];
      ml += k * (el - ml); mr += k * (er - mr); gl += hp * (ml - gl); gr += hp * (mr - gr);
      l[j] = (a[i] + b[i]) * 0.5 + (mr - gr) * p.retour; r[j] = (ml - gl) * p.retour; if (++j === D) j = 0;
      x[i] = a[i] + (el * 0.95 + er * 0.15) * p.dose; y[i] = b[i] + (er * 1.35 + el * 0.15) * p.dose;
    }
    return [x, y];
  }));

  fx("grande-salle", "Grande salle", "Une réverbération très longue et très diffuse, qui bouge doucement : le son flotte au lieu de résonner.", {
    duree: exp("Durée", 0.5, 20, 6, "s"), sombre: part("Sombre", 0.6), retard: val("Retard", 0, 120, 25, "ms"), bouge: part("Mouvement", 0.4), dose: part("Dose", 0.4),
  }, (c, v, p) => deuxTours(c, v, (a, b, n) => {
    const e = c.sr / 44100, taille = (l, k) => l.map((x) => Math.max(1, Math.round(x * k * e))), L = taille([2473, 2767, 3217, 3557, 3907, 4127, 4483, 4801], 1);
    const bufs = L.map((x) => new Float32Array(x + 64)), pos = new Int32Array(8), g = L.map((x) => Math.pow(10, -3 * x / c.sr / p.duree)), m = new Float32Array(8), y = new Float32Array(8), am = 0.12 + 0.72 * p.sombre, amp = 14 * e * p.bouge;
    const dif = [[142, 379, 107, 277], [151, 367, 113, 263]].map((l) => taille(l, 3.1).map((x) => ({ b: new Float32Array(x), i: 0 }))), pre = Math.round(p.retard / 1000 * c.sr), og = new Float32Array(n), od = new Float32Array(n), sec = 1 - 0.55 * p.dose, mouille = p.dose * 0.75;
    const passer = (x, l) => { for (const q of l) { const r = q.b[q.i], z = x - 0.62 * r; q.b[q.i] = z; if (++q.i === q.b.length) q.i = 0; x = r + 0.62 * z; } return x; };
    let s0 = 0, s1 = 0;
    for (let i = 0; i < n; i++) {
      s0 = Math.sin(PI2 * 0.23 * i / c.sr); s1 = Math.sin(PI2 * 0.31 * i / c.sr + 1);
      const xa = passer(i >= pre ? a[i - pre] : 0, dif[0]), xb = passer(i >= pre ? b[i - pre] : 0, dif[1]);
      let s = 0;
      for (let k = 0; k < 8; k++) {
        // chaque ligne lit un peu avant ou après sa longueur : c'est ce qui la fait bouger
        const B = bufs[k], T = B.length, q = pos[k] + T - L[k] + (k < 4 ? (1 + (k & 1 ? s0 : s1)) * amp : 0), q0 = Math.floor(q), fr = q - q0, z = B[q0 % T] * (1 - fr) + B[(q0 + 1) % T] * fr;
        m[k] = z + am * (m[k] - z); y[k] = m[k] * g[k]; s += y[k];
      }
      s *= 0.25;
      for (let k = 0; k < 8; k++) { bufs[k][pos[k]] = y[k] - s + (k & 1 ? xb : xa) * 0.35; if (++pos[k] === bufs[k].length) pos[k] = 0; }
      og[i] = a[i] * sec + mouille * (y[0] - y[2] + y[4] - y[6] + 0.3 * y[1]); od[i] = b[i] * sec + mouille * (y[1] - y[3] + y[5] - y[7] + 0.3 * y[0]);
    }
    return [og, od];
  }));

  fx("ensemble", "Ensemble", "Trois copies du son qui se promènent un peu en hauteur : plus large, plus chaud.", { largeur: part("Largeur", 0.7), lenteur: exp("Lenteur", 0.5, 12, 3, "s"), dose: part("Dose", 0.5) }, (c, v, p) => {
    const a = v[0], b = v[1] || v[0], x = new Float32Array(c.n), y = new Float32Array(c.n), base = 0.014 * c.sr, amp = 0.0045 * c.sr, w = PI2 / c.sr / p.lenteur;
    for (let i = 0; i < c.n; i++) {
      let l = 0, r = 0;
      for (let k = 0; k < 3; k++) { const q = i - base - amp * Math.sin(w * i * (1 + 0.13 * k) + k * 2.1); if (q < 0) continue; const j = Math.floor(q), f = q - j, s = k === 0 ? a : b, z = s[j] * (1 - f) + s[j + 1] * f, pan = 0.5 + (k - 1) * 0.5 * p.largeur; l += z * (1 - pan); r += z * pan; }
      x[i] = a[i] * (1 - 0.4 * p.dose) + l * p.dose * 0.8; y[i] = b[i] * (1 - 0.4 * p.dose) + r * p.dose * 0.8;
    }
    return [x, y];
  });

  fx("vague", "Vague lente", "Quelque chose monte et descend très lentement : le filtre, le volume ou la place.", {
    cible: { nom: "Bouge", choix: [["filtre", "Le filtre"], ["volume", "Le volume"], ["place", "Gauche et droite"]], def: "filtre" }, periode: exp("Période", 0.5, 40, 8, "s"), force: part("Force", 0.5), freq: hz("Filtre au milieu", 80, 10000, 1200),
  }, (c, v, p) => {
    const w = PI2 / p.periode, voies = [v[0], v[1] || v[0]];
    if (p.cible === "filtre") return voies.map((x) => filtrer(x, c.sr, "bas", (t) => c.hz(p.freq) * Math.pow(2, 2.5 * p.force * Math.sin(w * t * c.duree)), 0.9));
    return voies.map((x, k) => x.map((s, i) => s * (1 - p.force * (0.5 + 0.5 * Math.sin(w * i / c.sr + (p.cible === "place" ? k * Math.PI : 0))))));
  });

  fx("bande", "Bande magnétique", "Arrondit les coups forts, enlève le brillant, et la hauteur flotte à peine.", { chaleur: part("Chaleur", 0.4), pleure: part("Flottement", 0.25), sombre: part("Usure des aigus", 0.35), souffle: part("Souffle de bande", 0) }, (c, v, p) => {
    const m = Math.max(1e-6, Atelier.outils.crete(v)), k = 1 + 2.5 * p.chaleur, norme = Math.tanh(k), base = 0.004 * c.sr, amp = 0.0011 * c.sr * p.pleure;
    return v.map((x) => {
      const o = new Float32Array(c.n), h = p.souffle > 0 ? bruit(c.n, c.rng, "rose") : o;
      for (let i = 0; i < c.n; i++) { const t = i / c.sr, q = i - base - amp * (Math.sin(PI2 * 0.62 * t) + 0.35 * Math.sin(PI2 * 4.1 * t)), j = Math.floor(q), f = q - j, z = j < 0 ? 0 : x[j] * (1 - f) + x[j + 1] * f; o[i] = Math.tanh(z / m * k) / norme * m + (p.souffle > 0 ? h[i] * p.souffle * 0.03 * m : 0); }
      return filtrer(o, c.sr, "bas", 16000 * Math.pow(0.16, p.sombre), 0.6);
    });
  });
})();
