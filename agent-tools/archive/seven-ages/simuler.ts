/**
 * Joue une partie entière, par pas de 10 secondes : habitants qui arrivent, métiers qui produisent, joueur qui ne fait
 * qu'un geste à la fois. Sert à juger la boucle : attentes, répétition, nouveautés. generer.ts lui donne les règles.
 *
 * Simplifié : toutes les villes n'en font qu'une, le transport et les places de stock ne bloquent pas, le terrain suffit.
 * Les vitesses de production sont celles de modele.js.
 */
/** `around` : cour, décor ou repos. `stages` : les étapes d'un monument. */
export interface Task { around?: boolean; stages?: { name: string; cost: { id: string; n: number }[] }[]; id: string; name: string; group: string; type: string; cost: { id: string; n: number }[]; seconds: number; after: string[]; build?: string; beds?: number; slots?: number; opens?: string }
export interface AgeInput { age: number; V: any; researches: { id: string; name: string; needs: string[]; cost: { id: string; n: number }[]; last: boolean; free?: boolean }[]; tasks: Task[]; monuments: Task[]; pop: number }
export interface Options {
  /** Secondes d'un geste du joueur, et part du temps où il joue vraiment. */
  gesture: Record<string, number>; attention: number;
  /** 0 : suit l'ordre ; 1 : choisit au hasard parmi ce qui est ouvert. */
  random: number; seed: number;
  arrival: number[]; share: number[];
  /** Blocs d'une même sorte posés en un geste, par âge. */
  batch: number[];
  /** À partir de cet âge, un quartier dont le plan est connu se remplit seul : cours, décor, repos, puis tout bloc déjà posé 4 fois. */
  auto: number;
  /** Part des recherches de l'âge faites avant que le monument s'ouvre (1 : à la fin). */
  monument: number;
  /** Vrai : un tiers des recherches libres attend la 1re étape du monument, un tiers la 2e. */
  ration: boolean;
  /** Part des habitants visés que demande la première étape du monument, puis la dernière (0 : aucune demande). */
  crowd: [number, number];
  /** Habitants qui arrivent d'un coup à chaque étape du monument, par âge. */
  wave: number[];
  /** Bras du joueur à l'âge 1, puis après ; part utile du temps d'un habitant, à la place de celle de modele.js. */
  hands: [number, number]; eff: number;
}
export interface AgeReport {
  age: number; minutes: number; pop: number; gestures: number; fresh: number; same: number; topGesture: [string, number]; news: number; gap: number; wait: number; waitMax: number; idleWorkers: number;
  blocked: [string, number][]; stuck?: string[]; timeline: { t: number; name: string; kind: string }[]; open: number; researchEvery: number; helped: number; tail: number; flat: number; left: number;
}
const DT = 10;
/** Part de l'âge passée à plus de 5 minutes de la dernière nouveauté. */
const flatOf = (l: number[], end: number) => [...l, end].reduce((a, t, i, m) => a + (i ? Math.max(0, t - m[i - 1] - 5) : 0), 0) / Math.max(1, end);

export function simulate(input: AgeInput[], Q: any, workRate: (V: any, i: string, age: number, P: any) => number, needsOf: (age: number) => Record<string, number>, vialAge: Record<string, number>, o: Options): AgeReport[] {
  const P = { ...Q, eff: o.eff };
  let seed = o.seed;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const inv: Record<string, number> = {}, slots: Record<string, number> = {}, K = new Set<string>(), built = new Set<string>(), seen = new Map<string, number>(), out: AgeReport[] = [], met = new Set<string>();
  let t = 0, pop = 0, beds = 0, nextArrival = 15, busy = 0, waiting = 0;
  const model = new Map<string, Task>(), full: Record<string, number> = {};
  let extra = 0, over: Record<string, number> = {};
  let late: Task[] = [], owed: AgeInput["researches"] = [], before = 0;
  for (const A of input) {
    const { age, V } = A, start = t, k = age - 1, todo = [...A.researches, ...owed], tasks = [...late, ...A.tasks], ends = [...A.monuments], half = Math.ceil(A.researches.filter((r) => !r.free || !o.ration).length * o.monument), libre = A.researches.filter((r) => r.free).map((r) => r.id), stages = ends.reduce((a, e) => a + (e.stages?.length ?? 1), 0), steps = new Map(ends.map((e) => [e.id, 0])), timeline: AgeReport["timeline"] = [], blocked: Record<string, number> = {}, count: Record<string, number> = {};
    const costOf = (c: { id: string; n: number }[], vial: boolean) => c.map((s) => ({ id: s.id, n: Math.max(1, Math.ceil(s.n * (vialAge[s.id] ? vial ? o.share[k] : 1 : (s.n < 4 ? 1 : o.share[k])))) }));
    let gestures = 0, fresh = 0, same = 0, wait = 0, waitNow = 0, waitMax = 0, lastNews = t, gap = 0, idle = 0, ticks = 0, openSum = 0, news = 0, doneSearch = 0, helped = 0;
    const say = (name: string, kind: string) => { gap = Math.max(gap, t - lastNews), lastNews = t, news++, timeline.push({ t: (t - start) / 60, name, kind }); };
    // without its workshop, a thing is made at the flat stone when a recipe allows it
    const it = (i: string) => { const x = V.items[i]; return x?.alt && !(slots[x.b] > 0) ? { ...x, ...x.alt } : x; };
    const rate = (i: string) => { const x = it(i); return x.k === "table" ? x.out * 60 / x.s * P.eff * P.work[k] : workRate(V, i, age, P); };
    const picked = new Set(Object.values(V.items as Record<string, any>).filter((x) => x.k === "post" && x.a <= 2).map((x) => x.b));
    // plants and loose stones can always be picked by the player
    const slotsOf = (b: string) => picked.has(b) ? (slots[b] ?? 0) + 2 : b === "hand" || b === "slab" || b === "hearth" ? 3 + (age > 1 ? 2 : 0) : slots[b] ?? 0;
    const pays = (c: { id: string; n: number }[]) => c.every((s) => (inv[s.id] ?? 0) >= s.n - 1e-3);
    // what the open stage of the monument waits for: only a workshop may take some of it
    let saved: Record<string, number> = {}, asked: Record<string, number> = {};
    const spares = (x: Task | undefined, c: { id: string; n: number }[]) => pays(c) && (o.monument === 1 || !x || !!x.build || !!x.stages || c.every((s) => !saved[s.id] || (inv[s.id] ?? 0) - s.n >= saved[s.id]));
    say(`Âge ${age}`, "age");
    for (; t - start < 60 * 60 * 9; t += DT) {
      ticks++;
      if (pop < beds && pop < A.pop && t >= nextArrival) pop += 1, nextArrival = t + o.arrival[k];
      // a family of the last wave takes each bed that opens
      if (waiting && pop < beds) { const n = Math.min(waiting, beds - pop); pop += n, waiting -= n; }
      if (pop >= beds) nextArrival = Math.max(nextArrival, t + DT);
      // what the player may do now
      const ready = (x: { after?: string[]; needs?: string[] }) => (x.after ?? x.needs ?? []).every((u) => K.has(u) || built.has(u));
      const can = (c: { id: string; n: number }[]) => c.every((s) => (inv[s.id] ?? 0) >= s.n || it(s.id) && slotsOf(it(s.id).b) > 0);
      const built3 = [...steps.values()].reduce((a, b) => a + b, 0) / stages, held = (id: string) => { const i = libre.indexOf(id); return o.ration && i >= 0 && Math.floor(3 * i / libre.length) / 3 > built3 + 0.01; };
      const open = todo.filter((r) => !r.last && !held(r.id) && ready(r)), bedsShort = pop >= beds - 1;
      // the plan of a known quarter fills itself, a block every ten seconds
      if (age >= o.auto) {
        const x = tasks.find((x) => ready(x) && x.type !== "found" && (seen.get(x.group) ?? 0) >= (x.around ? 1 : 4) && spares(x, costOf(x.cost, false)) && costOf(x.cost, false).every((s) => (inv[s.id] ?? 0) - s.n >= (asked[s.id] ?? 0)));
        if (x) {
          for (const c of costOf(x.cost, false)) inv[c.id] -= c.n;
          built.add(x.id), beds += x.beds ?? 0, seen.set(x.group, seen.get(x.group)! + 1), helped++;
          if (x.build) slots[x.build] = (slots[x.build] ?? 0) + (x.slots ?? 2);
          tasks.splice(tasks.indexOf(x), 1);
        }
      }
      const doable = tasks.filter(ready), kinds = new Map<string, Task>();
      for (const x of doable) if (!kinds.has(x.group)) kinds.set(x.group, x);
      const weigh = (x: Task) => (x.type === "home" ? (bedsShort ? 9 : -1) : 0) + (seen.has(x.group) ? 0 : 6) + (x.build ? (!slots[x.build] ? blocked[x.build] ? 12 : 8 : 3) + Math.min(4, (blocked[x.build] ?? 0) / 30) + (over[x.build] > 3 ? 7 : 0) : 0) + (x.type === "found" ? 4 : 0) + (o.random ? rnd() * 12 * o.random : 0);
      const wish = [...kinds.values()].sort((a, b) => weigh(b) - weigh(a)).slice(0, 5);
      const search = (o.random ? [...open].sort(() => rnd() - 0.5) : [...open].sort((a, b) => Number(can(b.cost)) - Number(can(a.cost)))).slice(0, 3);
      const final = !open.length || A.researches.length - todo.length >= half ? todo.filter(ready).slice(0, 1) : [];
      const people = (x: Task) => { const i = [...steps.values()].reduce((a, b) => a + b, 0) / Math.max(1, stages - 1); return !x.stages || o.crowd[1] === 0 || pop >= before + (A.pop - before) * (o.crowd[0] + (o.crowd[1] - o.crowd[0]) * Math.min(1, i)); };
      const monu = ends.filter((x) => ready(x) && people(x) && (steps.get(x.id)! < (x.stages?.length ?? 1) - 1 || !todo.some((r) => !r.free && A.researches.includes(r)))).map((x) => ({ ...x, cost: x.stages?.[steps.get(x.id)!]?.cost ?? x.cost }));
      openSum += open.length + kinds.size;
      const mine = [...monu.map((x) => ({ r: undefined, x: x as Task, c: x.cost.map((s) => ({ id: s.id, n: s.n < 4 ? s.n : Math.ceil(s.n * (age > 1 ? 0.4 : 1)) })) }))], other = [...search.map((r) => ({ r, x: undefined as Task | undefined, c: costOf(r.cost, true) })), ...final.map((r) => ({ r, x: undefined, c: costOf(r.cost, true) })), ...wish.map((x) => ({ r: undefined, x, c: costOf(x.cost, false) }))];
      const goals = o.monument < 1 ? [...mine, ...other] : [...other, ...mine];
      saved = Object.fromEntries(mine.flatMap((g) => g.c.map((s) => [s.id, s.n])));
      asked = {};
      for (const g of goals) for (const s of g.c) asked[s.id] = Math.max(asked[s.id] ?? 0, s.n);
      busy = Math.max(0, busy - DT * o.attention);
      while (busy <= 0) {
        const g = goals.find((g) => spares(g.x, g.c));
        if (!g) break;
        goals.splice(goals.indexOf(g), 1);
        // from some age on, one gesture lays several blocks of a sort (a copied plan)
        const lot = [g.x].filter(Boolean) as Task[];
        if (g.x && g.x.type !== "found" && seen.has(g.x.group)) for (const y of tasks) if (lot.length < o.batch[k] && y !== g.x && y.group === g.x.group && ready(y)) {
          const c = costOf(y.cost, false);
          if (c.every((s) => (inv[s.id] ?? 0) >= s.n * (lot.length + 1))) lot.push(y);
        }
        for (const s of g.c) inv[s.id] -= s.n * Math.max(1, lot.length);
        gestures++;
        if (g.r) {
          K.add(g.r.id), todo.splice(todo.indexOf(g.r), 1), busy += o.gesture.search, say(g.r.name, "recherche"), fresh++, doneSearch++;
        } else if (g.x!.stages) {
          const n = steps.get(g.x!.id)! + 1;
          steps.set(g.x!.id, n), fresh++, busy += o.gesture.found, say(`${g.x!.name} : ${g.x!.stages[n - 1].name}`, "monument"), waiting += o.wave[k];
          if (n >= g.x!.stages.length) ends.splice(ends.findIndex((e) => e.id === g.x!.id), 1);
        } else {
          const first = !seen.has(g.x!.group), times = (seen.get(g.x!.group) ?? 0) + lot.length;
          seen.set(g.x!.group, times), count[g.x!.name] = (count[g.x!.name] ?? 0) + 1;
          if (first) fresh++, say(g.x!.name, "bloc"); else if (times > 4) same++;
          for (const x of lot) {
            built.add(x.id);
            if (x.opens) built.add(x.opens);
            if (x.build) slots[x.build] = (slots[x.build] ?? 0) + (x.slots ?? 2);
            beds += x.beds ?? 0;
            const l = ends.includes(x) ? ends : tasks;
            l.splice(l.indexOf(x), 1);
          }
          busy += o.gesture[g.x!.type] ?? o.gesture.block;
        }
      }
      if (busy <= 0) wait += DT, waitNow += DT, waitMax = Math.max(waitMax, waitNow); else waitNow = 0;
      // like a player: a workshop that never keeps up gets a second one, a town without a free bed gets a home
      for (const x of tasks) if (x.build || x.type === "home") model.set(x.build ?? "home", x);
      for (const b of ["home", ...Object.keys(full)]) {
        const x = model.get(b), late = b === "home" ? pop >= beds && pop < A.pop ? 1e9 : 0 : full[b];
        if (late > 300 && x && seen.has(x.group) && !tasks.some((y) => b === "home" ? y.type === "home" : y.build === b)) tasks.push({ ...x, id: `plus/${extra++}` });
        if (late > 300) full[b] = 0;
      }
      // the work: what the goals miss first, then what comes next and what is eaten
      const jobs: Record<string, number> = {}, left = { ...inv };
      const ask = (i: string, q: number, d: number): void => {
        const have = Math.min(left[i] ?? 0, q);
        left[i] = (left[i] ?? 0) - have, q -= have;
        const x = it(i);
        if (q <= 1e-6 || !x) return;
        jobs[i] = (jobs[i] ?? 0) + q;
        if (d < 20) for (const [j, n] of Object.entries(x.in) as [string, number][]) ask(j, q * n / x.out, d + 1);
      };
      // what a site waits for is kept for it, as the game does; people eat the rest
      const kept = new Set(goals.flatMap((g) => g.c.map((s) => s.id)));
      for (const g of goals) for (const s of g.c) ask(s.id, s.n * 1.15 + 1, 0);
      for (const [i, q] of Object.entries(needsOf(age))) { ask(i, q * pop * 3, 0), met.add(i); if (!kept.has(i)) inv[i] = Math.max(0, (inv[i] ?? 0) - q * pop * DT / 60); }
      for (const r of todo.filter((r) => !search.includes(r)).slice(0, 5)) for (const s of costOf(r.cost, true)) ask(s.id, s.n, 0);
      for (const x of doable.slice(0, 12)) for (const s of costOf(x.cost, false)) ask(s.id, s.n, 0);
      // workers: the player's two hands, then those who are not builders, porters or scholars
      let hands = pop * P.occ * 0.8 + o.hands[age === 1 ? 0 : 1], used = 0;
      const want = Object.entries(jobs).map(([i, q]) => ({ i, q, w: q / rate(i) })), room: Record<string, number> = {};
      const total = want.reduce((a, x) => a + x.w, 0) || 1;
      // the workshops with more than three minutes of late work: the player adds one before anything new
      over = {};
      for (const x of want) { const b = it(x.i).b; over[b] = (over[b] ?? 0) + x.w / Math.max(1, slotsOf(b)); }
      for (const x of want) {
        const b = it(x.i).b, s = room[b] ??= slotsOf(b), fair = Math.max(1, hands * x.w / total * 1.5), w = Math.min(s, fair, x.w * 60 / DT, hands - used);
        if (s <= 0) { if (slotsOf(b) <= 0 || x.w > 5) blocked[b] = (blocked[b] ?? 0) + DT / 60; continue; }
        if (w >= s - 1e-6 && x.w > s * 3) full[b] = (full[b] ?? 0) + DT;
        if (w <= 0) continue;
        let q = w * rate(x.i) * DT / 60;
        for (const [j, n] of Object.entries(it(x.i).in) as [string, number][]) q = Math.min(q, (inv[j] ?? 0) * it(x.i).out / n);
        if (q <= 0) continue;
        for (const [j, n] of Object.entries(it(x.i).in) as [string, number][]) inv[j] -= q * n / it(x.i).out;
        inv[x.i] = (inv[x.i] ?? 0) + q, room[b] -= w, used += w;
        if (!met.has(x.i)) met.add(x.i), say(it(x.i).n, "objet");
      }
      idle += Math.max(0, 1 - used / Math.max(1, hands));
      if (!ends.length) break;
    }
    late = tasks, owed = todo.filter((r) => !r.last), before = A.pop;
    const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0] ?? ["", 0], stuck = ends.length ? [...todo.slice(0, 4).map((r) => `${r.id} : ${costOf(r.cost, true).filter((s) => (inv[s.id] ?? 0) < s.n).map((s) => `${s.n} ${s.id}`).join(", ")} ${r.needs.filter((n) => !K.has(n) && !built.has(n))}`), ...ends.map((e) => `${e.id} étape ${steps.get(e.id)} pop ${pop}/${beds} à faire ${tasks.map((x) => x.id + '<' + x.after.filter((u) => !K.has(u) && !built.has(u)))} : ${costOf(e.stages?.[steps.get(e.id)!]?.cost ?? e.cost, false).filter((s) => (inv[s.id] ?? 0) < s.n).map((s) => `${s.id} ${(inv[s.id] ?? 0).toFixed(3)}/${s.n} ${it(s.id)?.b}:${slotsOf(it(s.id)?.b)} ${Object.entries(it(s.id)?.in ?? {}).map(([j, n]) => `${n}${j}=${(inv[j] ?? 0).toFixed(2)}`)}`)}`)] : undefined;
    const minutes = (t - start) / 60;
    out.push({ age, minutes, pop: Math.round(pop), gestures, fresh, same, topGesture: top as [string, number], news, gap: gap / 60, wait: wait / Math.max(1, t - start), waitMax: waitMax / 60, idleWorkers: idle / ticks, blocked: Object.entries(blocked).sort((a, b) => b[1] - a[1]).slice(0, 5), stuck, timeline, open: openSum / ticks, researchEvery: minutes / Math.max(1, doneSearch), left: tasks.length, helped, tail: minutes - (timeline.filter((x) => x.kind !== "monument").at(-1)?.t ?? 0), flat: flatOf(timeline.map((x) => x.t), minutes) });
    if (stuck) break;
  }
  return out;
}
