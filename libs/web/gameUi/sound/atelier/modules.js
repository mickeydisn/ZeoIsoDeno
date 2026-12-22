/* =====================================================================
   MODULES D'ORIGINE — 12 générateurs et 9 effets.
   Ils passent par la même porte que les tiens : Atelier.brancher().
   Un générateur est une fonction pure : (contexte, réglages) -> son.
   ===================================================================== */
(function () {
  "use strict";
  const { PI2, borne, bruit, filtrer, houle, mode } = Atelier.outils;
  const hz = (nom, min, max, def, aide) => ({ nom, min, max, def, unite: "Hz", courbe: "exp", aide });
  const part = (nom, def, aide) => ({ nom, min: 0, max: 1, def, aide });
  const val = (nom, min, max, def, unite, aide) => ({ nom, min, max, def, unite, aide });
  const exp = (nom, min, max, def, unite, aide) => ({ nom, min, max, def, unite, courbe: "exp", aide });
  const gen = (id, nom, note, params, rendre) => Atelier.brancher({ id, type: "gen", api: 1, version: "1", nom, note, params, rendre });
  const fx = (id, nom, note, params, traiter) => Atelier.brancher({ id, type: "fx", api: 1, version: "1", nom, note, params, traiter });

  // adoucit les angles des ondes carrée et scie (moins de sifflement numérique)
  const coin = (t, dt) => (t < dt ? (t /= dt, t + t - t * t - 1) : t > 1 - dt ? (t = (t - 1) / dt, t * t + t + t + 1) : 0);
  const onde = (forme, t, dt) =>
    forme === "carre" ? (t < 0.5 ? 1 : -1) + coin(t, dt) - coin((t + 0.5) % 1, dt)
    : forme === "scie" ? 2 * t - 1 - coin(t, dt)
    : forme === "triangle" ? 1 - 4 * Math.abs(t - 0.5)
    : Math.sin(PI2 * t);
  const FORMES = [["sinus", "Sinus (pur)"], ["triangle", "Triangle (doux)"], ["carre", "Carré (creux)"], ["scie", "Scie (riche)"]];

  /* ---------- 1. Ton ---------- */
  gen("ton", "Ton", "Une note simple : bips, sauts, menus.", {
    forme: { nom: "Forme", choix: FORMES, def: "sinus" },
    freq: hz("Fréquence", 20, 8000, 440, "La hauteur de départ."),
    glisse: val("Glissé", -48, 48, 0, "demi-tons", "Monte ou descend pendant le son."),
    saut: val("Saut", -24, 24, 0, "demi-tons", "Change de note d'un coup, comme une pièce ramassée."),
    quand: part("Moment du saut", 0.35, "0 = au début, 1 = à la fin."),
    vibre: val("Vibrato", 0, 30, 0, "Hz", "Vitesse du tremblement de la note."),
    ampleur: val("Force du vibrato", 0, 6, 0.4, "demi-tons"),
  }, (c, p) => {
    const o = new Float32Array(c.n), f0 = c.hz(p.freq);
    let ph = 0;
    for (let i = 0; i < c.n; i++) {
      const t = i / c.n;
      const d = p.glisse * t + (t > p.quand ? p.saut : 0) + (p.vibre ? p.ampleur * Math.sin(PI2 * p.vibre * i / c.sr) : 0);
      const dt = borne(f0 * Math.pow(2, d / 12) / c.sr, 1e-5, 0.45);
      o[i] = onde(p.forme, ph, dt) * 0.6; ph += dt; if (ph >= 1) ph -= 1;
    }
    return o;
  });

  /* ---------- 2. FM ---------- */
  gen("fm", "Métal qui parle (FM)", "Une fréquence en secoue une autre : cris de robot, lasers, cloches étranges.", {
    freq: hz("Fréquence", 20, 4000, 220),
    ratio: exp("Rapport", 0.25, 12, 1.41, "×", "Nombre entier : musical. Nombre bizarre : métallique."),
    indice: val("Agressivité", 0, 20, 5, ""),
    chute: exp("Chute", 0.02, 10, 0.4, "s", "Temps que met l'agressivité à retomber."),
    glisse: val("Glissé", -48, 48, 0, "demi-tons"),
    vibre: val("Tremblement", 0, 40, 0, "Hz"),
  }, (c, p) => {
    const o = new Float32Array(c.n), f0 = c.hz(p.freq), k = Math.exp(-1 / (p.chute * c.sr));
    let a = 0, b = 0, ind = p.indice;
    for (let i = 0; i < c.n; i++) {
      const f = f0 * Math.pow(2, (p.glisse * i / c.n + (p.vibre ? 0.8 * Math.sin(PI2 * p.vibre * i / c.sr) : 0)) / 12);
      // on bride l'indice pour que les aigus restent sous la limite
      const lim = Math.min(ind, 0.42 * c.sr / Math.max(1, f * p.ratio));
      b += PI2 * f * p.ratio / c.sr; a += PI2 * f / c.sr; o[i] = 0.6 * Math.sin(a + lim * Math.sin(b)); ind *= c.boucle ? 1 : k;
    }
    return o;
  });

  /* ---------- 3. Bruit ---------- */
  gen("bruit", "Souffle filtré", "Du bruit taillé par un filtre qui bouge : vapeur, passages, explosions.", {
    couleur: { nom: "Couleur", choix: [["blanc", "Blanc (sifflant)"], ["rose", "Rose (naturel)"], ["brun", "Brun (sourd)"]], def: "rose" },
    type: { nom: "Filtre", choix: [["bas", "Garde les graves"], ["bande", "Garde une bande"], ["haut", "Garde les aigus"]], def: "bas" },
    freq: hz("Fréquence", 30, 16000, 1200),
    balaye: val("Balayage", -6, 6, 0, "octaves", "Le filtre monte ou descend pendant le son."),
    q: exp("Résonance", 0.5, 30, 0.8, "", "Haut : le bruit se met à siffler une note."),
    largeur: part("Largeur stéréo", 0.7),
  }, (c, p) => {
    const f = c.hz(p.freq), g = p.balaye && !c.boucle ? (t) => f * Math.pow(2, p.balaye * t) : f, gain = 1 + Math.sqrt(p.q) * 0.4;
    const a = filtrer(bruit(c.n, c.rng, p.couleur), c.sr, p.type, g, p.q);
    if (p.largeur < 0.01) { for (let i = 0; i < c.n; i++) a[i] *= gain; return a; }
    const b = filtrer(bruit(c.n, c.rng, p.couleur), c.sr, p.type, g, p.q), d = new Float32Array(c.n), l = p.largeur * 0.5;
    for (let i = 0; i < c.n; i++) { const x = a[i], y = b[i]; a[i] = (x * (1 - l) + y * l) * gain * 1.2; d[i] = (y * (1 - l) + x * l) * gain * 1.2; }
    return [a, d];
  });

  /* ---------- 4. Matière frappée (synthèse modale) ----------
     r : rapports de fréquence des résonances ; t : durée relative ; k : à quel point les aigus meurent vite. */
  const MATIERES = {
    cloche: { r: [0.5, 1, 1.2, 1.5, 2, 2.51, 2.67, 3, 4.16, 4.83, 5.43, 6.8, 8.2, 9.7, 11.3], a: [0.4, 0.6, 0.8, 0.45, 1.2, 0.5, 0.55, 0.9, 0.75, 0.55, 0.5, 0.4, 0.35, 0.25, 0.2], k: 0.09, t: 1, mou: 0.4, double: 0.0016 },
    metal: { r: [1, 1.47, 2.09, 2.56, 2.76, 3.39, 4.1, 5.4, 6.27, 7.13, 8.93, 10.4, 12.1, 13.3, 15.8], k: 0.09, t: 0.55, double: 0.003 },
    bois: { r: [1, 2.57, 3.9, 4.95, 6.6, 8.1, 9.8, 12.2], k: 0.7, t: 0.07, double: 0 },
    pierre: { r: [1, 1.63, 2.43, 3.12, 4.05, 5.21, 6.7, 8.3, 10.1, 12.7], k: 0.22, t: 0.035, double: 0 },
    verre: { r: [1, 2.32, 4.25, 6.63, 9.38, 12.2], k: 0.05, t: 0.4, double: 0.002 },
    peau: { r: [1, 1.59, 2.14, 2.3, 2.65, 2.92, 3.16, 3.5, 4.06, 4.6], k: 0.5, t: 0.16, double: 0 },
  };
  gen("matiere", "Matière frappée", "Chaque matière a ses fréquences propres : cloche, métal, bois, pierre, verre, peau.", {
    matiere: { nom: "Matière", choix: [["cloche", "Cloche"], ["metal", "Métal"], ["bois", "Bois"], ["pierre", "Pierre"], ["verre", "Verre"], ["peau", "Peau tendue"]], def: "bois" },
    freq: hz("Fréquence", 25, 5000, 300, "Grave = gros objet. Aigu = petit objet."),
    resonne: exp("Résonance", 0.1, 12, 1, "×", "Combien de temps l'objet chante."),
    durete: part("Dureté du coup", 0.6, "0 = maillet mou, 1 = marteau."),
    casse: part("Désordre", 0.1, "Décale les résonances : objet fêlé, ferraille."),
  }, (c, p) => {
    const m = MATIERES[p.matiere], o = new Float32Array(c.n), f0 = c.hz(p.freq), taille = Math.pow(300 / f0, 0.45);
    m.r.forEach((r, i) => {
      const rr = r * (1 + (c.rng() - 0.5) * p.casse * 0.5), f = f0 * rr, tau = Math.max(0.002, m.t * p.resonne * taille / (1 + m.k * (rr - m.r[0]) * 2)) * (0.9 + 0.2 * c.rng());
      const a = (m.a ? m.a[i] : 1 / (1 + i * 0.25)) * Math.exp(-(rr - m.r[0]) * (1 - p.durete) * (m.mou || 0.9)) * (0.75 + 0.5 * c.rng()) * 0.4;
      if (m.double) { mode(o, 0, c.sr, f, tau, a * 0.6, 0); mode(o, 0, c.sr, f * (1 + m.double * (0.5 + c.rng())), tau * 0.94, a * 0.45, 0); }
      else mode(o, 0, c.sr, f, tau, a, 0);
    });
    // le contact lui-même : quelques millisecondes de bruit
    const nc = Math.min(c.n, Math.round(c.sr * (0.012 - 0.008 * p.durete))), b = filtrer(bruit(nc, c.rng, "blanc"), c.sr, "bas", 800 + 9000 * p.durete, 0.7);
    for (let i = 0; i < nc; i++) o[i] += b[i] * Math.pow(1 - i / nc, 2) * (0.15 + 0.35 * p.durete);
    return o;
  });

  /* ---------- 5. Impact ---------- */
  gen("impact", "Impact", "Un choc en trois morceaux : claque, corps, grave qui tombe.", {
    sub: hz("Grave", 25, 200, 55, "Le coup qu'on sent dans le ventre."),
    chute: val("Chute du grave", 0, 4, 1.6, "octaves"),
    poids: part("Poids", 0.7, "Longueur et force du grave."),
    claque: part("Claque", 0.5, "L'attaque, entre 2 et 5 kHz."),
    corps: hz("Corps", 80, 4000, 500, "La couleur du milieu."),
  }, (c, p) => {
    const o = new Float32Array(c.n), sr = c.sr, ts = 0.05 + 0.5 * p.poids, f = c.hz(p.sub);
    let ph = 0;
    for (let i = 0; i < c.n; i++) {
      const t = i / sr, e = Math.exp(-t / ts);
      if (e < 1e-5) break;
      ph += PI2 * f * Math.pow(2, p.chute * Math.exp(-t / 0.035)) / sr; o[i] += Math.sin(ph) * e * (0.3 + 0.7 * p.poids);
    }
    const n1 = Math.min(c.n, Math.round(sr * (0.1 + 0.6 * p.poids))), corps = filtrer(bruit(n1, c.rng, "rose"), sr, "bas", c.hz(p.corps), 0.9), tc = sr * (0.03 + 0.09 * p.poids);
    for (let i = 0; i < n1; i++) o[i] += corps[i] * Math.exp(-i / tc) * 1.1;
    const n2 = Math.min(c.n, Math.round(sr * 0.05)), cl = filtrer(bruit(n2, c.rng, "blanc"), sr, "bande", 3200, 0.8), t2 = sr * 0.006;
    for (let i = 0; i < n2; i++) o[i] += cl[i] * Math.exp(-i / t2) * p.claque * 1.6;
    return o;
  });

  /* ---------- 6. Grains ---------- */
  gen("grains", "Grains", "Une pluie de tout petits sons : gouttes, gravier, étincelles, débris.", {
    genre: { nom: "Grain", choix: [["goutte", "Goutte d'eau"], ["crepit", "Crépitement"], ["caillou", "Caillou"], ["clic", "Clic sec"], ["tole", "Goutte sur tôle"]], def: "goutte" },
    densite: exp("Densité", 0.5, 500, 40, "/s", "Combien de grains par seconde."),
    freq: hz("Fréquence", 60, 12000, 1800),
    ecart: val("Écart", 0, 4, 1.2, "octaves", "Différence entre les grains."),
    taille: exp("Taille", 1, 200, 14, "ms"),
    finir: part("Se calme", 0, "Les grains deviennent plus rares vers la fin."),
  }, (c, p) => {
    const g = new Float32Array(c.n), d = new Float32Array(c.n), f0 = c.hz(p.freq), sr = c.sr;
    let t = -Math.log(1 - c.rng()) / p.densite * 0.4;
    for (let k = 0; k < 20000 && t < c.duree; k++) {
      const x = t / c.duree;
      if (c.rng() > p.finir * (c.boucle ? 0 : x)) {
        const a = Math.pow(c.rng(), 2.6) * 0.9 + 0.06, f = borne(f0 * Math.pow(2, (c.rng() - 0.5) * p.ecart), 20, sr * 0.44), pan = c.rng(), pg = Math.sqrt(1 - pan), pd = Math.sqrt(pan);
        const tau = p.taille / 1000 * (0.5 + c.rng()), n = Math.min(c.n - Math.floor(t * sr), Math.ceil(tau * 6 * sr)), s = Math.floor(t * sr), r = Math.exp(-1 / (tau * sr));
        let e = a, ph = 0, y1 = 0, y2 = 0;
        const w = PI2 * f / sr, q = 0.82, co = 2 * q * Math.cos(w), q2 = q * q;
        for (let i = 0; i < n; i++) {
          let v;
          if (p.genre === "goutte") { ph += w * (1 + 1.4 * i / (tau * 6 * sr)); v = Math.sin(ph); }
          else if (p.genre === "caillou") v = 0.6 * Math.sin(w * i) + 0.4 * Math.sin(w * 2.43 * i);
          else if (p.genre === "tole") v = 0.4 * Math.sin(w * i) + 0.3 * Math.sin(w * 1.47 * i) + 0.3 * Math.sin(w * 2.76 * i);
          else if (p.genre === "clic") v = i < 3 ? 1.6 - i : 0;
          else { const b = c.rng() * 2 - 1, y = b * 0.5 + co * y1 - q2 * y2; y2 = y1; y1 = y; v = y; }
          v *= e * (i < 12 ? i / 12 : 1); e *= r; g[s + i] += v * pg; d[s + i] += v * pd;
        }
      }
      t += -Math.log(1 - c.rng()) / p.densite;
    }
    return [g, d];
  });

  /* ---------- 7. Vent ---------- */
  gen("vent", "Vent", "Du bruit dont la force et la hauteur bougent ensemble, comme de vraies rafales.", {
    freq: hz("Fréquence", 80, 3000, 380), force: part("Force", 0.5),
    rafales: exp("Rafales", 0.05, 3, 0.35, "/s"), siffle: part("Sifflement", 0.2, "Le vent dans une fente."),
  }, (c, p) => {
    const h = houle(c.n, c.sr, c.rng, p.rafales), h2 = houle(c.n, c.sr, c.rng, p.rafales * 1.7), f = c.hz(p.freq);
    return [0, 1].map(() => {
      const lire = (x, t) => x[Math.min(c.n - 1, Math.floor(t * c.n))];
      const a = filtrer(bruit(c.n, c.rng, "rose"), c.sr, "bas", (t) => f * (0.5 + (1 + 2 * p.force) * lire(h, t)), 0.8);
      const s = filtrer(bruit(c.n, c.rng, "blanc"), c.sr, "bande", (t) => f * (1.6 + 1.6 * lire(h2, t)), 18);
      for (let i = 0; i < c.n; i++) { const g = 0.12 + (0.3 + p.force) * h[i] * h[i]; a[i] = a[i] * g * 1.6 + s[i] * p.siffle * g * h2[i] * 5; }
      return a;
    });
  });

  /* ---------- 8. Feu ---------- */
  gen("feu", "Feu", "Un grondement, un souffle, des braises qui claquent.", {
    gronde: part("Grondement", 0.5), souffle: part("Souffle", 0.35), crepite: part("Crépitement", 0.6), claque: part("Grosses braises", 0.35),
  }, (c, p) => {
    const h = houle(c.n, c.sr, c.rng, 4), sr = c.sr;
    const v = [0, 1].map(() => {
      const a = filtrer(bruit(c.n, c.rng, "brun"), sr, "bas", c.hz(140), 0.8), b = filtrer(bruit(c.n, c.rng, "rose"), sr, "bande", c.hz(700), 0.6);
      for (let i = 0; i < c.n; i++) a[i] = a[i] * p.gronde * (0.6 + 0.6 * h[i]) * 1.1 + b[i] * p.souffle * (0.3 + 0.7 * h[i]) * 0.9;
      return a;
    });
    const semer = (dens, fmin, fmax, tmin, tmax, amp) => {
      let t = 0;
      while (dens > 0.01 && (t += -Math.log(1 - c.rng()) / dens) < c.duree) {
        const s = Math.floor(t * sr), tau = (tmin + (tmax - tmin) * c.rng()) * sr, n = Math.min(c.n - s, Math.ceil(tau * 6)), a = amp * (0.1 + Math.pow(c.rng(), 3)), pan = 0.25 + 0.5 * c.rng();
        const b = filtrer(bruit(n, c.rng, "blanc"), sr, "bande", c.hz(fmin * Math.pow(fmax / fmin, c.rng())), 2);
        for (let i = 0; i < n; i++) { const x = b[i] * a * Math.exp(-i / tau); v[0][s + i] += x * (1 - pan); v[1][s + i] += x * pan; }
      }
    };
    semer(p.crepite * 32, 1500, 9000, 0.0008, 0.005, 6); semer(p.claque * 3, 500, 2600, 0.004, 0.018, 5);
    return v;
  });

  /* ---------- 9. Tonnerre ---------- */
  gen("tonnerre", "Tonnerre", "Un craquement déchiré, puis un roulement. De loin, il ne reste que le grave.", {
    distance: part("Distance", 0.4), eclats: val("Éclats", 1, 8, 4, ""), roule: part("Roulement", 0.7),
  }, (c, p) => {
    const sr = c.sr, loin = p.distance, ns = Math.round(p.eclats), coups = [];
    for (let k = 0; k < ns; k++) coups.push({ t: (k ? 0.08 + c.rng() * Math.min(c.duree * 0.45, 2.6) : 0) + loin * 0.25, a: k ? 0.35 + 0.5 * c.rng() : 1, d: 0.25 + 1.3 * c.rng() });
    const env = new Float32Array(c.n), h = houle(c.n, sr, c.rng, 3);
    for (const k of coups) { const s = Math.floor(k.t * sr), m = Math.max(1, sr * (0.004 + 0.18 * loin)); for (let i = s; i < c.n; i++) env[i] += k.a * Math.min(1, (i - s) / m) * Math.exp(-(i - s) / (k.d * sr * (0.7 + p.roule))); }
    return [0, 1].map((v) => {
      const a = filtrer(filtrer(bruit(c.n, c.rng, "rose"), sr, "bas", c.hz(1000 * Math.pow(0.42, loin)), 0.6), sr, "bas", (t) => c.hz(2600 * Math.pow(0.35, loin) * (1.1 - 0.85 * t)), 0.6);
      for (let i = 0; i < c.n; i++) a[i] *= env[i] * (0.5 + 0.9 * h[i]) * 2.6;
      const cr = 1 - Math.min(1, loin * 1.7);
      if (cr > 0) for (const k of coups) {
        const s = Math.floor((k.t + v * 0.004 * c.rng()) * sr), n = Math.min(c.n - s, Math.round(sr * 0.5));
        if (n < 8) continue;
        const b = filtrer(bruit(n, c.rng, "blanc"), sr, "bas", (t) => c.hz(7500 * Math.pow(0.08, t)), 0.7);
        let g = 1;
        for (let i = 0; i < n; i++) { if ((i & 127) === 0) g = 0.25 + c.rng() * c.rng() * 1.6; a[s + i] += b[i] * g * cr * k.a * 0.8 * Math.exp(-i / (sr * 0.085)); }
      }
      return a;
    });
  });

  /* ---------- 10. Moteur ---------- */
  gen("moteur", "Moteur", "Des coups réguliers dans une caisse qui résonne.", {
    regime: hz("Régime", 1, 200, 28, "Nombre de coups par seconde."), corps: hz("Caisse", 60, 3000, 240, "La résonance de la carcasse."),
    charge: part("Charge", 0.5, "Plus fort : plus rauque."), usure: part("Usure", 0.25, "Coups irréguliers, bruits de pièces."), siffle: part("Turbine", 0.1, "Sifflement aigu, électrique."),
  }, (c, p) => {
    const sr = c.sr, x = new Float32Array(c.n), f = Math.max(0.5, p.regime * c.hz(1000) / 1000);
    let t = 0;
    while (t < c.n) {
      const n = Math.min(c.n - Math.floor(t), Math.ceil(sr * 0.012)), s = Math.floor(t), a = 1 - p.usure * 0.7 * c.rng();
      for (let i = 0; i < n; i++) { const e = Math.exp(-i / (sr * 0.0028)); x[s + i] += a * e * (1 - p.charge * 0.7 + p.charge * 1.4 * (c.rng() - 0.35)); }
      t += sr / f * (1 + (c.rng() - 0.5) * p.usure * 0.35);
    }
    const a = filtrer(x, sr, "bande", c.hz(p.corps), 2.2), b = filtrer(x, sr, "bande", c.hz(p.corps * 2.7), 3), g = filtrer(x, sr, "bas", c.hz(110), 0.8), r = filtrer(bruit(c.n, c.rng, "rose"), sr, "bande", c.hz(p.corps * 4), 0.7), h = houle(c.n, sr, c.rng, 2);
    let ph = 0;
    for (let i = 0; i < c.n; i++) {
      ph += PI2 * c.hz(p.corps * 6.2) * (1 + 0.006 * h[i]) / sr;
      a[i] = Math.tanh((a[i] * 1.3 + b[i] * 0.8 + g[i] * 1.2) * (1 + 3 * p.charge)) * 0.6 + r[i] * (0.05 + 0.2 * p.usure) + p.siffle * 0.16 * (Math.sin(ph) + 0.4 * Math.sin(2.01 * ph));
    }
    return a;
  });

  /* ---------- 11. Nappe ---------- */
  gen("nappe", "Nappe", "Des voix presque pareilles qui se frottent lentement : ambiance, menace, veille.", {
    freq: hz("Fréquence", 25, 1000, 70), voix: val("Voix", 2, 9, 6, ""), desaccord: val("Frottement", 0, 60, 12, "cents", "Plus haut : plus inquiétant."),
    accord: { nom: "Accord", choix: [["octave", "Octaves"], ["quinte", "Quintes (ouvert)"], ["mineur", "Mineur (triste)"], ["majeur", "Majeur (clair)"], ["grappe", "Notes serrées (peur)"]], def: "quinte" },
    brille: part("Brillance", 0.3), bouge: part("Mouvement", 0.5),
  }, (c, p) => {
    const A = { octave: [0, 12, 24, -12], quinte: [0, 7, 12, 19, 24], mineur: [0, 3, 7, 12, 15, 19], majeur: [0, 4, 7, 12, 16, 19], grappe: [0, 1, 6, 7, 12, 13] }[p.accord];
    const g = new Float32Array(c.n), d = new Float32Array(c.n), n = Math.round(p.voix), f0 = c.hz(p.freq);
    for (let k = 0; k < n; k++) {
      const f = borne(f0 * Math.pow(2, (A[k % A.length] + (c.rng() - 0.5) * p.desaccord / 50) / 12), 8, c.sr * 0.4), h = houle(c.n, c.sr, c.rng, 0.15 + p.bouge), pan = 0.15 + 0.7 * c.rng(), dt = PI2 * f / c.sr;
      let ph = c.rng() * PI2;
      for (let i = 0; i < c.n; i++) {
        ph += dt; if (ph > PI2) ph -= PI2;
        const b = p.brille * (1 - p.bouge + p.bouge * h[i]) * 1.4, v = (Math.sin(ph) + b * 0.6 * Math.sin(2 * ph) + b * b * 0.5 * Math.sin(3 * ph) + b * b * b * 0.35 * Math.sin(5 * ph)) * (1 - 0.6 * p.bouge * h[i]) / n;
        g[i] += v * (1 - pan) * 1.6; d[i] += v * pan * 1.6;
      }
    }
    return [g, d];
  });

  /* ---------- 12. Gorge ---------- */
  const VOYELLES = { a: [760, 1250, 2600, 3500], e: [480, 1850, 2550, 3500], i: [280, 2250, 3000, 3700], o: [430, 820, 2500, 3400], u: [300, 720, 2250, 3300] };
  gen("gorge", "Gorge", "Une gorge inventée, sans paroles : créatures, chœurs fantômes, cris.", {
    freq: hz("Fréquence", 30, 1200, 130), voyelle: { nom: "Bouche", choix: [["a", "A"], ["e", "E"], ["i", "I"], ["o", "O"], ["u", "OU"]], def: "a" },
    vers: { nom: "Finit sur", choix: [["a", "A"], ["e", "E"], ["i", "I"], ["o", "O"], ["u", "OU"]], def: "o" },
    taille: val("Taille de la bête", 0.3, 2, 1, "×", "Petit nombre : énorme créature."), souffle: part("Souffle", 0.2), rauque: part("Rauque", 0.2),
    glisse: val("Glissé", -36, 36, 0, "demi-tons"),
  }, (c, p) => {
    const x = new Float32Array(c.n), f0 = c.hz(p.freq), h = houle(c.n, c.sr, c.rng, 5), b = bruit(c.n, c.rng, "rose");
    let ph = 0, a = 1;
    for (let i = 0; i < c.n; i++) {
      const f = f0 * Math.pow(2, (c.boucle ? 0 : p.glisse * i / c.n / 12) + (h[i] - 0.5) * 0.05), dt = Math.min(0.45, f / c.sr);
      ph += dt * (1 + p.rauque * 0.5 * (h[i] - 0.5)); if (ph >= 1) { ph -= 1; a = 1 - p.rauque * 0.85 * c.rng(); }
      x[i] = onde("scie", ph, dt) * a * (1 - p.souffle * 0.7) + b[i] * p.souffle * 1.5;
    }
    const V = VOYELLES[p.voyelle], W = VOYELLES[p.vers], o = new Float32Array(c.n);
    for (let k = 0; k < 4; k++) { const y = filtrer(x, c.sr, "bande", (t) => borne((V[k] + (c.boucle ? 0 : (W[k] - V[k]) * t)) / 1 * p.taille, 40, c.sr * 0.44), 7 + k * 2), g = [1.6, 1.1, 0.6, 0.35][k]; for (let i = 0; i < c.n; i++) o[i] += y[i] * g; }
    return o;
  });

  /* =================== EFFETS =================== */
  fx("filtre", "Filtre", "Coupe les aigus, les graves, ou garde une bande.", {
    type: { nom: "Garde", choix: [["bas", "Les graves"], ["bande", "Une bande"], ["haut", "Les aigus"]], def: "bas" }, freq: hz("Fréquence", 30, 16000, 1500), q: exp("Résonance", 0.5, 20, 0.8, ""),
  }, (c, v, p) => v.map((x) => filtrer(x, c.sr, p.type, c.hz(p.freq), p.q)));

  fx("sature", "Saturation", "Écrase et réchauffe, jusqu'à la destruction.", { force: exp("Force", 1, 60, 4, "×") },
    (c, v, p) => { const m = Math.max(1e-6, Atelier.outils.crete(v)), k = Math.tanh(p.force); return v.map((x) => x.map((s) => Math.tanh(s / m * p.force) / k * m)); });

  fx("echo", "Écho", "Le son revient, de plus en plus sourd.", { temps: exp("Temps", 0.02, 1.5, 0.28, "s"), retour: val("Retours", 0, 0.9, 0.4, ""), dose: part("Dose", 0.4) }, (c, v, p) => {
    const d = Math.max(1, Math.round(p.temps * c.sr)), l = [new Float32Array(c.n), new Float32Array(c.n)], m = [0, 0];
    const a = v[0], b = v[1] || v[0], o = [new Float32Array(c.n), new Float32Array(c.n)];
    for (let i = 0; i < c.n; i++) {
      const g = i >= d ? l[1][i - d] : 0, h = i >= d ? l[0][i - d] : 0;
      m[0] += 0.45 * (g - m[0]); m[1] += 0.45 * (h - m[1]); l[0][i] = a[i] + m[0] * p.retour; l[1][i] = b[i] + m[1] * p.retour; o[0][i] = a[i] + m[0] * p.dose; o[1][i] = b[i] + m[1] * p.dose;
    }
    return o;
  });

  fx("espace", "Espace", "La pièce autour du son : placard, grotte, cathédrale, vallée.", {
    taille: part("Taille", 0.5), duree: exp("Durée", 0.1, 12, 1.8, "s"), sombre: part("Sombre", 0.4, "Les murs mangent les aigus."), dose: part("Dose", 0.3),
  }, (c, v, p) => {
    const base = [1117, 1361, 1523, 1777, 2003, 2251, 2549, 2857], N = 8, ech = (0.35 + 1.9 * p.taille) * c.sr / 44100;
    const L = base.map((x) => Math.max(8, Math.round(x * ech))), buf = L.map((x) => new Float32Array(x)), pos = new Int32Array(N), g = L.map((x) => Math.pow(10, -3 * x / c.sr / p.duree)), am = 0.05 + 0.85 * p.sombre, m = new Float32Array(N), y = new Float32Array(N);
    const a = v[0], b = v[1] || v[0], og = new Float32Array(c.n), od = new Float32Array(c.n), pre = Math.round(c.sr * 0.03 * p.taille);
    for (let i = 0; i < c.n; i++) {
      let s = 0;
      for (let k = 0; k < N; k++) { const x = buf[k][pos[k]]; m[k] = x + am * (m[k] - x); y[k] = m[k] * g[k]; s += y[k]; }
      s *= 2 / N;
      const xa = i >= pre ? a[i - pre] : 0, xb = i >= pre ? b[i - pre] : 0;
      for (let k = 0; k < N; k++) { buf[k][pos[k]] = y[k] - s + (k & 1 ? xb : xa); if (++pos[k] === L[k]) pos[k] = 0; }
      og[i] = a[i] * (1 - p.dose * 0.6) + p.dose * 0.6 * (y[0] - y[2] + y[4] - y[6]); od[i] = b[i] * (1 - p.dose * 0.6) + p.dose * 0.6 * (y[1] - y[3] + y[5] - y[7]);
    }
    return [og, od];
  });

  fx("tremble", "Tremblement", "Le volume bat, lentement ou très vite.", { vitesse: exp("Vitesse", 0.1, 60, 6, "Hz"), force: part("Force", 0.6) },
    (c, v, p) => { const r = c.boucle ? Math.max(1, Math.round(p.vitesse * 1)) : p.vitesse; return v.map((x) => x.map((s, i) => s * (1 - p.force * (0.5 + 0.5 * Math.cos(PI2 * r * i / c.sr))))); });

  fx("robot", "Robot", "Multiplie par une fréquence : voix de machine, radio cassée.", { freq: hz("Fréquence", 5, 3000, 90), dose: part("Dose", 0.7) },
    (c, v, p) => { const w = PI2 * c.hz(p.freq) / c.sr; return v.map((x) => x.map((s, i) => s * (1 - p.dose + p.dose * Math.sin(w * i)))); });

  fx("retro", "Rétro", "Abîme le son comme une vieille console.", { taux: exp("Finesse", 500, 40000, 8000, "Hz"), bits: val("Paliers", 2, 14, 6, "bits") }, (c, v, p) => {
    const pas = Math.max(1, c.sr / p.taux), q = Math.pow(2, p.bits - 1), m = Math.max(1e-6, Atelier.outils.crete(v));
    return v.map((x) => { const o = new Float32Array(c.n); let g = 0, t = pas; for (let i = 0; i < c.n; i++) { if (++t >= pas) { t -= pas; g = Math.round(x[i] / m * q) / q * m; } o[i] = g; } return o; });
  });

  fx("envers", "À l'envers", "Le son se joue de la fin au début.", {}, (c, v) => v.map((x) => x.slice().reverse()));

  fx("large", "Largeur", "Resserre au centre ou ouvre sur les côtés.", { largeur: val("Largeur", 0, 2.5, 1.5, "×") }, (c, v, p) => {
    const b = v[1] || v[0], g = new Float32Array(c.n), d = new Float32Array(c.n);
    for (let i = 0; i < c.n; i++) { const m = (v[0][i] + b[i]) / 2, s = (v[0][i] - b[i]) / 2 * p.largeur; g[i] = m + s; d[i] = m - s; }
    return [g, d];
  });
})();
