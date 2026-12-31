/**
 * Applies changements.json to the rule files as they are today. The result goes to regles/ (or --sortie); with --ecrire the
 * changed files also go to iso-config/game-rules/, refused on a conflict (unless --force) or a problem. A present value that
 * is neither avant nor apres is a conflict: not applied, unless --force or the change says `remplace` (the villages).
 *   deno run -A --no-lock --no-check --config deno.json agent-tools/maire-equilibre/propositions/appliquer.ts [--force] [--ecrire]
 */
import { ACTUELLES, type Brut, type Fichiers, fichiersDe, ICI, lire } from "./lib/regles.ts";
import { formatPhase } from "../../../libs/engine/game/phases.ts";

const args = Deno.args;
const force = args.includes("--force");
const ecrire = args.includes("--ecrire");
const opt = (nom: string) => args.find((a) => a.startsWith(`--${nom}=`))?.slice(nom.length + 3);
const liste = opt("liste") ?? `${ICI}changements.json`;
const sortie = opt("sortie") ?? `${ICI}regles/`;
const dossier = sortie.endsWith("/") ? sortie : `${sortie}/`;

type Site = { fichier: string; val: () => unknown; set: (v: unknown) => void };
type Resultat = { sorte: string; nom: string; statut: "applique" | "deja" | "conflit" | "introuvable"; valeurs: string[] };

/** Stacks and lists in any order are the same: a canonical text to compare. */
function canon(v: unknown): unknown {
  if (Array.isArray(v)) return v.map((e) => JSON.stringify(canon(e))).sort();
  if (v && typeof v === "object") return Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon((v as Brut)[k])]));
  return v;
}
const norme = (v: unknown): string => JSON.stringify(canon(v ?? null));

const champ = (fichier: string, obj: Brut, cle: string): Site => ({
  fichier,
  val: () => obj[cle],
  set: (v) => {
    obj[cle] = v;
  },
});

/** Every place where the field of the change stands, in every file that has it. */
function sitesDe(c: Brut, F: Fichiers): Site[] {
  const out: Site[] = [];
  for (const [fichier, f] of Object.entries(F)) {
    if (c.fichier && !fichier.startsWith(c.fichier)) continue;
    const lst = (liste: string): Brut[] => (f[liste] ?? []).filter((e: Brut) => e.id === c.id);
    switch (c.sorte) {
      case "recherche":
        for (const e of lst("unlocks")) if ("cost" in e) out.push(champ(fichier, e, "cost"));
        break;
      case "atelier":
        for (const e of lst("builds")) if (e.workshop && (c.champ in e.workshop || c.avant === null)) out.push(champ(fichier, e.workshop, c.champ));
        break;
      case "main":
        for (const e of lst("recipes")) if (c.champ in e) out.push(champ(fichier, e, c.champ));
        break;
      case "cout":
        for (const e of lst("builds")) if ("cost" in e) out.push(champ(fichier, e, "cost"));
        break;
      case "etape":
        for (const e of lst("builds")) if (e.stages?.[c.n] && "cost" in e.stages[c.n]) out.push(champ(fichier, e.stages[c.n], "cost"));
        break;
      case "niveau":
        for (const e of lst("levelCosts")) if ("cost" in e) out.push(champ(fichier, e, "cost"));
        break;
      case "quete":
        for (const e of lst("objectives")) if (e.when && "n" in e.when) out.push(champ(fichier, e.when, "n"));
        break;
      case "piece":
        for (const b of (f.builds ?? []).filter((b: Brut) => c.id === "*" || b.id === c.id)) {
          for (const k of b.grows?.kinds ?? []) if (k.id === c.kind && "cost" in k) out.push(champ(fichier, k, "cost"));
        }
        break;
      case "archive":
        for (const e of lst("builds")) if ("archive" in e) out.push(champ(fichier, e, "archive"));
        break;
      case "echange":
        for (const e of lst("neighbours")) if (c.champ in e) out.push(champ(fichier, e, c.champ));
        break;
      case "reglage": {
        const cles = String(c.chemin).split(".");
        const cle = cles.pop()!;
        const parent = cles.reduce((o: Brut | undefined, k) => o?.[k], f);
        if (parent && cle in parent) out.push(champ(fichier, parent, cle));
        break;
      }
    }
  }
  return out;
}

function traiter(c: Brut, F: Fichiers): Resultat {
  const sorte = String(c.sorte);
  const nom = String(c.id ?? c.chemin);
  const tous = sitesDe(c, F);
  const avant = norme(c.avant);
  const apres = norme(c.apres);
  // a "*" kind counts only the quarters where its cost is avant or apres
  const cibles = sorte === "piece" && c.id === "*" ? tous.filter((s) => [avant, apres].includes(norme(s.val()))) : tous;
  if (!cibles.length) return { sorte, nom, statut: "introuvable", valeurs: [] };
  const valeurs = cibles.filter((s) => ![avant, apres].includes(norme(s.val()))).map((s) => JSON.stringify(s.val()));
  if (valeurs.length && !force && !c.remplace) return { sorte, nom, statut: "conflit", valeurs };
  const aMettre = cibles.filter((s) => norme(s.val()) !== apres);
  for (const s of aMettre) s.set(structuredClone(c.apres));
  return { sorte, nom, statut: aMettre.length ? "applique" : "deja", valeurs: c.remplace ? [] : valeurs };
}

const F0 = await fichiersDe(ACTUELLES);
const F = structuredClone(F0);
const doc = JSON.parse(await Deno.readTextFile(liste));
if (doc.version !== 1) throw new Error("changements.json: version 1 expected");
const resultats: Resultat[] = (doc.changements as Brut[]).map((c) => traiter(c, F));

const identiques: string[] = [];
for (const n of Object.keys(F0)) if (formatPhase(F0[n]) !== await Deno.readTextFile(ACTUELLES + n)) identiques.push(n);
const modifies = Object.keys(F).filter((n) => formatPhase(F0[n]) !== formatPhase(F[n]));

await Deno.mkdir(dossier, { recursive: true });
for (const n of Object.keys(F)) await Deno.writeTextFile(dossier + n, formatPhase(F[n]));
await Deno.copyFile(`${ACTUELLES}mayor.json`, `${dossier}mayor.json`);

let problemes: string[];
try {
  problemes = lire(F).problems;
} catch (e) {
  problemes = [(e as Error).message];
}
const conflits = resultats.filter((r) => r.valeurs.length);

if (ecrire) {
  if ((conflits.length && !force) || problemes.length) {
    console.log("--ecrire refuse (conflit ou problème) : iso-config/ n'est pas modifié.");
  } else {
    for (const n of modifies) await Deno.writeTextFile(ACTUELLES + n, formatPhase(F[n]));
  }
}

const compte: Record<string, Record<string, number>> = {};
for (const r of resultats) {
  compte[r.sorte] ??= { applique: 0, deja: 0, conflit: 0, introuvable: 0 };
  compte[r.sorte][r.statut]++;
}
console.log("Par sorte (appliqué, déjà fait, conflit, introuvable) :");
for (const [sorte, c] of Object.entries(compte)) {
  console.log(`  ${sorte}: ${c.applique} / ${c.deja} / ${c.conflit} / ${c.introuvable}`);
}
console.log(`Conflits (${conflits.length}${force ? ", appliqués avec --force" : ""}):`);
for (const r of conflits) console.log(`  ${r.sorte} ${r.nom} : valeur présente ${r.valeurs.join(" ; ")}`);
for (const r of resultats.filter((r) => r.statut === "introuvable")) console.log(`  introuvable : ${r.sorte} ${r.nom}`);
console.log(`Problèmes du contrôle (${problemes.length}):`);
for (const p of problemes) console.log(`  ${p}`);
console.log(`Fichiers modifiés : ${modifies.join(", ") || "aucun"}`);
console.log(identiques.length ? `Écriture sans changement différente du disque : ${identiques.join(", ")}` : "Écriture sans changement : texte identique au disque.");
Deno.exit(conflits.length || problemes.length ? 1 : 0);
