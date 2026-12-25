/**
 * Les réglages d'un bâtiment (configure) : éteindre, priorité, réserve qui n'accepte que certains
 * objets, réserve qui garde un stock, atelier qui s'arrête assez tôt, chaîne directe entre ateliers,
 * et les débits (relais, cases de sentier). Sauvegarde et anciennes parties.
 */
import { assert, assertEquals } from "@std/assert";
import { count } from "../inventory.ts";
import { flows } from "../flows.ts";
import { parse, serialize } from "../save.ts";
import { newGame } from "../state.ts";
import type { GameEvent, GameState } from "../types.ts";
import { FIBRE } from "./hameau.ts";
import { arbreRules, harness } from "./arbre.ts";

const R = arbreRules();
const H = harness(R);
const { sim, give, pass, hamlet } = H;

const conf = (s: GameState, id: number, set: Record<string, unknown>) => sim(s, { type: "configure", id, set } as never);
const planksOf = (s: GameState) => s.stats.produced.plank ?? 0;
const at = (s: GameState, id: number) => s.placed.find((p) => p.id === id)!;
const refusal = (events: GameEvent[]) => (events[0] as { reason?: string }).reason;
/** Plays `seconds` and keeps every event. */
function playing(s: GameState, seconds: number, view?: Parameters<typeof pass>[2]) {
  const events: GameEvent[] = [];
  for (let t = 0; t < seconds - 1e-9; t += 0.25) {
    const r = sim(s, { type: "tick", dt: 0.25 }, view);
    s = r.state;
    events.push(...r.events);
  }
  return { s, events };
}
/** A hamlet with a reserve full of wood, a carpenter and a relay. */
const sawmill = (extra: [string, string, number][] = []) => {
  const h = hamlet([["pile", "woodpile", 14], ["charpentier", "carpenter", 6], ["relais", "relay", 10], ...extra], { wood: 60 });
  return { ...h, s: { ...h.s, unlocks: ["hotte"] } };
};

Deno.test("off : l'atelier s'arrête, son habitant est libéré, les porteurs ne lui apportent plus rien ; rallumé, il repart", () => {
  const h = sawmill();
  let s = pass(h.s, 90);
  assert(planksOf(s) > 3, `planches : ${planksOf(s)}`);
  const worker = at(s, h.id.charpentier).worker;
  assert(worker !== null);
  const off = conf(s, h.id.charpentier, { off: true });
  assertEquals(off.events.map((e) => e.type), ["configured"]);
  s = off.state;
  assertEquals(at(s, h.id.charpentier).conf, { off: true });
  assertEquals(at(s, h.id.charpentier).worker, null);
  assertEquals(s.citizens.find((z) => z.id === worker)!.job === h.id.charpentier, false);
  // plus rien n'est fait, rien n'est apporté ; la cause est écrite
  // (what it had made is still fetched: every plank is counted, on the way too)
  const all = (x: GameState) => x.placed.reduce((n, p) => n + (p.store.find((q) => q.id === "plank")?.n ?? 0), 0) + x.citizens.reduce((n, z) => n + (z.carry?.id === "plank" ? z.carry.n : 0), 0);
  const before = planksOf(s), input = JSON.stringify(at(s, h.id.charpentier).input);
  const later = pass(s, 60);
  assertEquals(all(later), all(s));
  assertEquals(JSON.stringify(at(later, h.id.charpentier).input), input);
  assertEquals(at(later, h.id.charpentier).worker, null);
  const f = flows(later, R).buildings.find((b) => b.id === h.id.charpentier)!;
  assertEquals([f.status, f.why?.code], ["blocked", "switched_off"]);
  // rallumé : un habitant revient, et ça produit
  const on = pass(conf(later, h.id.charpentier, { off: false }).state, 90);
  assertEquals(at(on, h.id.charpentier).conf, undefined);
  assert(planksOf(on) > before, `${planksOf(on)} contre ${before}`);
});

Deno.test("configure : un réglage qui ne va pas au bâtiment est refusé, et rien ne change", () => {
  const h = sawmill();
  const s = h.s;
  const no = (id: number, set: Record<string, unknown>, why = "conf_not_for") => {
    const r = conf(s, id, set);
    assertEquals(refusal(r.events), why, JSON.stringify(set));
    assertEquals(r.state, s);
  };
  no(h.id.pile, { off: true }); // une réserve ne s'éteint pas
  no(h.id.pile, { stopAt: 5 });
  no(h.id.charpentier, { stopAts: { plank: 5 } });
  no(h.id.charpentier, { only: ["wood"] });
  no(h.id.charpentier, { keep: { wood: 3 } });
  no(h.id.hut1, { priority: 2 });
  no(h.id.pile, { only: ["or_pur"] }, "unknown");
  no(h.id.charpentier, { stopAt: 0 }, "unknown");
  no(h.id.charpentier, { priority: 7 }, "unknown");
  no(99999, { off: true }, "unknown");
  assertEquals((conf(s, h.id.pile, { only: ["or_pur"] }).events[0] as { text: string }).text.includes("Â"), false);
  // le texte du refus dit le bâtiment (le fichier de règles de ces essais n'a pas le texte : le code est montré)
  // ne change que ce qui est donné ; null ou la valeur normale efface
  let t = conf(s, h.id.charpentier, { priority: 2, stopAt: 8 }).state;
  assertEquals(at(t, h.id.charpentier).conf, { priority: 2, stopAt: 8 });
  t = conf(t, h.id.charpentier, { off: true }).state;
  assertEquals(at(t, h.id.charpentier).conf, { off: true, priority: 2, stopAt: 8 });
  t = conf(t, h.id.charpentier, { priority: 1, stopAt: null, off: false }).state;
  assertEquals(at(t, h.id.charpentier).conf, undefined);
  t = conf(t, h.id.pile, { only: ["wood", "stone"], keep: { wood: 5, stone: 0 } }).state;
  assertEquals(at(t, h.id.pile).conf, { only: ["wood", "stone"], keep: { wood: 5 } });
  t = conf(t, h.id.pile, { only: null }).state;
  assertEquals(at(t, h.id.pile).conf, { keep: { wood: 5 } });
  t = conf(t, h.id.pile, { keep: null }).state;
  assertEquals(at(t, h.id.pile).conf, undefined);
});

Deno.test("priority : sans assez d'habitants, 2 est servi d'abord et 0 en dernier", () => {
  // une hutte (2 lits), 3 charpentiers : deux habitants seulement
  const build = (set: (s: GameState, ids: number[]) => GameState) => {
    let s = give(newGame(R, { seed: 5, start: { x: 0, y: 0 }, arrival: { x: -100, y: 0 } }), { wood: 200, stone: 100, fiber: 100, rope: 20 });
    const ids: number[] = [];
    for (const [b, x, y] of [["hut", 0, -1], ["campfire", -6, -1], ["carpenter", 6, 1], ["carpenter", 10, 1], ["carpenter", 14, 1]] as [string, number, number][]) {
      const r = H.put(s, b, x, y);
      s = r.s;
      if (b === "carpenter") ids.push(r.id);
    }
    s = sim(s, { type: "path", tiles: H.street(-5, 20), on: true }).state;
    s = set(s, ids);
    return { s: pass(s, 60), ids };
  };
  const staffed = (r: { s: GameState; ids: number[] }) => r.ids.map((id) => at(r.s, id).worker !== null);
  assertEquals(staffed(build((s) => s)), [true, true, false]); // le plus ancien d'abord
  const prio = build((s, ids) => conf(conf(s, ids[2], { priority: 2 }).state, ids[1], { priority: 0 }).state);
  assertEquals(staffed(prio), [true, false, true]);
});

Deno.test("priority : les porteurs servent d'abord l'atelier de priorité 2", () => {
  const parts: [string, string, number][] = [["pile", "woodpile", 14], ["a", "carpenter", 4], ["b", "carpenter", 8], ["relais", "relay", 11]];
  const first = (set: boolean) => {
    const h = hamlet(parts, { wood: 40 });
    let s = { ...h.s, unlocks: ["hotte"] };
    if (set) s = conf(s, h.id.b, { priority: 2 }).state;
    // the first carrier that gets a trip: which workshop does it feed? (the first carrier plans first)
    for (let t = 0; t < 120 && !s.citizens.some((z) => z.trip); t += 0.25) s = sim(s, { type: "tick", dt: 0.25 }).state;
    const first = s.citizens.find((z) => z.trip)!;
    return { fed: first.trip!.work, a: h.id.a, b: h.id.b };
  };
  const normal = first(false);
  assertEquals(normal.fed, normal.a); // le plus ancien d'abord
  const prio = first(true);
  assertEquals(prio.fed, prio.b);
});

Deno.test("only : une réserve qui n'accepte que certains objets envoie le reste ailleurs, sinon la cause est écrite ; la main dépose ce qu'elle veut", () => {
  const post: [string, string, number, typeof FIBRE][] = [["poste", "fibrepicker", 18, FIBRE]];
  // deux réserves : la proche n'accepte que le bois
  const h = hamlet([["near", "woodpile", 16], ["far", "woodpile", 24], ...post]);
  let s = conf(h.s, h.id.near, { only: ["wood"] }).state;
  s = pass(s, 150, FIBRE);
  const fibres = (id: number) => count({ size: 1, slots: at(s, id).store }, "fiber");
  assertEquals(fibres(h.id.near), 0);
  assert(fibres(h.id.far) > 0, `fibres dans la réserve lointaine : ${fibres(h.id.far)}`);
  // une seule réserve, qui n'accepte pas les fibres : nulle part où ranger
  const one = hamlet([["near", "woodpile", 16], ...post]);
  const s1 = pass(conf(one.s, one.id.near, { only: ["wood"] }).state, 150, FIBRE);
  assertEquals(count({ size: 1, slots: at(s1, one.id.near).store }, "fiber"), 0);
  assert(s1.citizens.some((z) => z.why?.code === "nowhere_to_store"), "les habitants sans travail disent pourquoi le poste ne peut pas servir");
  assertEquals(flows(s1, R).buildings.find((b) => b.id === one.id.poste)!.why?.code, "nowhere_to_store");
  // la main dépose ce qu'elle veut
  let t = give(s1, { fiber: 5 });
  t = sim(t, { type: "move", x: 16, y: 2 }).state;
  const dep = sim(t, { type: "deposit", id: one.id.near, item: "fiber", n: 5 });
  assertEquals(dep.events[0].type, "deposited");
  assertEquals(count({ size: 1, slots: at(dep.state, one.id.near).store }, "fiber") >= 5, true);
});

Deno.test("keep : les porteurs ne prennent pas un objet en dessous du stock gardé ; la main le peut", () => {
  const h = sawmill();
  let s = conf(h.s, h.id.pile, { keep: { wood: 40 } }).state;
  s = pass(s, 300);
  const wood = (t: GameState) => count({ size: 1, slots: at(t, h.id.pile).store }, "wood");
  assertEquals(wood(s), 40); // 60 au départ : les 20 du dessus sont partis, pas un de plus
  assert(planksOf(s) >= 5, `planches : ${planksOf(s)}`);
  // sans le réglage, tout part
  const free = pass(h.s, 300);
  assert(wood(free) < 10, `bois restant : ${wood(free)}`);
  // la main prend sous le stock gardé
  const near = sim(s, { type: "move", x: 14, y: 2 }).state;
  const take = sim(near, { type: "take", id: h.id.pile, item: "wood", n: 10 });
  assertEquals(take.events.some((e) => e.type === "taken"), true);
});

Deno.test("stopAt : l'atelier s'arrête quand les réserves ont assez de son produit, et repart 10 % plus bas", () => {
  const h = sawmill();
  let s = conf(h.s, h.id.charpentier, { stopAt: 10 }).state;
  const stock = (t: GameState) => count({ size: 1, slots: at(t, h.id.pile).store }, "plank");
  // il monte jusqu'à 10 puis s'arrête
  let r = pass(s, 400);
  // (ce qui est en route ou dans l'atelier quand le seuil est atteint finit en réserve : un peu au-dessus de 10)
  assert(stock(r) >= 10 && stock(r) <= 20, `planches en réserve : ${stock(r)}`);
  r = pass(r, 120);
  const made = planksOf(r);
  const f = flows(pass(r, 10), R).buildings.find((b) => b.id === h.id.charpentier)!;
  assertEquals(f.why?.code, "enough_stock");
  assertEquals(planksOf(pass(r, 60)), made); // plus rien ne sort
  // le joueur en prend 1 : 9 ou 10 en réserve, ce n'est pas assez bas (le seuil de reprise est 9 : 90 % de 10)
  const near = sim(r, { type: "move", x: 14, y: 2 }).state;
  const one = sim(near, { type: "take", id: h.id.pile, item: "plank", n: stock(r) - 9 }).state;
  assertEquals(stock(one), 9);
  const again = pass(one, 90);
  assertEquals(at(again, h.id.charpentier).enough === true && stock(again) < 9, false);
  assert(planksOf(again) > made, "il fabrique de nouveau");
  // un atelier sans le réglage ne s'arrête pas
  assertEquals(at(pass(h.s, 30), h.id.charpentier).enough, undefined);
});

Deno.test("chaîne directe : le porteur prend la sortie d'un atelier et la porte à l'atelier relié qui en manque, avant toute réserve", () => {
  const h = hamlet([["pile", "woodpile", 20], ["charpentier", "carpenter", 6], ["graveur", "engraver", 12], ["relais", "relay", 16]], { wood: 40, rope: 20 });
  const s = { ...h.s, unlocks: ["hotte"] };
  const { s: end, events } = playing(s, 240);
  const planks = events.filter((e) => (e.type === "fed" && e.item === "plank") || (e.type === "stored" && e.item === "plank"));
  assert(planks.length > 0, "des planches circulent");
  const firstFed = events.findIndex((e) => e.type === "fed" && e.item === "plank" && e.workshop === h.id.graveur);
  const firstStored = events.findIndex((e) => e.type === "stored" && e.item === "plank");
  assert(firstFed >= 0, "le graveur a reçu des planches");
  assert(firstStored < 0 || firstFed < firstStored, "la première planche va droit au graveur, pas à la réserve");
  assert((end.stats.produced.bark ?? 0) >= 3, `écorces : ${end.stats.produced.bark}`);
});

Deno.test("débit : tripsPerMin et la charge moyenne d'un relais ; les pièces passées sur chaque case de sentier", () => {
  const h = sawmill();
  const s = pass(h.s, 150);
  const out = flows(s, R);
  const relay = out.buildings.find((b) => b.id === h.id.relais)!;
  assert(relay.tripsPerMin! > 1, `trajets par minute : ${relay.tripsPerMin}`);
  assert(relay.avgLoad! >= 1 && relay.avgLoad! <= 8, `charge moyenne : ${relay.avgLoad}`);
  // la rue de y = 0 est parcourue ; une case sans sentier n'a rien
  const tiles = Object.entries(out.tiles);
  assert(tiles.length >= 5, `cases comptées : ${tiles.length}`);
  assert(tiles.every(([k, n]) => !!s.paths[k] && n > 0));
  assert(out.tiles["8,0"] > 0, `pièces sur la case 8,0 : ${out.tiles["8,0"]}`);
  assertEquals(out.tiles["8,5"], undefined);
  // le compteur est borné : une minute de plus ne fait pas grossir la liste
  const more = Object.keys(flows(pass(s, 120), R).tiles).length;
  assert(more <= Object.keys(s.paths).length);
  // et les chiffres retombent quand plus rien ne passe : tout s'éteint en quelques minutes
  const quiet = pass(conf(s, h.id.relais, { off: true }).state, 400);
  assertEquals(Object.keys(flows(quiet, R).tiles).length, 0);
  assertEquals(flows(quiet, R).buildings.find((b) => b.id === h.id.relais)!.why?.code, "switched_off");
});

Deno.test("sauvegarde : les réglages sont gardés, le compteur de débit aussi (petit), un réglage abîmé est écarté", () => {
  const h = sawmill();
  let s = pass(h.s, 100);
  s = conf(s, h.id.charpentier, { priority: 2, stopAt: 6 }).state;
  s = conf(s, h.id.pile, { only: ["wood", "plank"], keep: { wood: 4 } }).state;
  s = pass(s, 60);
  assert(Object.keys(s.traffic ?? {}).length > 0 && (s.trips ?? []).length > 0);
  const text = serialize(s);
  const back = parse(text);
  assertEquals(back.problems, []);
  assertEquals(at(back.state!, h.id.charpentier).conf, { priority: 2, stopAt: 6 });
  assertEquals(at(back.state!, h.id.pile).conf, { only: ["wood", "plank"], keep: { wood: 4 } });
  assertEquals(back.state, s); // the counters of the flow view come back too, exactly
  assert(text.length < 4 * JSON.stringify({ ...s, traffic: undefined, trips: undefined }).length);
  // la partie rouverte tourne comme avant
  assert(planksOf(pass(back.state!, 60)) >= planksOf(s));
  // une sauvegarde sans réglages (ancienne) ou avec des réglages faux
  const raw = JSON.parse(text);
  raw.placed.find((p: { id: number }) => p.id === h.id.pile).conf = { off: "oui", priority: 9, only: [3, "wood", "or_pur"], keep: { wood: -2, stone: "beaucoup" }, stopAt: -1 };
  const bad = parse(JSON.stringify(raw));
  assertEquals(at(bad.state!, h.id.pile).conf, { only: ["wood", "or_pur"] }); // (une sauvegarde ne connaît pas les objets : les ids inconnus sont gardés, sans danger)
  delete raw.placed.find((p: { id: number }) => p.id === h.id.pile).conf;
  assertEquals(at(parse(JSON.stringify(raw)).state!, h.id.pile).conf, undefined);
});
