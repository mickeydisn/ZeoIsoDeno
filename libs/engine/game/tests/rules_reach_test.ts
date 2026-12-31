/**
 * The whole graph of the rules, from the first day to the rocket: age after age, all that the age holds can be had
 * with what this age and those before it make. A price that asks for a later thing, a circle, a closed block: said here.
 */
import { assertEquals } from "@std/assert";
import { readGameText } from "../../../server/rules/gameRules.ts";
import { ageOf } from "../research/research.ts";
import { checkRules } from "../rules.ts";
import type { Rules, Stack } from "../types.ts";

const { rules } = checkRules(JSON.parse(await readGameText())) as { rules: Rules };

/** Plays the ages one by one; what stays out of reach at the end of its age. */
function lost(r: Rules): string[] {
  const out: string[] = [], known = new Set<string>(), got = new Set<string>(), stands = new Set<string>(), grown = new Set<string>();
  const gates = new Map<string, string[]>();
  for (const u of r.unlocks) for (const b of u.effects.builds ?? []) gates.set(b, [...gates.get(b) ?? [], u.id]);
  const builds = r.builds.filter((b) => !b.hidden), last = Math.max(...builds.map((b) => b.age));
  const lack = (cost: Stack[] = []) => cost.filter((c) => !got.has(c.id)).map((c) => c.id);
  const shut = (id: string) => gates.has(id) && !gates.get(id)!.some((u) => known.has(u));
  /** How many stages of a monument can be paid, one after the other. */
  const raised = (id: string) => {
    const stages = r.builds.find((b) => b.id === id)?.stages ?? [], stop = stages.findIndex((s) => lack(s.cost).length);
    return stands.has(id) ? stop < 0 ? stages.length : stop : 0;
  };
  for (const b of r.builds) b.salvage?.forEach((x) => got.add(x.id));
  for (let age = 1; age <= last; age++) {
    const studies = r.unlocks.filter((u) => ageOf(r, u) <= age), blocks = builds.filter((b) => b.age <= age).flatMap((b) =>
      // a block of a later age, or whose work is of a later one, waits for it
      (b.grows?.kinds ?? []).filter((k) => (r.unlocks.find((u) => u.id === k.unlock) ? ageOf(r, r.unlocks.find((u) => u.id === k.unlock)!) : 1) <= age &&
        (r.builds.find((x) => x.id === k.gives?.work?.build)?.age ?? 1) <= age).map((k) => ({ b, k, key: `${b.id}/${k.id}` })));
    const work = (id?: string) => {
      const b = id && r.builds.find((x) => x.id === id);
      if (!b) return;
      stands.add(b.id);
      if (b.extractor) got.add(b.extractor.item);
      if (b.workshop && !lack(b.workshop.in).length) b.workshop.out.forEach((x) => got.add(x.id));
    };
    for (let size = -1; size !== known.size + got.size + stands.size + grown.size;) {
      size = known.size + got.size + stands.size + grown.size;
      const closed = (id: string) => r.unlocks.some((u) => u.effects.ores?.includes(id) && !known.has(u.id));
      for (const h of r.harvest) if (h.gives && !closed(h.gives.id)) for (const x of [h.gives, h.also, h.find]) if (x) got.add(x.id);
      for (const c of r.recipes) if ((c.at === "hand" || stands.has(c.at)) && (!c.needs || known.has(c.needs)) && !lack(c.in).length) got.add(c.out.id);
      for (const u of studies) {
        const asks = (u.needsBuilds ?? []).map((b) => stands.has(b));
        if (u.start || (!lack(u.cost).length && (u.needs ?? []).every((n) => known.has(n)) && (!asks.length || (u.needsAny ? asks.some(Boolean) : asks.every(Boolean))) &&
          (!u.stage || raised(u.stage.build) >= u.stage.n))) known.add(u.id);
      }
      for (const b of builds) if (b.age <= age && !shut(b.id) && !lack(b.cost).length) work(b.id);
      for (const { b, k, key } of blocks) {
        if (!stands.has(b.id) || (k.unlock && !known.has(k.unlock)) || lack(k.cost).length) continue;
        // a new quarter orders its first piece by itself, before all others: it may not ask for what is made inside
        const first = b.grows!.first;
        if (first && k.id !== first && !grown.has(`${b.id}/${first}`)) continue;
        if (k.id !== first && k.asks?.length && !k.asks.some((x) => grown.has(`${b.id}/${x}`))) continue;
        grown.add(key), work(k.gives?.work?.build);
      }
      for (const id of [...stands]) work(id);
    }
    for (const u of studies) if (!known.has(u.id)) out.push(`age ${age}: research ${u.id} (${lack(u.cost).join(", ")})`);
    for (const { k, key } of blocks) if (!grown.has(key)) out.push(`age ${age}: block ${key} (${lack(k.cost).join(", ")})`);
    for (const m of r.builds.filter((b) => b.stages?.length && b.age === age)) {
      if (raised(m.id) < m.stages!.length) out.push(`age ${age}: ${m.id} stops at stage ${raised(m.id) + 1} (${lack(m.stages![raised(m.id)].cost).join(", ")})`);
    }
    if (out.length) return out;
  }
  return out;
}

Deno.test("from the first day to the rocket, every research, block and stage of a monument can be had at its age", () => {
  assertEquals(lost(rules), []);
});

Deno.test("a price that asks for what it makes, or for a later age, is seen", () => {
  const price = (id: string, item: string) => {
    const r = structuredClone(rules);
    r.unlocks.find((u) => u.id === id)!.cost = [{ id: item, n: 1 }];
    return lost(r).some((x) => x.includes(`research ${id} `));
  };
  assertEquals([price("four_briques", "brick"), price("grand_scriptorium", "book")], [true, true]);
});

Deno.test("no research is paid for nothing: the one that opens a workshop, or a single piece, closes a block somewhere", () => {
  const kinds = rules.builds.filter((b) => b.grows && !b.hidden).flatMap((b) => b.grows!.kinds), own = (id: string) => !rules.builds.find((b) => b.id === id)!.hidden;
  const empty = rules.unlocks.filter((u) => !u.start && (u.id.startsWith("piece_") || u.effects.builds?.length) && !u.effects.builds?.some(own) && !kinds.some((k) => k.unlock === u.id) && !rules.builds.some((b) => b.planter?.more?.needs === u.id));
  assertEquals(empty.map((u) => u.id), []);
});
