/* =====================================================================
   MES MODULES — le seul fichier à toucher pour ajouter un générateur ou un
   effet. Le bloc (bloc-sons.js) ne bouge jamais.
   Exemple : un sonar de sous-marin. Copie-le, change l'id et le calcul.
   ===================================================================== */
Atelier.brancher({
  id: "sonar",
  type: "gen",            // "gen" fabrique un son, "fx" transforme un son
  api: 1,
  version: "1",
  nom: "Sonar",
  note: "Le ping d'un sous-marin et ses échos. Exemple de module branché.",
  params: {
    freq: { nom: "Fréquence", min: 200, max: 6000, def: 1450, unite: "Hz", courbe: "exp" },
    echos: { nom: "Échos", min: 0, max: 8, def: 4 },
    ecart: { nom: "Écart", min: 0.1, max: 2, def: 0.55, unite: "s" },
  },
  // ctx : n (longueur), sr (échantillons par seconde), rng() (hasard à graine), hz(f), outils
  rendre(ctx, p) {
    const son = new Float32Array(ctx.n);
    for (let k = 0; k <= Math.round(p.echos); k++) {
      const debut = Math.round(k * p.ecart * ctx.sr);
      if (debut < ctx.n) ctx.outils.mode(son, debut, ctx.sr, ctx.hz(p.freq) * (1 - k * 0.002), 0.22 + k * 0.05, 0.6 * Math.pow(0.45, k), 0);
    }
    return son;
  },
});

/* Un son qui utilise ce module : une simple recette. */
SONS_DEPART.push({ format: 1, id: "sonar", nom: "Sonar", cat: "Film", duree: 5, graine: 7,
  couches: [{ gen: "sonar", p: {} }, { gen: "nappe", p: { freq: 45, accord: "octave" }, gain: -18, att: 0.5, fin: 1.5 }],
  fx: [{ fx: "espace", p: { taille: 0.9, duree: 4, sombre: 0.6, dose: 0.5 } }] });
