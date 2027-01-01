// The rules of the linked games, deduced from those of the ISO game (read only): minutes a piece, recipes, names, ages.
// Command: deno task linked:rules (writes, ~40 s) · deno task linked:check (is the written file up to date? ~1 s) · `--rules=<folder>`: other rules
// Output: apps/demo-dungeon/web/js/linked/generated.ts. Hand choices: linkedTable.ts only.
import { ACTUELLES, fichiersDe, lire } from "../mayor/balance/lib/rules.ts";
import { valeursDe } from "../mayor/balance/lib/values.ts";
import {
  AGE_OF, type Card, cardsOf, type Data, DATA, FACES, type Flux, goodOf, type Key, KEYS, NEXT_BY_AGE, type Pair, PAIRS, ROLES, SIXTH_BY_AGE, useData,
} from "../../apps/demo-dungeon/web/js/linked/core.ts";
import { DECKS } from "../../apps/demo-dungeon/web/js/decks/decks.ts";
import { best, check } from "./linkedBalance.ts";
import { ACCORDS, FRAME, GOODS, GRID, ROUNDING, type Settings, SHORT } from "./linkedTable.ts";

export const OUT = new URL("../../apps/demo-dungeon/web/js/linked/generated.ts", import.meta.url);

export interface Source { seconds: number; recipe: string }
export interface Sources { settings: Settings[]; goods: Record<string, Source>[] }

interface Recipe { inputs: [string, number][]; out: number; seconds: number }

/** Everything read from the ISO rules and the decks: what the generated file depends on. */
async function read() {
  // (`--rules=<folder>`: a copy of the rules, to try what a change would give)
  const folder = Deno.args.find((a) => a.startsWith("--rules="))?.slice(8);
  const files = await fichiersDe(folder ? `${folder.replace(/\/$/, "")}/` : ACTUELLES), { rules } = lire(files), all = Object.values(files);
  // deno-lint-ignore no-explicit-any
  const names: Record<string, string> = Object.fromEntries(all.flatMap((f) => (f.items ?? []).map((i: any) => [i.id, i.name])));
  // deno-lint-ignore no-explicit-any
  const titles: Record<number, string> = Object.fromEntries(all.flatMap((f) => (f.ages ?? []).map((a: any) => [a.id, a.name])));
  /** The recipe of a thing: a workshop of the rules, else what is made by hand. */
  const recipeOf = (item: string): Recipe | undefined => {
    for (const b of rules.builds) {
      const out = b.workshop?.out.find((o) => o.id === item);
      if (out && b.workshop!.in.length) return { inputs: b.workshop!.in.map((s) => [s.id, s.n]), out: out.n, seconds: b.workshop!.seconds };
    }
    // deno-lint-ignore no-explicit-any
    const r = (rules.recipes as any[]).find((r) => r.out?.id === item);
    return r && { inputs: r.in.map((s: { id: string; n: number }) => [s.id, s.n]), out: r.out.n, seconds: r.seconds };
  };

  const ages = GOODS.map((line, i) => {
    const age = i + 1, value = valeursDe(rules, age);
    const minutes = (item: string) => {
      if (!names[item]) throw new Error(`âge ${age} : les règles n'ont plus l'objet « ${item} » (linkedTable.ts)`);
      return Math.max(ROUNDING.freeMinutes, value(item));
    };
    const goods = Object.fromEntries(line.split(",").map((g, k) => [KEYS[k], g.split(":").reverse()])) as Record<Key, [string, string]>;
    const facts = Object.fromEntries(KEYS.map((k) => {
      const [good, item] = goods[k], recipe = recipeOf(item);
      return [k, { good, item, name: names[item], minutes: minutes(item), recipe, costs: (recipe?.inputs ?? []).map(([id, n]) => n * minutes(id)),
        said: recipe ? `${recipe.inputs.map(([id, n]) => `${n} ${names[id] ?? id}`).join(" + ")} → ${recipe.out} (${recipe.seconds} s)` : "récolté" }];
    })) as Record<Key, { good: string; item: string; name: string; minutes: number; recipe?: Recipe; costs: number[]; said: string }>;
    // (a card by deck of the age, in the order of the frame: the dungeon, the fire, the parcels, the feast, the missions)
    const decks = Object.values(DECKS).filter((d) => d.age === age), by = (game: string) => decks.filter((d) => d.game === game);
    const missions = by("mission"), lead = by("dungeon")[0] ?? missions.shift();
    const cards = [lead, by("fire")[0], by("haul")[0], by("feast")[0], ...missions].filter(Boolean).map((d) => d!);
    if (cards.length > FRAME.length || cards.length !== decks.length) throw new Error(`âge ${age} : ${decks.length} decks, la charpente en place ${FRAME.length} au plus`);
    const name = (titles[age] ?? `Âge ${age}`).replace(/^Âge \d+\s*:\s*/, "").replace(/^(la |le |l’|l'|les )/i, "");
    return { name: name[0].toUpperCase() + name.slice(1), goods, facts, cards: cards.map((d) => [d.id, SHORT[d.id] ?? d.name] as [string, string]), games: cards.map((d) => d.game) };
  });
  return ages;
}
type Ages = Awaited<ReturnType<typeof read>>;

const hash = async (text: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join("");
/** What the file was made from: the facts of the rules, and this generator with its table and its solver. */
async function inputs(ages: Ages): Promise<string> {
  const code = await Promise.all(["linkedTable.ts", "linkedNumbers.ts", "linkedBalance.ts"].map((f) => Deno.readTextFile(new URL(f, import.meta.url))));
  return hash(JSON.stringify(ages) + code.join(""));
}

/** Writes in core's tables what these settings give for an age. */
function apply(ages: Ages, age: number, s: Settings): void {
  const { facts, cards } = ages[age - 1], byGood = Object.fromEntries(KEYS.map((k) => [facts[k].good, facts[k]]));
  /** Pieces for so many minutes: one at least. */
  const pieces = (minutes: number, key: Key) => Math.max(1, Math.round(minutes / facts[key].minutes));
  cards.forEach(([card], k) => {
    for (const role of ROLES) {
      const parts = Object.entries(FRAME[k][role]) as [Key, number][], flux: Flux = {};
      let used = 0;
      if (role === "rempart") {
        for (const [key, n] of parts) flux[goodOf(age, key)] = n > 0 ? pieces(s.harvest * n / 4, key) : -pieces(s.arms * -n / 2, key);
      } else if (role === "fonderie") {
        const [out, outN] = parts.find(([, n]) => n > 0)!, many = pieces(s.make * outN / 4, out), fact = facts[out];
        const taken = parts.filter(([, n]) => n < 0).sort((a, b) => a[1] - b[1]);
        // (the minutes the recipe puts in those pieces, split as its inputs are, the largest first)
        const costs = fact.costs.toSorted((a, b) => b - a);
        const total = fact.recipe ? costs.reduce((a, b) => a + b, 0) / fact.recipe.out * many : many * fact.minutes;
        const weights = taken.map((_, i) => costs[i] ?? costs.at(-1) ?? 1), sum = weights.reduce((a, b) => a + b, 0);
        taken.forEach(([key], i) => flux[goodOf(age, key)] = -pieces(s.share * total * weights[i] / sum, key));
        flux[goodOf(age, out)] = many;
      } else {
        for (const [key, n] of parts) {
          const many = pieces(s.home * Math.abs(n) / 2, key);
          flux[goodOf(age, key)] = n > 0 ? many : -many;
          if (n < 0) used += many * byGood[goodOf(age, key)].minutes;
        }
      }
      FACES[role][card] = { flux, science: role === "foyers" ? Math.max(1, Math.round(used / ROUNDING.scienceMinutes)) : 0 };
    }
  });
  for (const p of PAIRS) {
    if (AGE_OF[p.cards[0]] !== age) continue;
    const acc = ACCORDS[(p as Pair & { accord: number }).accord], names = p.cards.map((c) => cards.find(([id]) => id === c)![1]);
    const n = acc.spares ? pieces(s.make * ROUNDING.accordMake, acc.spares) : Math.max(1, Math.round(s.home * ROUNDING.accordHome / ROUNDING.scienceMinutes));
    p.gives = acc.spares ? { [goodOf(age, acc.spares)]: n } : {};
    p.science = acc.spares ? 0 : n;
    p.says = `${names.join(" + ")} : ${acc.why}, ${n} ${acc.spares ? goodOf(age, acc.spares) : "science"} ${acc.more}`;
  }
}

/** With these settings, do all the rules of the age hold? Sets its two steps. */
function holds(ages: Ages, age: number, s: Settings): boolean {
  apply(ages, age, s);
  const cards = cardsOf(age), five = best(age, cards, 5).science, six = best(age, cards, 6).science;
  if (!five || six <= five) return false;
  SIXTH_BY_AGE[age - 1] = five, NEXT_BY_AGE[age - 1] = Math.max(five + 1, Math.floor(six * ROUNDING.nextShare));
  return !check(age).fails.length;
}

/** For each age, the settings nearest the first of the grid that hold, the smallest numbers preferred. */
function settle(ages: Ages): Settings[] {
  const keys = Object.keys(GRID) as (keyof Settings)[];
  let every: Settings[] = [{} as Settings];
  for (const k of keys) every = every.flatMap((s) => GRID[k].map((v) => ({ ...s, [k]: v })));
  const far = (s: Settings) => keys.reduce((a, k) => a + GRID[k].indexOf(s[k]), 0);
  every.sort((a, b) => far(a) - far(b));
  const largest = (age: number) => Math.max(...cardsOf(age).flatMap((c: Card) => ROLES.flatMap((r) => Object.values(FACES[r][c].flux).map((n) => Math.abs(n!)))));
  return ages.map((_, i) => {
    let found: Settings | undefined, size = Infinity, seen = 0;
    for (const s of every) {
      if (!holds(ages, i + 1, s)) continue;
      if (largest(i + 1) < size) found = s, size = largest(i + 1);
      if (++seen >= 6) break;
    }
    if (!found) throw new Error(`âge ${i + 1} : aucun réglage ne tient avec ces règles : revoir la charpente (linkedTable.ts)`);
    holds(ages, i + 1, found);
    console.log(`âge ${i + 1} : paliers ${SIXTH_BY_AGE[i]}/${NEXT_BY_AGE[i]}, plus grand nombre ${size}`);
    return found;
  });
}

/** The whole of the generated file, from the rules as they are now. */
export async function generate(): Promise<string> {
  const ages = await read();
  const data: Data = {
    ages: ages.map(({ name, goods, cards }) => ({ name, goods, cards, sixth: 0, next: 0 })),
    faces: { rempart: {}, fonderie: {}, foyers: {} },
    pairs: ages.flatMap((a) => ACCORDS.flatMap((acc, accord) => {
      const [first, second] = acc.families.map((f) => a.cards.filter((_, i) => a.games[i] === f).map(([id]) => id));
      return first.flatMap((x) => second.map((y) => ({ role: acc.role, cards: [x, y] as [string, string], gives: {}, science: 0, says: "", accord })));
    })),
    heart: ROUNDING.heartPieces,
  };
  useData(data);
  const settings = settle(ages);
  const made: Data = {
    ...DATA,
    ages: DATA.ages.map((a, i) => ({ ...a, sixth: SIXTH_BY_AGE[i], next: NEXT_BY_AGE[i] })),
    faces: FACES,
    // deno-lint-ignore no-unused-vars
    pairs: PAIRS.map((p) => (({ accord, ...pair }) => pair)(p as Pair & { accord: number })),
  };
  const sources: Sources = {
    settings,
    goods: ages.map((a) => Object.fromEntries(KEYS.map((k) => [a.facts[k].good, { seconds: Math.round(a.facts[k].minutes * 600) / 10, recipe: a.facts[k].said }]))),
  };
  const line = (v: unknown) => JSON.stringify(v);
  const body = `export const GENERATED: Data = {
  ages: [
${made.ages.map((a) => `    ${line(a)},`).join("\n")}
  ],
  faces: {
${ROLES.map((r) => `    ${r}: {\n${Object.entries(made.faces[r]).map(([c, f]) => `      ${c}: ${line(f)},`).join("\n")}\n    },`).join("\n")}
  },
  pairs: [
${made.pairs.map((p) => `    ${line(p)},`).join("\n")}
  ],
  heart: ${made.heart},
};
/** Where the numbers come from: read by the concept page. */
export const SOURCES = {
  settings: ${line(sources.settings)},
  goods: [
${sources.goods.map((g) => `    ${line(g)},`).join("\n")}
  ],
};
`;
  return `// GÉNÉRÉ, NE PAS MODIFIER. Écrit par agent-tools/dungeon/linkedNumbers.ts depuis les règles du jeu ISO.
// Pour le refaire : deno task linked:rules
import type { Data } from "./core.ts";

// inputs ${await inputs(ages)}
// body ${await hash(body)}
${body}`;
}

/** Why the written file is not up to date; "" if it is. */
export async function stale(): Promise<string> {
  const text = await Deno.readTextFile(OUT), said = (key: string) => text.match(new RegExp(`^// ${key} ([0-9a-f]+)$`, "m"))?.[1];
  if (said("inputs") !== await inputs(await read())) return "les règles ISO, les decks ou le générateur ont changé depuis generated.ts : deno task linked:rules";
  if (said("body") !== await hash(text.slice(text.indexOf("export const GENERATED")))) return "generated.ts a été modifié à la main : deno task linked:rules";
  return "";
}

if (import.meta.main) {
  if (Deno.args.includes("--check")) {
    const why = await stale();
    console.log(why || "generated.ts est à jour");
    if (why) Deno.exit(1);
  } else {
    await Deno.writeTextFile(OUT, await generate());
    console.log("écrit", OUT.pathname);
  }
}
