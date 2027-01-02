/**
 * Things that should never be, looked for in the journals and saves of one game.
 * Imported by read/diagnose.ts, which prints them.
 */
import { rules } from "../waits.ts";
import { homesNow } from "../../../../libs/engine/game/people/homes.ts";
import { undone } from "../../../../libs/engine/game/history/read.ts";
import { buildName } from "../../journals.ts";
import { name, save, savesOf, tradeName, type Town } from "./blocks.ts";
import { codeOf, saidWords } from "./words.ts";

/** How bad it is (to keep the worst) and the words. */
export interface Hit {
  weight: number;
  text: string;
}
type Check = (at: Town) => Hit | undefined;
const worst = (list: Hit[]) => list.sort((a, b) => b.weight - a.weight)[0];
const m = Math.round;

const pen: Check = ({ game }) => {
  const n = new Map<string, { from: number; to: number; sheets: number; gens: number }>();
  for (const s of game.shops) {
    for (const [k, v] of Object.entries(s.metiers)) {
      if (!v.attend?.no_beasts || !v.gens) continue;
      const x = n.get(k) ?? { from: s.t, to: s.t, sheets: 0, gens: 0 };
      x.to = s.t, x.sheets++, x.gens = Math.max(x.gens, v.gens), n.set(k, x);
    }
  }
  return worst([...n].filter(([, x]) => x.sheets >= 2).map(([k, x]) => ({ weight: x.sheets, text: `${tradeName(k)} min ${m(x.from)}-${m(x.to)}, jusqu'à ${x.gens} pers.` })));
};

const heap: Check = ({ game }) => {
  const n = new Map<string, { from: number; to: number; most: number; times: number }>();
  for (const sheet of game.sheets) {
    const shop = game.shops.find((s) => s.t === sheet.t);
    for (const [k, v] of Object.entries(shop?.metiers ?? {})) {
      if ((v.attend?.input_empty ?? 0) + (v.attend?.reserve_not_linked ?? 0) < 0.2) continue;
      for (const c of rules.builds.find((b) => b.id === k || `${b.id}` === k.split("~")[0])?.workshop?.in ?? []) {
        const l = sheet.articles[c.id]?.l ?? 0;
        if (l < 200) continue;
        const key = `${name(c.id)} (attendu par ${tradeName(k)})`, x = n.get(key) ?? { from: sheet.t, to: sheet.t, most: 0, times: 0 };
        x.to = sheet.t, x.most = Math.max(x.most, l), x.times++, n.set(key, x);
      }
    }
  }
  return worst([...n].map(([k, x]) => ({ weight: x.times * x.most, text: `${k} jusqu'à ${x.most}, min ${m(x.from)}-${m(x.to)}` })));
};

const lazy: Check = ({ game }) => {
  const run = new Map<string, { from: number; gens: number }>(), hits: Hit[] = [];
  for (const s of game.shops) {
    for (const [k, v] of Object.entries(s.metiers)) {
      if (v.gens < 5 || v.travail >= 0.1) {
        run.delete(k);
        continue;
      }
      const x = run.get(k) ?? { from: s.t, gens: v.gens };
      x.gens = Math.max(x.gens, v.gens), run.set(k, x);
      if (s.t - x.from >= 10) hits.push({ weight: (s.t - x.from) * x.gens, text: `${tradeName(k)} ${x.gens} pers. min ${m(x.from)}-${m(s.t)}` });
    }
  }
  return worst(hits);
};

const beds: Check = ({ game }) => {
  const closed = (file: string) => {
    const s = save(game.folder, file);
    return s ? homesNow(s, rules).closed : 0;
  };
  if (!closed("fin.json")) return;
  const first = savesOf(game).find((s) => closed(s.file));
  if (!first) return;
  // from when on, to the end, is hardly anybody idle
  const after = game.suivi.filter((l) => l.t >= first.t - 24), busy = (l: typeof after[number]) => (l.libre ?? 0) <= 2;
  let left = after.filter(busy).length;
  const start = after.findIndex((l, i) => {
    if (!busy(l)) return false;
    if (left / (after.length - i) >= 0.8) return true;
    left--;
    return false;
  });
  const rest = after.slice(start);
  if (start < 0 || rest.length < 30 || !rest.some((l) => l.refus?.some((r) => codeOf(r.dit) === "hands"))) return;
  const share = m(100 * rest.filter(busy).length / rest.length);
  return { weight: rest.length, text: `${closed("fin.json")} lits fermés à la fin (dès la sauvegarde min ${m(first.t)}) ; 2 libres au plus ${share} % du temps de la min ${m(rest[0].t)} à la fin, et bras manquants` };
};

const refused: Check = ({ game }) => {
  const n = new Map<string, { count: number; from: number; said: string; pour: string }>();
  for (const l of game.suivi) {
    for (const r of l.refus ?? []) {
      if (["nothing", "wait", "waited", "enough", "study", "research"].includes(codeOf(r.dit))) continue;
      const key = `${r.pour} ${codeOf(r.dit)}`, x = n.get(key) ?? { count: 0, from: l.t, said: saidWords(r.dit), pour: r.item ? name(r.item) : r.pour === "square" ? "place de quartier" : rules.objectives.find((o) => o.id === r.pour)?.text ?? r.pour };
      x.count++, n.set(key, x);
    }
  }
  return worst([...n.values()].filter((x) => x.count >= 20).map((x) => ({ weight: x.count, text: `${x.pour} : « ${x.said} » ×${x.count} dès la min ${m(x.from)}` })));
};

const redone: Check = ({ game }) => {
  const h = save(game.folder, "fin.json")?.history;
  return worst((h ? undone(h) : []).filter((u) => u.removed >= 3).map((u) => ({ weight: u.removed, text: `${buildName(rules, u.build)} retiré ${u.removed} fois sur ${u.placed} poses` })));
};

const porters: Check = ({ game }) => {
  let from: number | undefined;
  const hits: Hit[] = [];
  for (const l of game.suivi) {
    const r = l.porteurs?.relais;
    if (!r?.places || r.gens < r.places || r.vides || (l.libre ?? 0) < 5) {
      from = undefined;
      continue;
    }
    from ??= l.t;
    if (l.t - from >= 30) hits.push({ weight: l.t - from, text: `${r.gens}/${r.places} places, ${l.libre} libres, min ${m(from)}-${m(l.t)}` });
  }
  return worst(hits);
};

export const CHECKS: [string, Check][] = [
  ["Enclos sans couple mais avec du monde", pen],
  ["Gros tas au loin pendant qu'un atelier attend", heap],
  ["5 personnes ou plus à moins de 10 % de travail", lazy],
  ["Lits fermés et bras manquants", beds],
  ["Porteurs au complet avec des gens libres", porters],
  ["Même refus 20 fois ou plus", refused],
  ["Posé puis retiré", redone],
];
