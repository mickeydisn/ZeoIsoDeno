// The balance of the linked games, age by age: all the maps of six sectors, with the numbers of linked/core.ts.
// Command: deno run -A --no-lock --no-check --config deno.json agent-tools/dungeon/linkedBalance.ts
// Output: for each age the best science with 5 and 6 sectors, without each card, with one card alone; exit 1 if a rule fails.
import {
  AGES, balance, type Card, complete, cardsOf, FACES, fluxOf, heartOf, NEXT_BY_AGE, ROLES, type Role, type Sector, SIXTH_BY_AGE,
} from "../../apps/demo-dungeon/web/js/linked/core.ts";

interface Kind { role: Role; cards: Card[]; flux: number[]; science: number }
export interface Found { role: Role; cards: Card[] }

/** Every sector of one or two of these cards that has the deck its role needs, as vectors over the goods of the age. */
function kinds(age: number, cards: readonly Card[]): { list: Kind[]; heart: number[] } {
  const goods = [...new Set([...Object.keys(heartOf(age)), ...cards.flatMap((c) => ROLES.flatMap((r) => Object.keys(FACES[r][c].flux)))])];
  const vec = (flux: Partial<Record<string, number>>) => goods.map((g) => flux[g] ?? 0);
  const list = ROLES.flatMap((role) => cards.flatMap((a, i) => cards.slice(i).map((b) => a === b ? [a] : [a, b])).filter((both) => complete(role, both)).map((both): Kind => {
    const one: Sector = { id: "x", at: [1, 0], role, cards: both, seed: 1, stars: 0 };
    const f = fluxOf(one);
    return { role, cards: both, flux: vec(f.flux), science: f.science };
  }));
  return { list, heart: vec(heartOf(age)) };
}

/**
 * The best science of a map of `sectors` sectors at most where nothing is missing, and one such map with as few sectors as
 * can be. Two sectors may be the same: a face is used as often as one wants.
 */
export function best(age: number, cards: readonly Card[], sectors: number, want = Infinity, first?: Found): { science: number; map: Found[] } {
  const { list, heart } = kinds(age, cards), n = heart.length;
  list.sort((a, b) => b.science - a.science);
  // (the most of each good, and of science, that one sector from `i` on can still give)
  const give = Array.from({ length: list.length + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = list.length - 1; i >= 0; i--) {
    for (let g = 0; g < n; g++) give[i][g] = Math.max(give[i + 1][g], list[i].flux[g]);
    give[i][n] = Math.max(give[i + 1][n], list[i].science);
  }
  let science = 0, map: Kind[] = [];
  const held: Kind[] = [], sum = [...heart];
  const walk = (from: number, left: number, points: number) => {
    let short = false;
    for (let g = 0; g < n; g++) if (sum[g] < 0) short = true;
    if (!short && (points > science || points === science && held.length < map.length)) science = points, map = [...held];
    if (!left || science >= want) return;
    for (let i = from; i < list.length; i++) {
      // (nothing after can do better, or pay what is owed)
      if (points + left * give[i][n] <= science) return;
      let owed = false;
      for (let g = 0; g < n; g++) if (sum[g] + left * give[i][g] < 0) owed = true;
      if (owed) return;
      const k = list[i];
      for (let g = 0; g < n; g++) sum[g] += k.flux[g];
      held.push(k);
      walk(i, left - 1, points + k.science);
      held.pop();
      for (let g = 0; g < n; g++) sum[g] -= k.flux[g];
    }
  };
  const start = first && list.find((k) => k.role === first.role && k.cards.join() === first.cards.join());
  if (start) {
    for (let g = 0; g < n; g++) sum[g] += start.flux[g];
    held.push(start);
  }
  walk(0, sectors - held.length, start?.science ?? 0);
  return { science, map: map.map(({ role, cards }) => ({ role, cards })) };
}

/** Does this map, as the game sums it, miss nothing and reach the next step? */
export function reaches(age: number, map: readonly Found[]): boolean {
  const sectors = map.map((s, i): Sector => ({ ...s, id: `${i}`, at: [1, 0], seed: 1, stars: 1 }));
  const before = Array.from({ length: AGES - 1 }, (_, i) => i < age - 2 ? 99 : 0);
  const b = balance({ v: 1, science: age > 1 ? 99 : 0, later: before, sectors });
  return !b.half.size && b.byAge[age - 1] >= NEXT_BY_AGE[age - 1];
}

/** The checks of an age. */
export function check(age: number) {
  const cards = cardsOf(age), five = best(age, cards, 5), six = best(age, cards, 6);
  const alone = Math.max(...cards.map((c) => best(age, [c], 6).science));
  const without = cards.map((c) => ({ card: c, science: best(age, cards.filter((x) => x !== c), 6, NEXT_BY_AGE[age - 1]).science }));
  // (a card is of use if a map of six sectors that holds it reaches the next step, and would not without it there)
  const used = cards.map((c) => {
    const holding = kinds(age, cards).list.filter((k) => k.cards.includes(c));
    for (const k of holding) {
      const r = best(age, cards, 6, NEXT_BY_AGE[age - 1], k), at = r.map.findIndex((m) => m.role === k.role && m.cards.join() === k.cards.join());
      const rest = r.map.filter((_, i) => i !== at);
      if (at >= 0 && r.science >= NEXT_BY_AGE[age - 1] && !reaches(age, rest)) return { card: c, map: r.map };
    }
    return { card: c, map: undefined };
  });
  const fails = [
    five.science < SIXTH_BY_AGE[age - 1] && "5 secteurs n'ouvrent pas le 6e",
    six.science < NEXT_BY_AGE[age - 1] && "6 secteurs n'atteignent pas le palier",
    five.science >= NEXT_BY_AGE[age - 1] && "le palier passe sans le 6e secteur",
    alone >= SIXTH_BY_AGE[age - 1] && "une carte seule suffit",
    ...used.filter((u) => !u.map).map((u) => `${u.card} inutile`),
  ].filter(Boolean) as string[];
  return { age, five, six, alone, without, used, fails };
}

if (import.meta.main) {
  let bad = 0;
  for (let age = 1; age <= AGES; age++) {
    const c = check(age);
    const said = (m: Found[]) => m.map((s) => `${({ rempart: "R", fonderie: "F", foyers: "Y" })[s.role]}:${s.cards.join("+")}`).join(" ");
    console.log(`âge ${age}  5 secteurs ${c.five.science}  6 secteurs ${c.six.science} (paliers ${SIXTH_BY_AGE[age - 1]}/${NEXT_BY_AGE[age - 1]})  carte seule ${c.alone}`);
    console.log(`  sans : ${c.without.map((w) => `${w.card} ${w.science}`).join(", ")}`);
    console.log(`  solution : ${said(c.six.map)}`);
    if (c.fails.length) bad++, console.log(`  ÉCHEC : ${c.fails.join(" ; ")}`);
  }
  console.log(bad ? `${bad} âge(s) à revoir` : "les sept âges tiennent");
  if (bad) Deno.exit(1);
}
