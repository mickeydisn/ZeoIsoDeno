/* =====================================================================
   VRAIS SONS — chaque fichier importé devient un module branché sur le bloc.
   Les fichiers restent dans ce navigateur (IndexedDB), rien n'est envoyé.
   ===================================================================== */
globalThis.VraisSons = (function () {
  "use strict";
  const SR = 44100, MAX = 40, vus = new Map();
  let base = null;
  const attendre = (q) => new Promise((ok, ko) => { q.onsuccess = () => ok(q.result); q.onerror = () => ko(q.error); });
  const magasin = (mode) => base.transaction("sons", mode).objectStore("sons");
  const brancher = (v) => {
    const n0 = v.canaux[0].length;
    const res = Atelier.brancher({
      id: v.id, type: "gen", api: 1, version: "1", nom: v.nom, note: "Vrai enregistrement importé.",
      params: {
        depart: { nom: "Couper le début", min: 0, max: Math.max(0.01, +(v.duree * 0.95).toFixed(3)), def: 0, unite: "s" },
        vitesse: { nom: "Vitesse", min: 0.2, max: 5, def: 1, unite: "×", courbe: "exp", aide: "Lent = plus grave et plus gros. Rapide = plus aigu et plus petit." },
        sens: { nom: "Sens", choix: [["endroit", "À l'endroit"], ["envers", "À l'envers"]], def: "endroit" },
        tourne: { nom: "Quand il finit", choix: [["non", "Silence"], ["oui", "Recommence"]], def: "non" },
      },
      rendre(ctx, p) {
        const a0 = Math.min(n0 - 2, Math.floor(p.depart * SR)), L = n0 - a0, pas = p.vitesse * ctx.hz(1000) / 1000 * SR / ctx.sr, tourne = p.tourne === "oui" || ctx.boucle, X = Math.min(Math.floor(L / 4), Math.floor(SR * 0.25)), tour = L - X;
        return v.canaux.map((c) => {
          const o = new Float32Array(ctx.n);
          const lire = (x) => { const y = p.sens === "envers" ? n0 - 1 - x : a0 + x, i = Math.floor(y), t = y - i, b = c[i] || 0, d = c[i + 1] || 0, a = i ? c[i - 1] || 0 : b, e = c[i + 2] || 0; return b + 0.5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))); };
          for (let k = 0, x = 0; k < ctx.n; k++, x += pas) {
            if (x < tour) o[k] = lire(x);
            else if (!tourne) { if (x >= L - 1) break; o[k] = lire(x); }
            else { const y = (x - tour) % tour, g = y < X ? y / X : 1; o[k] = lire(y) * Math.sin(g * Math.PI / 2) + (g < 1 ? lire(tour + y) * Math.cos(g * Math.PI / 2) : 0); }
          }
          return o;
        });
      },
    });
    if (res.ok) vus.set(v.id, v);
    return res;
  };
  const ajouter = async (fichier) => {
    if (fichier.size > 80e6) throw new Error("fichier trop gros (80 Mo au plus)");
    let b;
    try { b = await new OfflineAudioContext(2, 1, SR).decodeAudioData(await fichier.arrayBuffer()); } catch { throw new Error("ce fichier n'est pas un son lisible ici"); }
    const n = Math.min(b.length, MAX * SR);
    if (n < 100) throw new Error("ce son est vide");
    const nom = fichier.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 40) || "Vrai son";
    const canaux = []; for (let c = 0; c < Math.min(2, b.numberOfChannels); c++) canaux.push(b.getChannelData(c).slice(0, n));
    const v = { id: "vrai-" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36), nom, duree: n / SR, canaux };
    const res = brancher(v); if (!res.ok) throw new Error(res.erreurs[0]);
    if (base) { try { await attendre(magasin("readwrite").put(v)); } catch { base = null; } }
    return v;
  };
  const supprimer = async (id) => { vus.delete(id); if (base) await attendre(magasin("readwrite").delete(id)); };
  const pret = (async () => {
    try {
      const q = indexedDB.open("atelier-sons", 1); q.onupgradeneeded = () => q.result.createObjectStore("sons", { keyPath: "id" });
      base = await Promise.race([attendre(q), new Promise((_, ko) => setTimeout(() => ko(new Error("trop long")), 2500))]);
      for (const v of await attendre(magasin("readonly").getAll())) brancher(v);
    } catch { base = null; }
  })();
  return { pret, ajouter, supprimer, liste: () => [...vus.values()].map(({ id, nom, duree }) => ({ id, nom, duree })), garde: () => !!base };
})();
