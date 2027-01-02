/* =====================================================================
   BLOC SONS — le moteur. NE PAS MODIFIER CE FICHIER.
   Tout se branche dessus par l'extérieur : Atelier.brancher(module).
   Aucun accès à la page, aucun hasard caché : (recette, graine) -> son.
   Marche dans un navigateur, dans Deno et dans Node.
   ===================================================================== */
(function () {
  "use strict";
  if (globalThis.Atelier) return;

  const usine = function () {
    const VERSION = "1.0.0", API = 1, DUREE_MAX = 40, COUCHES_MAX = 12, COUPS_MAX = 240;
    const PI2 = Math.PI * 2;
    const borne = (v, a, b) => (v < a ? a : v > b ? b : v);
    const gel = (o) => {
      if (o && typeof o === "object" && !Object.isFrozen(o) && !ArrayBuffer.isView(o)) {
        Object.freeze(o);
        for (const k of Object.keys(o)) gel(o[k]);
      }
      return o;
    };

    /* ---------- hasard à graine ---------- */
    const hash = (texte) => {
      let h = 2166136261;
      for (let i = 0; i < texte.length; i++) { h ^= texte.charCodeAt(i); h = Math.imul(h, 16777619); }
      return h >>> 0;
    };
    const hasard = (graine) => {
      let a = graine >>> 0;
      return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    };

    /* ---------- outils offerts aux modules ---------- */
    /** Bruit blanc, rose ou brun, à peu près de même force. */
    const bruit = (n, rng, couleur) => {
      const o = new Float32Array(n);
      if (couleur === "rose") {
        let a = 0, b = 0, c = 0, d = 0;
        for (let i = 0; i < n; i++) {
          const w = rng() * 2 - 1;
          a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913;
          o[i] = (a + b + c + w * 0.1848) * 0.28; d = w;
        }
      } else if (couleur === "brun") {
        let y = 0;
        for (let i = 0; i < n; i++) { y = 0.996 * y + (rng() * 2 - 1) * 0.09; o[i] = y * 1.7; }
      } else for (let i = 0; i < n; i++) o[i] = rng() * 2 - 1;
      return o;
    };
    /** Filtre à variable d'état. `freq` : un nombre, ou une fonction(position de 0 à 1) pour un filtre qui bouge. */
    const filtrer = (x, sr, type, freq, q) => {
      const n = x.length, o = new Float32Array(n), mobile = typeof freq === "function";
      const k = 1 / borne(q || 0.707, 0.3, 60);
      let g = 0, a1 = 0, a2 = 0, a3 = 0, s1 = 0, s2 = 0;
      const regler = (f) => {
        g = Math.tan(Math.PI * borne(f, 8, sr * 0.47) / sr);
        a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2;
      };
      if (!mobile) regler(freq);
      for (let i = 0; i < n; i++) {
        if (mobile && (i & 31) === 0) regler(freq(i / n));
        const v3 = x[i] - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3;
        s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
        o[i] = type === "haut" ? x[i] - k * v1 - v2 : type === "bande" ? k * v1 : v2;
      }
      return o;
    };
    /** Marche au hasard lente et douce, de 0 à 1 (rafales, moteurs qui respirent). */
    const houle = (n, sr, rng, vitesse) => {
      const o = new Float32Array(n), pas = Math.max(64, Math.floor(sr / Math.max(0.02, vitesse)));
      let a = rng(), b = rng(), c = rng(), d = rng();
      for (let i = 0, j = 0; i < n; i++, j++) {
        if (j === pas) { j = 0; a = b; b = c; c = d; d = rng(); }
        const t = j / pas;
        o[i] = borne(b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))), 0, 1);
      }
      return o;
    };
    /** Ajoute une fréquence pure qui meurt (la brique des cloches, du bois, du métal). */
    const mode = (o, debut, sr, freq, tau, amp, phase) => {
      if (freq >= sr * 0.47 || amp === 0) return;
      const w = PI2 * freq / sr, r = Math.exp(-1 / (tau * sr)), c = 2 * r * Math.cos(w), r2 = r * r;
      let y1 = Math.sin(phase - w) / r, y2 = Math.sin(phase - 2 * w) / r2;
      const fin = Math.min(o.length, debut + Math.ceil(tau * sr * 9));
      for (let i = debut; i < fin; i++) { const y = c * y1 - r2 * y2; y2 = y1; y1 = y; o[i] += y * amp; }
    };
    const crete = (voies) => {
      let m = 0;
      for (const v of voies) for (let i = 0; i < v.length; i++) { const a = Math.abs(v[i]); if (a > m) m = a; }
      return m;
    };
    const outils = gel({ PI2, borne, bruit, filtrer, houle, mode, crete });

    /* ---------- registre des modules ---------- */
    const registre = new Map(), refus = [];
    const fiche = (m) => ({ id: m.id, type: m.type, nom: m.nom, note: m.note, version: m.version, params: m.params });
    const defauts = (m) => Object.fromEntries(Object.entries(m.params).map(([k, d]) => [k, d.def]));
    const reglerParams = (m, p) => {
      const o = {};
      for (const [k, d] of Object.entries(m.params)) {
        const v = p ? p[k] : undefined;
        if (d.choix) o[k] = d.choix.some((c) => c[0] === v) ? v : d.def;
        else o[k] = typeof v === "number" && isFinite(v) ? borne(v, d.min, d.max) : d.def;
      }
      return o;
    };
    const contexte = (sr, n, graine, hauteur, boucle) => {
      const f = Math.pow(2, hauteur / 12);
      return Object.freeze({ sr, n, duree: n / sr, boucle: !!boucle, rng: hasard(graine), hz: (v) => borne(v * f, 8, sr * 0.46), outils });
    };
    const voiesOk = (r, n) => {
      const v = r instanceof Float32Array ? [r] : r;
      if (!Array.isArray(v) || !v.length || v.length > 2 || !v.every((c) => c instanceof Float32Array && c.length === n)) throw new Error("longueur ou format du son incorrect");
      for (const c of v) for (let i = 0; i < n; i++) if (!(Math.abs(c[i]) < 1e6)) throw new Error("valeur impossible dans le son");
      return v;
    };
    const essayer = (m, ctx, entree, p) =>
      m.type === "gen" ? voiesOk(m.rendre(ctx, p), ctx.n) : voiesOk(m.traiter(ctx, entree.map((v) => v.slice()), p), ctx.n);

    const brancher = (mod) => {
      const erreurs = [];
      try {
        if (!mod || typeof mod !== "object") throw new Error("module vide");
        if (!/^[a-z][a-z0-9-]{1,30}$/.test(mod.id || "")) erreurs.push("id : lettres minuscules, chiffres et tirets");
        if (mod.api !== API) erreurs.push("api doit valoir " + API);
        if (mod.type !== "gen" && mod.type !== "fx") erreurs.push("type doit être « gen » ou « fx »");
        if (registre.has(mod.id)) erreurs.push("« " + mod.id + " » existe déjà : le bloc ne remplace jamais un module");
        if (typeof (mod.type === "fx" ? mod.traiter : mod.rendre) !== "function") erreurs.push("fonction " + (mod.type === "fx" ? "traiter" : "rendre") + " absente");
        const params = {};
        for (const [k, d] of Object.entries(mod.params || {})) {
          if (Array.isArray(d.choix)) params[k] = { nom: String(d.nom || k), choix: d.choix.map((c) => [String(c[0]), String(c[1])]), def: d.def };
          else {
            if (![d.min, d.max, d.def].every((v) => typeof v === "number" && isFinite(v)) || d.min >= d.max || d.def < d.min || d.def > d.max) erreurs.push("réglage « " + k + " » : bornes incorrectes");
            if (d.courbe === "exp" && !(d.min > 0)) erreurs.push("réglage « " + k + " » : une courbe exp veut min > 0");
            params[k] = { nom: String(d.nom || k), min: d.min, max: d.max, def: d.def, unite: String(d.unite || ""), courbe: d.courbe === "exp" ? "exp" : "lin", aide: String(d.aide || "") };
          }
        }
        if (!erreurs.length) {
          const m = { id: mod.id, type: mod.type, nom: String(mod.nom || mod.id), note: String(mod.note || ""), version: String(mod.version || "1"), params: gel(params) };
          m[mod.type === "fx" ? "traiter" : "rendre"] = mod.type === "fx" ? mod.traiter.bind(null) : mod.rendre.bind(null);
          const n = 4410, ctx = contexte(22050, n, 1, 0, false), t = new Float32Array(n);
          for (let i = 0; i < n; i++) t[i] = Math.sin(i * 0.06) * 0.5;
          essayer(m, ctx, [t, t], defauts(m));
          registre.set(m.id, Object.freeze(m));
        }
      } catch (e) { erreurs.push(String(e && e.message || e)); }
      if (erreurs.length) refus.push({ id: String(mod && mod.id), erreurs });
      return { ok: !erreurs.length, erreurs };
    };
    const lister = (type) => [...registre.values()].filter((m) => !type || m.type === type).map(fiche);

    /* ---------- recettes ---------- */
    const EQ_BASE = [45, 110, 250, 600, 1400, 3200, 7000, 13000];
    const nombre = (v, a, b, d) => (typeof v === "number" && isFinite(v) ? borne(v, a, b) : d);
    const validerFx = (liste, erreurs) => (Array.isArray(liste) ? liste : []).slice(0, 8).flatMap((e) => {
      const m = registre.get(e && e.fx);
      if (!m || m.type !== "fx") { erreurs.push("effet inconnu : " + (e && e.fx)); return []; }
      return [{ fx: m.id, p: reglerParams(m, e.p) }];
    });
    /** Rend une recette propre et bornée ; dit ce qui n'allait pas. Ne modifie pas l'originale. */
    const valider = (r) => {
      const erreurs = [];
      if (!r || typeof r !== "object") return { ok: false, erreurs: ["recette vide"], recette: null };
      const couches = (Array.isArray(r.couches) ? r.couches : []).slice(0, COUCHES_MAX).flatMap((c) => {
        const m = registre.get(c && c.gen);
        if (!m || m.type !== "gen") { erreurs.push("générateur inconnu : " + (c && c.gen)); return []; }
        return [{
          gen: m.id, muet: !!c.muet, debut: nombre(c.debut, 0, DUREE_MAX, 0), duree: nombre(c.duree, 0, DUREE_MAX, 0),
          gain: nombre(c.gain, -48, 12, 0), pan: nombre(c.pan, -1, 1, 0), att: nombre(c.att, 0, 10, 0), dec: nombre(c.dec, 0, 10, 0),
          fin: nombre(c.fin, 0, 10, 0), rep: nombre(c.rep, 0, 20, 0), alea: nombre(c.alea, 0, 1, 0), p: reglerParams(m, c.p), fx: validerFx(c.fx, erreurs),
        }];
      });
      if (!couches.length) erreurs.push("aucune couche");
      const eq = EQ_BASE.map((f, i) => {
        const b = Array.isArray(r.eq) ? r.eq[i] : null;
        return { f: nombre(b && b.f, 20, 18000, f), g: nombre(b && b.g, -24, 24, 0) };
      });
      const recette = {
        format: 1, id: String(r.id || "son").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "son",
        nom: String(r.nom || "Sans nom").slice(0, 60), cat: String(r.cat || "Mes sons").slice(0, 30), note: String(r.note || "").slice(0, 200),
        duree: nombre(r.duree, 0.03, DUREE_MAX, 1), boucle: !!r.boucle, graine: Math.floor(nombre(r.graine, 0, 4294967295, 1)),
        hauteur: nombre(r.hauteur, -36, 36, 0), volume: nombre(r.volume, -40, 0, 0), couches, fx: validerFx(r.fx, erreurs), eq,
      };
      return { ok: couches.length > 0, erreurs, recette };
    };

    /* ---------- égaliseur (mêmes formules que BiquadFilterNode) ---------- */
    const egaliser = (voies, sr, eq) => {
      eq.forEach((b, i) => {
        if (Math.abs(b.g) < 0.05) return;
        const A = Math.pow(10, b.g / 40), w = PI2 * borne(b.f, 10, sr * 0.46) / sr, cs = Math.cos(w), sn = Math.sin(w);
        let b0, b1, b2, a0, a1, a2;
        if (i === 0 || i === eq.length - 1) {
          const s = i === 0 ? 1 : -1, al = sn / 2 * Math.SQRT2, q = 2 * Math.sqrt(A) * al;
          b0 = A * ((A + 1) - s * (A - 1) * cs + q); b1 = s * 2 * A * ((A - 1) - s * (A + 1) * cs); b2 = A * ((A + 1) - s * (A - 1) * cs - q);
          a0 = (A + 1) + s * (A - 1) * cs + q; a1 = s * -2 * ((A - 1) + s * (A + 1) * cs); a2 = (A + 1) + s * (A - 1) * cs - q;
        } else {
          const al = sn / (2 * 1.1);
          b0 = 1 + al * A; b1 = -2 * cs; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cs; a2 = 1 - al / A;
        }
        b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
        for (const x of voies) {
          let s1 = 0, s2 = 0;
          for (let j = 0; j < x.length; j++) { const v = x[j], y = b0 * v + s1; s1 = b1 * v - a1 * y + s2; s2 = b2 * v - a2 * y; x[j] = y; }
        }
      });
      return voies;
    };

    /* ---------- rendu ---------- */
    const rendre = (brut, options) => {
      const o = options || {}, sr = borne(Math.round(o.sr || 44100), 8000, 96000), rapport = [];
      const v = valider(brut);
      rapport.push(...v.erreurs);
      const r = v.recette || valider({ couches: [] }).recette, graine = (o.graine === undefined ? r.graine : o.graine) >>> 0;
      const N = Math.max(8, Math.round(r.duree * sr));
      // une boucle : on calcule un peu avant et un peu après, puis on fond la fin dans le début
      const avant = r.boucle ? Math.round(sr * Math.min(1.5, r.duree)) : 0, croise = r.boucle ? Math.round(N * Math.min(0.25, 1 / r.duree)) : 0;
      const T = avant + N + croise;
      let G = new Float32Array(T), D = new Float32Array(T);

      const passerFx = (voies, liste, base) => {
        let s = voies;
        liste.forEach((e, i) => {
          const m = registre.get(e.fx);
          try {
            const n = s[0].length, x = essayer(m, contexte(sr, n, hash(base + "/" + i + e.fx), r.hauteur, r.boucle), s, e.p);
            s = x.length === 2 ? x : [x[0], x[0].slice()];
          } catch (err) { rapport.push("effet " + e.fx + " ignoré : " + err.message); }
        });
        return s;
      };

      r.couches.forEach((c, ic) => {
        if (c.muet) return;
        const m = registre.get(c.gen), gain = Math.pow(10, c.gain / 20);
        const pg = Math.cos((c.pan + 1) * Math.PI / 4) * Math.SQRT2, pd = Math.sin((c.pan + 1) * Math.PI / 4) * Math.SQRT2;
        let rep = c.rep > 0 ? Math.max(0.03, c.rep) : 0;
        if (rep && r.boucle) rep = r.duree / Math.max(1, Math.round(r.duree / rep));
        const continu = r.boucle && !rep, d0 = continu ? 0 : Math.round(c.debut * sr);
        const lg = new Float32Array(T), ld = new Float32Array(T);
        const coups = rep ? Math.min(COUPS_MAX, Math.ceil((T - d0) / (rep * sr))) : 1;
        const tours = r.boucle && rep ? Math.round(r.duree / rep) : 1e9;
        for (let k = 0; k < coups; k++) {
          const g = hash(graine + ":" + ic + ":" + c.gen + ":" + (k % tours)), dehors = hasard(g ^ 0x5bd1e995);
          let pos = d0 + Math.round(k * rep * sr + (rep ? (dehors() - 0.5) * c.alea * rep * 0.5 * sr : 0));
          if (pos < 0) pos = 0;
          const n = continu ? T : Math.min(T - pos, c.duree > 0 ? Math.round(c.duree * sr) : T - pos);
          if (n < 8) continue;
          const force = rep ? 1 - c.alea * 0.5 * dehors() : 1, ton = r.hauteur + (rep ? (dehors() - 0.5) * c.alea * 4 : 0);
          let s;
          try { s = essayer(m, contexte(sr, n, g, ton, r.boucle && continu), null, c.p); }
          catch (err) { rapport.push("couche " + (ic + 1) + " (" + c.gen + ") muette : " + err.message); return; }
          const a = s[0], b = s[1] || s[0];
          const at = continu ? 0 : Math.max(1, c.att * sr), fi = continu ? 0 : Math.max(sr * 0.003, Math.min(n * 0.9, c.fin * sr)), de = c.dec > 0 && !continu ? Math.exp(-1 / (c.dec * sr)) : 1;
          let e = 1;
          for (let i = 0; i < n; i++) {
            let q = e * force * gain; e *= de;
            if (i < at) { const u = i / at; q *= u * u * (3 - 2 * u); }
            const reste = n - 1 - i;
            if (reste < fi) q *= reste / fi;
            lg[pos + i] += a[i] * q * pg; ld[pos + i] += b[i] * q * pd;
          }
        }
        const s = passerFx([lg, ld], c.fx, graine + "/c" + ic);
        for (let i = 0; i < T; i++) { G[i] += s[0][i]; D[i] += s[1][i]; }
      });

      let voies = passerFx([G, D], r.fx, graine + "/m");
      if (!o.sansEq) egaliser(voies, sr, r.eq);
      voies = voies.map((x) => filtrer(x, sr, "haut", 16, 0.707));

      if (r.boucle) voies = voies.map((x) => {
        const y = x.slice(avant, avant + N);
        for (let i = 0; i < croise; i++) { const t = i / croise; y[i] = x[avant + i] * Math.sin(t * Math.PI / 2) + x[avant + N + i] * Math.cos(t * Math.PI / 2); }
        return y;
      });
      else {
        const f = Math.min(N >> 1, Math.round(sr * 0.004)), d = Math.min(N >> 2, Math.round(sr * 0.0006));
        for (const x of voies) { for (let i = 0; i < f; i++) x[N - 1 - i] *= i / f; for (let i = 0; i < d; i++) x[i] *= i / d; }
      }
      if (o.canaux === 1) { const x = new Float32Array(N); for (let i = 0; i < N; i++) x[i] = (voies[0][i] + voies[1][i]) * 0.5; voies = [x]; }
      const c = crete(voies), k = c > 1e-6 ? 0.89 * Math.pow(10, r.volume / 20) / c : 0;
      for (const x of voies) for (let i = 0; i < N; i++) x[i] *= k;
      if (!k) rapport.push("le son est silencieux");
      return { canaux: voies, sr, duree: N / sr, boucle: r.boucle, rapport };
    };

    const mesurer = (rendu) => {
      const x = rendu.canaux[0], n = x.length;
      let s = 0, dc = 0, fini = true, saut = 0;
      for (let i = 0; i < n; i++) { if (!isFinite(x[i])) fini = false; s += x[i] * x[i]; dc += x[i]; if (i) saut = Math.max(saut, Math.abs(x[i] - x[i - 1])); }
      return { crete: crete(rendu.canaux), rms: 10 * Math.log10(s / n + 1e-12), continu: dc / n, fini, saut, raccord: Math.abs(x[0] - x[n - 1]) };
    };

    /* ---------- fichiers ---------- */
    const wav = (rendu, options) => {
      const o = options || {}, bits = o.bits === 24 ? 24 : 16, nc = rendu.canaux.length, n = rendu.canaux[0].length, oct = bits / 8;
      const pad = (n * nc * oct) & 1, taille = n * nc * oct, smpl = rendu.boucle ? 68 : 0, b = new ArrayBuffer(44 + taille + pad + smpl), v = new DataView(b);
      const mot = (p, s) => { for (let i = 0; i < 4; i++) v.setUint8(p + i, s.charCodeAt(i)); };
      mot(0, "RIFF"); v.setUint32(4, b.byteLength - 8, true); mot(8, "WAVE"); mot(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
      v.setUint16(22, nc, true); v.setUint32(24, rendu.sr, true); v.setUint32(28, rendu.sr * nc * oct, true); v.setUint16(32, nc * oct, true); v.setUint16(34, bits, true);
      mot(36, "data"); v.setUint32(40, taille, true);
      let p = 44;
      for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) {
        const s = borne(rendu.canaux[c][i], -1, 1);
        if (bits === 16) { v.setInt16(p, Math.round(s * 32767), true); p += 2; }
        else { const q = Math.round(s * 8388607); v.setUint8(p, q & 255); v.setUint8(p + 1, (q >> 8) & 255); v.setUint8(p + 2, (q >> 16) & 255); p += 3; }
      }
      if (smpl) {
        p += pad; mot(p, "smpl"); v.setUint32(p + 4, 60, true); v.setUint32(p + 16, Math.round(1e9 / rendu.sr), true); v.setUint32(p + 20, 60, true);
        v.setUint32(p + 36, 1, true); v.setUint32(p + 52, 0, true); v.setUint32(p + 56, n - 1, true);
      }
      return new Uint8Array(b);
    };
    const table = new Uint32Array(256).map((_, i) => { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = (d) => { let c = 0xffffffff; for (let i = 0; i < d.length; i++) c = table[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    /** fichiers : [{nom, donnees: Uint8Array | texte}] -> une archive .zip */
    const zip = (fichiers) => {
      const enc = new TextEncoder(), morceaux = [], annuaire = [];
      let pos = 0;
      for (const f of fichiers) {
        const nom = enc.encode(f.nom), d = typeof f.donnees === "string" ? enc.encode(f.donnees) : f.donnees, c = crc(d);
        const t = new DataView(new ArrayBuffer(30)), a = new DataView(new ArrayBuffer(46));
        t.setUint32(0, 0x04034b50, true); t.setUint16(4, 20, true); t.setUint16(6, 2048, true); t.setUint16(12, 33, true); t.setUint32(14, c, true); t.setUint32(18, d.length, true); t.setUint32(22, d.length, true); t.setUint16(26, nom.length, true);
        a.setUint32(0, 0x02014b50, true); a.setUint16(4, 20, true); a.setUint16(6, 20, true); a.setUint16(8, 2048, true); a.setUint16(14, 33, true); a.setUint32(16, c, true); a.setUint32(20, d.length, true); a.setUint32(24, d.length, true); a.setUint16(28, nom.length, true); a.setUint32(42, pos, true);
        morceaux.push(new Uint8Array(t.buffer), nom, d); annuaire.push(new Uint8Array(a.buffer), nom); pos += 30 + nom.length + d.length;
      }
      const ta = annuaire.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
      e.setUint32(0, 0x06054b50, true); e.setUint16(8, fichiers.length, true); e.setUint16(10, fichiers.length, true); e.setUint32(12, ta, true); e.setUint32(16, pos, true);
      const tout = [...morceaux, ...annuaire, new Uint8Array(e.buffer)], z = new Uint8Array(tout.reduce((s, x) => s + x.length, 0));
      let p = 0;
      for (const m of tout) { z.set(m, p); p += m.length; }
      return z;
    };

    return { version: VERSION, api: API, eqBase: EQ_BASE, outils, brancher, lister, refus: () => refus.map((x) => ({ ...x })), valider, rendre, mesurer, egaliser, wav, zip };
  };

  // l'empreinte du bloc : si une seule lettre du moteur change, elle change
  const texte = usine.toString().replace(/\r\n/g, "\n");
  let h1 = 2166136261, h2 = 5381;
  for (let i = 0; i < texte.length; i++) { const c = texte.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = (Math.imul(h2, 33) + c) | 0; }
  const bloc = usine();
  bloc.empreinte = (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
  Object.freeze(bloc.eqBase);
  Object.defineProperty(globalThis, "Atelier", { value: Object.freeze(bloc), writable: false, configurable: false, enumerable: true });
})();
