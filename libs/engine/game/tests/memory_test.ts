/** The small memory of the inhabitants (memory.ts). */
import { assert, assertEquals } from "@std/assert";
import { reduce } from "../state.ts";
import { dayShare, moodOf, townMemory } from "../people/memory.ts";
import { savedCitizen } from "../saves/citizens.ts";
import type { GameState } from "../types.ts";
import { FIBRE, plants } from "./hameau.ts";
import { arbreRules, harness } from "./arbre.ts";

const R = arbreRules((raw) => {
  raw.settings.dayMinutes = 4; // several days in a few minutes of play
});
const H = harness(R);
const FOREST = plants("VoxTree", "vox_tree_oak", 80);

function camp(): GameState {
  return H.hamlet([["pile", "woodpile", 20], ["poste", "gatherer", 16, FOREST], ["fibres", "fibrepicker", 24, FIBRE], ["charpentier", "carpenter", 6], ["relais", "relay", 10]], { wood: 40 }).s;
}

Deno.test("mémoire : remplie, trois au plus, le jour passe, sauvée, petite, sans toucher à l'état reçu", () => {
  let s = camp();
  const day = R.settings.dayMinutes * 60;
  let changedDay = false;
  for (let t = 0; t < day * 1.3; t += 0.25) {
    const before = t % 50 === 0 ? JSON.stringify(s) : "", was = s;
    s = reduce(s, { type: "tick", dt: 0.25 }, R, FOREST).state;
    if (before) assertEquals(JSON.stringify(was), before);
    changedDay ||= s.citizens.some((z) => z.past?.y.some((n) => n > 0));
  }
  const all = s.citizens.filter((z) => z.past);
  assert(all.length >= 3, "des habitants se souviennent");
  assert(changedDay, "hier est rempli");
  assert(all.some((z) => z.past!.a.length && z.past!.b.length === 2 && z.past!.m > 0 && z.past!.d > 0));
  assert(all.some((z) => z.past!.f.length), "ils se sont croisés");
  for (const z of all) {
    const p = z.past!;
    assert(p.a.length <= 3 && p.f.length <= 3 && p.b.length <= 2);
    assertEquals(new Set(p.f.map((x) => x[0])).size, p.f.length);
    assert(moodOf(z)! >= 0 && moodOf(z)! <= 100);
    const size = JSON.stringify(p).length;
    assert(size <= 250, `${size} octets`);
    const d = dayShare(z, s.time)!;
    assert(Math.abs(d.reduce((a, b) => a + b) - 1) < 1e-6);
    const back = savedCitizen(JSON.parse(JSON.stringify(z)), new Set(s.placed.map((q) => q.id)))!;
    assertEquals(back.past, p);
    const bare = savedCitizen(JSON.parse(JSON.stringify({ ...z, past: undefined })), new Set(s.placed.map((q) => q.id)))!;
    assertEquals(bare.past, undefined);
  }
  const town = townMemory(s);
  assert(town.people === all.length && town.mood !== null && town.trip !== null && town.share !== null);
  console.log(Math.max(...all.map((z) => JSON.stringify(z.past).length)), "octets au plus");
});
