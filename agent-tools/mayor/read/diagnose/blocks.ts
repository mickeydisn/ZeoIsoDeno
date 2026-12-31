/** The waits of waits.ts over several rounds, each with its kind of cause and what is around it. */
import { type Game, load, nearest, rules, type Wait, waitsOf } from "../waits.ts";
import { itemName } from "../../journals.ts";
import { parse } from "../../../../libs/engine/game/saves/save.ts";
import { tradeOf } from "../../../../libs/engine/game/mayor/place/gates.ts";
import { stacksTotal } from "../../../../libs/engine/game/goods/stacks.ts";
import { outs } from "../../../../libs/engine/game/rules/lookup.ts";
import type { GameState } from "../../../../libs/engine/game/types.ts";
import { codeOf, type Kind, saidWords } from "./words.ts";

export const name = (id: string) => itemName(rules, id);
export const tradeName = (key: string) => rules.builds.find((b) => tradeOf(b) === key)?.name ?? key;

export interface Town {
  round: string;
  town: string;
  game: Game;
}
export interface Block extends Wait {
  at: Town;
  kind: Kind;
  root: string;
}

const exists = (f: string) => {
  try {
    return !!Deno.statSync(f);
  } catch {
    return false;
  }
};
/** The games of a round folder (one, or one by land). */
export function townsOf(folder: string): Town[] {
  const clean = folder.replace(/\/+$/, ""), round = clean.split("/").at(-1)!;
  if (exists(`${clean}/suivi.jsonl`)) return [{ round, town: round, game: load(clean) }];
  const lands = [...Deno.readDirSync(clean)].filter((e) => e.isDirectory && exists(`${clean}/${e.name}/suivi.jsonl`)).map((e) => e.name);
  return lands.sort().map((town) => ({ round, town, game: load(`${clean}/${town}`) }));
}

export const linesIn = (b: Block) => b.at.game.suivi.filter((l) => l.t > b.from && l.t <= b.to);
const kindName = (id?: string) => rules.builds.flatMap((d) => d.grows?.kinds ?? []).find((k) => k.id === id)?.name;
/** What the thing is made from, when no workshop for it stands. */
export const inputsOf = (item: string) => (rules.builds.find((b) => outs(b, item) > 0)?.workshop?.in ?? rules.recipes.find((r) => r.out.id === item)?.in ?? []).map((c) => c.id);

/** What the mayor answered about the thing, its cause or the quest during the block, most often first. */
export function answers(b: Wait & { at: Town }): [string, number][] {
  const n = new Map<string, number>(), ids = [b.item, b.verdicts.at(-1)?.item];
  for (const l of b.at.game.suivi) {
    if (l.t <= b.from || l.t > b.to) continue;
    for (const r of l.refus ?? []) {
      if (!ids.includes(r.item) && !(b.quest && r.pour === b.quest)) continue;
      const k = /trouve de place/.test(r.dit) ? "no room" : codeOf(r.dit);
      // « powerplant q421 no room » : which building found no ground
      const what = k === "no room" ? kindName(r.dit.split(", ")[1]?.split(" ")[0]) : undefined, key = what ? `${k}|${what}` : k;
      n.set(key, (n.get(key) ?? 0) + 1);
    }
  }
  return [...n].sort((a, c) => c[1] - a[1]).map(([k, v]) => {
    const [code, what] = k.split("|");
    return [what ? `${saidWords(code)} pour ${what}` : saidWords(code), v];
  });
}

function kindOf(b: Wait & { at: Town }): Kind {
  const v = b.verdicts.at(-1);
  if (!v) return "cause non dite";
  const late = v.from === "Recherche" || /aucun atelier debout|pas bâti|personne ne le fait/.test(v.note);
  const said = answers(b)[0]?.[0];
  if (v.from !== "Transport" && (said?.startsWith("sans place") || said === "coupé de la ville")) return "pas de terrain";
  if (late) return "commencé trop tard";
  if (v.from === "Transport" || v.from === "Place") return "transport et réserves";
  if (rules.builds.some((d) => d.extractor?.item === v.item) || v.note === "à ramasser" || v.note === "gisement épuisé") return "extraction trop petite";
  return v.from === "Monde" || v.from === "Courant" || v.from === "Ateliers" ? "atelier debout qui tourne mal" : "cause non dite";
}

export function blocksOf(towns: Town[]): Block[] {
  return towns.flatMap((at) =>
    waitsOf(at.game).map((w) => ({ ...w, at, kind: kindOf({ ...w, at }), root: w.verdicts.at(-1)?.item ?? w.item }))
  ).sort((a, b) => (b.to - b.from) - (a.to - a.from));
}

/** The trades that make `item`, at the sheet nearest `t`: figures and why they wait. */
export function shopsOf(game: Game, item: string, t: number) {
  const shop = nearest(game.shops, t), keys = [...new Set(rules.builds.filter((b) => outs(b, item) > 0 || b.extractor?.item === item).map(tradeOf))];
  const list = keys.flatMap((k) => shop?.metiers[k] ? [shop.metiers[k]] : []);
  const sum = (f: (m: typeof list[number]) => number) => list.reduce((n, m) => n + f(m), 0), gens = sum((m) => m.gens);
  const whys = new Map<string, number>();
  for (const m of list) for (const [c, v] of Object.entries(m.attend ?? {})) whys.set(c, (whys.get(c) ?? 0) + v * m.gens / Math.max(1, gens));
  return {
    standing: sum((m) => m.n), places: sum((m) => m.places), wanted: sum((m) => m.voulus), gens,
    work: Math.round(100 * sum((m) => m.travail * m.gens) / Math.max(1, gens)),
    whys: [...whys].sort((a, b) => b[1] - a[1]).filter(([, v]) => v >= 0.1).slice(0, 2),
  };
}

const saves = new Map<string, GameState | undefined>();
/** A save of a game, read once. */
export function save(folder: string, file: string): GameState | undefined {
  const path = `${folder}/${file}`;
  if (!saves.has(path)) {
    let state: GameState | undefined;
    if (exists(path)) {
      const raw = JSON.parse(Deno.readTextFileSync(path));
      state = parse(typeof raw.save === "string" ? raw.save : JSON.stringify(raw)).state ?? undefined;
    }
    saves.set(path, state);
  }
  return saves.get(path);
}
/** The saves of a game (every five days, at each age, the last), with the minute of each. */
export function savesOf(game: Game): { file: string; t: number }[] {
  const end = game.suivi.at(-1)?.t ?? 0;
  return [...Deno.readDirSync(game.folder)].flatMap(({ name: file }) => {
    const day = file.match(/^jour-(\d+)\.json$/)?.[1], age = file.match(/^age(\d+)\.json$/)?.[1];
    const t = day ? Number(day) * 24 : age ? game.steps.find((s) => s.sort === "age" && s.id === age)?.t : file === "fin.json" ? end : undefined;
    return t === undefined ? [] : [{ file, t }];
  }).sort((a, b) => a.t - b.t);
}

/** Where `item` lies at `t`: the sheet, and the biggest pile with its distance to the nearest workshop taking it. */
export function lies(game: Game, item: string, t: number): string {
  const a = nearest(game.sheets, t)?.articles[item] ?? {};
  const parts = ([["en réserve", a.r], ["en sortie d'atelier", a.s], ["en tas au loin", a.l], ["en entrée d'autres ateliers", a.e], ["sur des chantiers", a.c], ["en route", a.p]] as const)
    .flatMap(([k, n]) => n ? [`${n} ${k}`] : []);
  if (!parts.length) return "nulle part";
  if ((a.l ?? 0) < 100) return parts.join(", ");
  const near = nearest(savesOf(game), t), s = near && save(game.folder, near.file);
  if (!s) return parts.join(", ");
  const amount = (list?: readonly { id: string; n: number }[]) => list?.find((x) => x.id === item)?.n ?? 0;
  const takers = s.placed.filter((q) => rules.builds.find((d) => d.id === q.build)?.workshop?.in.some((c) => c.id === item));
  const piles = s.placed.map((q) => ({ q, n: amount(q.store) + amount(q.by) })).filter((p) => p.n && !stacksTotal(rules.builds.find((d) => d.id === p.q.build), p.q)).sort((x, y) => y.n - x.n);
  const big = piles[0];
  if (!big || !takers.length) return parts.join(", ");
  const far = Math.round(Math.min(...takers.map((q) => Math.hypot(q.x - big.q.x, q.y - big.q.y))));
  return `${parts.join(", ")} (plus gros tas à la min ${Math.round(near!.t)} : ${big.n}, à ${far} cases de l'atelier qui l'utilise)`;
}
