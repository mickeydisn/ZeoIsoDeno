/**
 * Les problèmes de `checkRules` (écrits en anglais, avec un chemin comme `builds[3].cost[0]`)
 * traduits en phrases simples pour Gaïlen. Pur : sert à la page ET au serveur.
 *
 *   frenchProblem("builds[3].cost[0]: unknown item \"ghost\"", doc)
 *   -> « Bâtiment « Cueilleur de bois » (n° 4), coût, ligne 1 : l'objet « ghost » n'existe pas. »
 */

const SECTIONS: Record<string, string> = {
  items: "Objet",
  recipes: "Recette",
  harvest: "Cueillette",
  builds: "Bâtiment",
  objectives: "Objectif",
  unlocks: "Recherche",
  ages: "Âge",
};

const PARTS: Record<string, string> = {
  cost: "coût",
  in: "ingrédients",
  out: "résultat",
  at: "où on la fabrique",
  extractor: "poste",
  workshop: "atelier",
  effects: "effets",
  builds: "bâtiments",
  role: "rôle",
  stack: "taille de pile",
  seconds: "secondes",
  name: "nom",
  id: "identifiant",
  tool: "outil",
  gives: "ce que ça donne",
  hits: "coups",
  item: "objet",
  n: "nombre",
  perMin: "par minute",
  need: "plantes nécessaires",
  radius: "rayon",
  carry: "charge",
  bag: "sac",
  houses: "places",
  capacity: "capacité",
  age: "âge",
};

/** Le « où » d'un problème, en mots simples : « Bâtiment « Poste » (n° 4), coût, ligne 1 ». */
function where(path: string, doc: unknown): string {
  const m = path.match(/^(items|recipes|harvest|builds|objectives|unlocks|ages)\[(\d+)\](.*)$/);
  if (!m) {
    if (path.startsWith("phase ")) return `Âge « ${path.slice(6)} »`;
    if (path.startsWith("settings")) return `Réglage « ${path.replace(/^settings\.?/, "") || "réglages"} »`;
    if (path.startsWith("texts.")) return `Texte « ${path.slice(6)} »`;
    return path;
  }
  const [, sec, idx, rest] = m;
  const row = (doc as Record<string, unknown[]> | undefined)?.[sec]?.[Number(idx)] as { name?: string; id?: string | number } | undefined;
  const label = row?.name ?? row?.id;
  let out = `${SECTIONS[sec]}${label ? ` « ${label} »` : ""} (n° ${Number(idx) + 1})`;
  for (const part of rest.split(/(?=\.|\[)/).filter(Boolean)) {
    const i = part.match(/^\[(\d+)\]$/);
    out += i ? ` ligne ${Number(i[1]) + 1}` : `, ${PARTS[part.slice(1)] ?? part.slice(1)}`;
  }
  return out;
}

/** Le « pourquoi » : les phrases connues de checkRules ; le reste est gardé tel quel. */
function why(text: string): string {
  let m;
  if ((m = text.match(/^unknown item "(.*)"$/))) return `l'objet « ${m[1]} » n'existe pas (regarde la liste des objets).`;
  if ((m = text.match(/^unknown item (.*)$/))) return `un objet n'existe pas : ${m[1]}.`;
  if ((m = text.match(/^unknown build (.*)$/))) return `le bâtiment ${m[1]} n'existe pas.`;
  if ((m = text.match(/^expected a number between (\S+) and (\S+), got (.*?); using .*$/))) return `il faut un nombre entre ${m[1]} et ${m[2]} (il y a ${m[3]}).`;
  if ((m = text.match(/^expected a text, got (.*)$/))) return `il faut un texte (il y a ${m[1]}).`;
  if ((m = text.match(/^needs "(.*)", which does not exist$/))) return `il dépend de « ${m[1]} », qui n'existe pas.`;
  if (text === "needs itself (a loop)") return "il dépend de lui-même (une boucle).";
  if (text === "expected a list") return "il faut une liste.";
  if (text === "expected an object") return "il faut un objet { ... }.";
  if (text === "missing") return "il manque.";
  if ((m = text.match(/^missing \(used by (.*)\)$/))) return `il manque (utilisé par ${m[1]}).`;
  if ((m = text.match(/^(?:item|build|recipe|unlock|objective) id "(.*)" empty or twice$/))) return `l'identifiant « ${m[1]} » est vide ou déjà pris.`;
  if ((m = text.match(/^unknown role (.*)$/))) return `le rôle ${m[1]} n'est pas connu.`;
  if ((m = text.match(/^"(.*)" is not "hand" or a table build$/))) return `« ${m[1]} » n'est ni « hand » (à la main) ni une table.`;
  if (text === "a home needs `houses`") return "une hutte doit dire combien elle loge (houses).";
  if (text === "a depot needs `capacity`") return "une réserve doit avoir une capacité (capacity).";
  if (text === "a post needs `extractor`") return "un poste doit avoir un extractor (objet, débit, plantes).";
  if ((m = text.match(/^rule "(.*)" twice$/))) return `la règle « ${m[1]} » est écrite deux fois.`;
  if ((m = text.match(/^next "(.*)" does not exist$/))) return `l'objectif suivant « ${m[1]} » n'existe pas.`;
  if (text === "is needed but nothing that comes back gives it: the game could get stuck") return "il est nécessaire, mais rien qui repousse n'en donne : le jeu pourrait être bloqué.";
  if ((m = text.match(/^expected (\d+), got (.*)$/))) return `il faut ${m[1]} (il y a ${m[2]}).`;
  return text;
}

/** Une phrase de checkRules en français. `doc`: le JSON des règles, pour nommer la ligne. */
export function frenchProblem(problem: string, doc?: unknown): string {
  const i = problem.indexOf(": ");
  if (i < 0) return problem;
  const path = problem.slice(0, i);
  const reason = why(problem.slice(i + 2));
  // « objective m_wood: next ... », « item wood: ... » : le chemin est déjà un mot
  return `${where(path, doc)} : ${reason}`;
}

/**
 * Les champs de `sent` qui n'existent pas dans `kept` (le texte que le magasin va écrire).
 * Si le code ne connaît pas un champ, le magasin l'effacerait sans rien dire : on le refuse avant.
 */
export function lostFields(sent: unknown, kept: unknown, path = ""): string[] {
  if (Array.isArray(sent)) {
    if (!Array.isArray(kept)) return [path || "(racine)"];
    return sent.flatMap((v, i) => lostFields(v, kept[i], `${path}[${i}]`));
  }
  if (sent && typeof sent === "object") {
    if (!kept || typeof kept !== "object") return [path || "(racine)"];
    const k = kept as Record<string, unknown>;
    return Object.entries(sent as Record<string, unknown>).flatMap(([key, v]) => {
      if (v === undefined) return [];
      const p = path ? `${path}.${key}` : key;
      return key in k ? lostFields(v, k[key], p) : [p];
    });
  }
  return [];
}
