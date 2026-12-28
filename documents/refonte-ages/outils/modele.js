// ---- pure model: same code in the page and in the checks ----
const VIAL_AT = {}; // since the rework, the rules themselves say where the vials are made
// the table recipes of age 2 and more leave the small workshop for the workshop of their trade
const REMAP = { lamp: "engraver", ash: "grinder", gravel: "grinder", concrete: "grinder", pot: "kiln", charcoal: "kiln", hinge: "smelter_iron", iron_axe: "smelter_iron", iron_pickaxe: "smelter_iron", iron_sickle: "smelter_iron", iron_shovel: "smelter_iron", leather: "loom", wheel: "carpenter", bronze_ingot: "smelter_copper", bronze_axe: "forge", bronze_pickaxe: "forge", bronze_sickle: "forge", bronze_hammer: "forge", steel_axe: "steelworks", steel_pickaxe: "steelworks", steel_sickle: "steelworks", steel_hammer: "steelworks", steel_shovel: "steelworks", piston: "toolroom", drill: "toolroom", chainsaw: "toolroom", jackhammer: "toolroom", brushcutter: "toolroom", cooked_meat: "kitchen", cooked_fish: "kitchen" };
const MINERAL = new Set(["stonepicker", "quarry", "ironmine", "coalmine", "claypit", "coppermine", "oilwell"]);
const SORTS = { 1: ["tablet"], 2: ["bark", "soot"], 3: ["scroll"], 4: ["book"], 5: ["chart", "blueprint"], 6: ["dispatch", "tape"], 7: ["chip"] };
const VIALS = new Set(Object.values(SORTS).flat());
// what one resident of each class uses in a minute (class = age of their home)
const NEEDS = {
  1: { meat: 0.17, root: 0.17 },
  2: { cooked_meat: 0.17, root: 0.17, cloth: 0.01 },
  3: { bread: 0.25, cooked_fish: 0.08, cloth: 0.01 },
  4: { bread: 0.2, smoked_meat: 0.12, leather: 0.01, book: 0.004 },
  5: { bread: 0.12, preserves: 0.1, cheese: 0.08, cloth: 0.02 },
  6: { canned_food: 0.14, bread: 0.08, bulb: 0.008, cloth: 0.02 },
  7: { ration: 0.12, bread: 0.08, bulb: 0.008, cloth: 0.02 },
};
const TOWNS = [
  { id: "M", n: "Ville mère", max: 3, from: 1, role: "Récoltes et transformations des âges 1 à 3. Elle se suffit à elle-même." },
  { id: "C", n: "Capitale", max: 7, from: 4, role: "Ateliers des âges 4 à 7 et centre du savoir." },
  { id: "S1", n: "Sous-ville 1", max: 2, from: 4, role: "Récolte et production de base (âges 1 et 2)." },
  { id: "S2", n: "Sous-ville 2", max: 3, from: 5, role: "Âges 1 à 3 : métaux et outils." },
  { id: "S3", n: "Sous-ville 3", max: 2, from: 6, role: "Récolte et production de base (âges 1 et 2)." },
  { id: "S4", n: "Sous-ville 4", max: 3, from: 6, role: "Âges 1 à 3 : métaux et outils." },
];
const DEFAULTS = {
  eff: 0.6, occ: 0.8, places: 2, trip: 2, upkeep: 0.5, wear: 15, builders: 0.08, scholar: 6, need: 1,
  pop: { M: [30, 60, 100, 100, 110, 110, 120], C: [0, 0, 0, 60, 120, 190, 220], S1: [0, 0, 0, 40, 50, 50, 60], S2: [0, 0, 0, 0, 50, 50, 60], S3: [0, 0, 0, 0, 0, 50, 60], S4: [0, 0, 0, 0, 0, 50, 60] },
  minutes: [30, 60, 90, 120, 150, 210, 180],
  harvest: [1, 1.5, 1.75, 3, 3, 3, 4.5], // tools and harvest bonuses
  shop: [1, 1.1, 1.2, 1.3, 1.6, 2, 2.4], // workshop bonuses and power
  move: [1, 1.1, 1.2, 1.3, 1.5, 1.8, 2], // home bonuses: walking
  work: [1, 1.05, 1.1, 1.15, 1.2, 1.25, 1.3], // home bonuses: work speed, when needs are met
  load: [4, 4, 12, 12, 30, 60, 90],
};
const TOOL = ["axe", "iron_axe", "bronze_axe", "steel_axe", "steel_axe", "steel_axe", "chainsaw"];
const FUEL = [null, null, null, null, "coal", "coal", "fuel"];

function classMix(age) {
  // newest homes 40 %, the one before 35 %, the older ones 25 %
  const m = {};
  const add = (c, v) => m[c] = (m[c] || 0) + v;
  age = Math.min(age, 6); // age 7 has no homes of its own: the rations are for the rocket
  add(age, 0.4), add(Math.max(1, age - 1), 0.35), add(Math.max(1, age - 2), 0.25);
  return m;
}

function workRate(G, i, age, P) {
  const it = G.items[i], k = age - 1;
  const bonus = it.k === "post" ? P.harvest[k] : it.k === "workshop" ? 1.25 * P.shop[k] : 1;
  return it.out * 60 / it.s * P.eff * bonus * P.work[k];
}

/** The recipes of one age, each made where the proposal puts it. */
function view(G, age) {
  const builds = { ...G.builds, kitchen: { name: "Cuisine", age: 2, cost: [] }, hand: { name: "À la main", age: 1, cost: [] } };
  for (const t of new Set(Object.values(VIAL_AT))) {
    const e = Object.values(G.quarters).flatMap((q) => q.blocks.map((b) => [b, q.age])).filter(([b]) => b.t === t).sort((a, b) => a[1] - b[1])[0];
    if (e) builds["r:" + t] = { name: e[0].n, age: e[1], cost: [] };
  }
  const items = Object.fromEntries(Object.entries(G.items).map(([i, it]) => {
    let o = it.alt && G.builds[it.b]?.age > age ? { ...it, ...it.alt } : it;
    if (VIAL_AT[i]) o = { ...o, k: "workshop", b: "r:" + VIAL_AT[i] };
    else if (REMAP[i] && o.a >= 2) o = { ...o, k: "workshop", b: REMAP[i] };
    // stone is picked by hand until the mineral quarter opens at age 2
    if (age < 2 && MINERAL.has(o.b)) o = { ...o, b: "hand", s: o.s * 1.5 };
    return [i, o];
  }));
  return { ...G, items, builds };
}

/** Flows of one age for a science flux: demand of everything per minute, then the jobs it takes. */
function flows(G, P, age, flux) {
  const k = age - 1, demand = {}, made = {}, missing = new Set();
  const add = (o, i, q) => o[i] = (o[i] || 0) + q;
  const pop = TOWNS.reduce((t, w) => t + P.pop[w.id][k], 0);
  for (const s of SORTS[age]) add(demand, s, flux);
  for (let a = 1; a < age; a++) for (const s of SORTS[a]) add(demand, s, flux * P.upkeep);
  const needs = {};
  for (const [c, share] of Object.entries(classMix(age))) for (const [i, q] of Object.entries(NEEDS[c])) add(needs, i, pop * share * q * P.need);
  for (const [i, q] of Object.entries(needs)) add(demand, i, q);
  // building: the buildings of the age, its quarters, two of each new block
  const costs = [];
  for (const b of Object.values(G.builds)) if (b.age === age) costs.push([b.cost, 1]);
  for (const q of Object.values(G.quarters)) if (q.age === age) costs.push([q.cost, 1], ...q.blocks.map((b) => [b.cost, 2]));
  for (const [cost, n] of costs) for (const s of cost) if (!VIALS.has(s.id)) add(demand, s.id, s.n * n / P.minutes[k]);
  const expand = (i, q, depth) => {
    const it = G.items[i];
    if (!it) return void missing.add(i);
    add(made, i, q);
    if (depth < 24) for (const [j, n] of Object.entries(it.in)) expand(j, q * n / it.out, depth + 1);
  };
  let extra = {};
  for (let pass = 0; pass < 4; pass++) {
    for (const i in made) delete made[i];
    for (const [i, q] of Object.entries(demand)) expand(i, q, 0);
    for (const [i, q] of Object.entries(extra)) expand(i, q, 0);
    let hands = 0, shops = 0;
    for (const [i, q] of Object.entries(made)) {
      const it = G.items[i], w = q / workRate(G, i, age, P);
      if (it.k === "post") hands += w;
      if (it.k === "workshop") shops += w;
    }
    extra = { [TOOL[k]]: hands / P.wear };
    if (FUEL[k]) add(extra, FUEL[k], shops * (age === 7 ? 0.3 : 0.5));
  }
  return { demand, made, needs, pop, missing: [...missing] };
}

/** Places the jobs in the towns and counts porters, builders and scholars. */
function place(base, P, age, flux) {
  const G = view(base, age);
  const k = age - 1, F = flows(G, P, age, flux);
  const towns = TOWNS.filter((t) => P.pop[t.id][k] > 0).map((t) => ({ ...t, pop: P.pop[t.id][k], jobs: {}, total: 0, service: {} }));
  const by = Object.fromEntries(towns.map((t) => [t.id, t]));
  const put = (t, i, w) => (t.jobs[i] = (t.jobs[i] || 0) + w, t.total += w);
  for (const t of towns) t.service.builders = t.pop * P.builders, t.total += t.service.builders;
  const capital = by.C || by.M;
  const scholars = (SORTS[age].length * flux + flux * P.upkeep * Object.keys(SORTS).filter((a) => a < age).flatMap((a) => SORTS[a]).length) / (P.scholar * P.shop[k]);
  capital.service.scholars = scholars, capital.total += scholars;
  const jobs = Object.entries(F.made).map(([i, q]) => ({ i, q, w: q / workRate(G, i, age, P), it: G.items[i] }));
  // the capital takes science and the workshops of age 4 and more
  const rest = [];
  for (const j of jobs) {
    const advanced = VIALS.has(j.i) || (j.it.k !== "post" && j.it.a >= 4) || (j.it.k === "post" && j.it.a >= 7);
    if (by.C && advanced) put(by.C, j.i, j.w);
    else rest.push(j);
  }
  // the others go to the towns able to make them, where the most room is left; the oldest goods last
  rest.sort((a, b) => b.it.a - a.it.a || b.w - a.w);
  for (const j of rest) {
    let able = towns.filter((t) => t.id !== "C" && t.max >= Math.min(j.it.a, 3));
    if (!able.length) able = [capital];
    const room = able.map((t) => Math.max(0, t.pop * P.occ - t.total)), sum = room.reduce((a, b) => a + b, 0);
    if (sum <= 0.01) {
      if (by.C && by.C.pop * P.occ - by.C.total > 0) put(by.C, j.i, j.w);
      else able.forEach((t) => put(t, j.i, j.w * t.pop / able.reduce((a, b) => a + b.pop, 0)));
    } else able.forEach((t, n) => room[n] && put(t, j.i, j.w * room[n] / sum));
  }
  // what crosses towns: the inputs of the capital and the share of the needs of towns that make nothing of it
  let ship = 0;
  if (towns.length > 1) {
    const share = (t, i) => F.made[i] ? (t.jobs[i] || 0) * workRate(G, i, age, P) / F.made[i] : 0;
    for (const i in F.made) {
      for (const t of towns) {
        let used = 0;
        for (const [o, w] of Object.entries(t.jobs)) { const it = G.items[o]; if (it.in[i]) used += w * workRate(G, o, age, P) * it.in[i] / it.out; }
        used += (F.needs[i] || 0) * t.pop / F.pop;
        ship += Math.max(0, used - F.made[i] * share(t, i));
      }
    }
  }
  const porters = ship * P.trip / (P.load[k] * P.move[k]);
  for (const t of towns) t.service.porters = porters * t.pop / F.pop, t.total += t.service.porters;
  const total = towns.reduce((a, t) => a + t.total, 0);
  return { ...F, towns, ship, total, scholars, porters };
}

/** The largest science flux that keeps the jobs within `occ` of the population. */
function solve(G, P, age) {
  const fits = (f) => { const r = place(G, P, age, f); return r.total <= r.pop * P.occ && r.towns.every((t) => t.total <= t.pop * 0.98); };
  let lo = 0, hi = 2000;
  for (let n = 0; n < 32; n++) { const m = (lo + hi) / 2; fits(m) ? lo = m : hi = m; }
  const r = place(G, P, age, lo);
  r.flux = lo, r.ok = fits(lo);
  return r;
}
