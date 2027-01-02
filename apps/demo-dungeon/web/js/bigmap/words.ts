/** What « La Grande Carte » says: goods, sectors, what a change would do. Pure. */
import { type Balance, balance, CARD_NAMES, type Flux, fluxOf, type Good, GOOD_NAMES, type Linked, makers, complete, ROLE_NAMES, type Sector, AGES, AGE_NAMES, AGE_OF, ageOf, bestOf, NEXT_BY_AGE, SIXTH_BY_AGE, without, withSector } from "../linked/core.ts";
import { where } from "./grid.ts";

/** 2.5 → « 2½ ». */
export function count(n: number): string {
  const a = Math.abs(n), whole = Math.floor(a), half = a - whole >= 0.5;
  return (n < 0 ? "−" : "") + (half ? `${whole || ""}½` : String(whole));
}
export const entries = (f: Flux): [Good, number][] => (Object.entries(f) as [Good, number][]).filter(([, n]) => n !== 0);
/** « prend 2 bois, 1 fibres » */
export const listOf = (f: Flux, sign: 1 | -1): string => entries(f).filter(([, n]) => n * sign > 0).map(([g, n]) => `${count(Math.abs(n))} ${GOOD_NAMES[g]}`).join(", ");
export function says(s: Sector): string {
  const { flux, science } = fluxOf(s), takes = listOf(flux, -1), gives = [listOf(flux, 1), science ? `${count(science)} science` : ""].filter(Boolean).join(", ");
  return [takes && `prend ${takes}`, gives && `rend ${gives}`].filter(Boolean).join(" · ");
}
export const nameOf = (s: Pick<Sector, "role" | "at">): string => `${ROLE_NAMES[s.role]} ${where(s.at)}`;

/** What a sector at half lacks, on this map. */
export function lacks(b: Balance, s: Sector): Good[] {
  return entries(fluxOf(s).flux).filter(([g, n]) => n < 0 && (b.short[g] ?? 0) < 0).map(([g]) => g);
}
/** « Rempart + Tertres »: who makes a thing; a card that cannot be alone in its role says so. */
export const who = (g: Good, age: number): string => makers(g).filter((m) => AGE_OF[m.card] <= age).map((m) => `${ROLE_NAMES[m.role]} + ${CARD_NAMES[m.card].short}${complete(m.role, [m.card]) ? "" : " (2e carte)"}`).join(" ou ");

export interface Change { /** Would run at half and does not now. */ down: string[]; /** Would run at full again. */ up: string[]; science: number }
/** What the map becomes with this sector set so (or, with `null`, given up). A Rempart is counted as held. */
export function change(s: Linked, id: string, draft: Sector | null): Change {
  const then = draft ? withSector(s, { ...draft, stars: draft.stars || 1 }) : without(s, id);
  const now = balance(s), next = balance(then);
  const named = (ids: string[]) => ids.map((i) => nameOf(then.sectors.find((x) => x.id === i)!));
  return {
    down: named([...next.half].filter((i) => !now.half.has(i))),
    up: named([...now.half].filter((i) => !next.half.has(i) && then.sectors.some((x) => x.id === i))),
    science: next.science - now.science,
  };
}
export function changeSays(c: Change): { bad: string; good: string } {
  return {
    bad: [c.down.length ? `Passe${c.down.length > 1 ? "nt" : ""} à ½ : ${c.down.join(", ")}` : "", c.science < 0 ? `Science ${count(c.science)}` : ""].filter(Boolean).join(" · "),
    good: [c.up.length ? `Repart${c.up.length > 1 ? "ent" : ""} à plein : ${c.up.join(", ")}` : "", c.science > 0 ? `Science +${count(c.science)}` : ""].filter(Boolean).join(" · "),
  };
}
/** The next steps of the science, with what is still missing. */
export function steps(s: Linked, science: number): { says: string; done: boolean }[] {
  const age = ageOf(s);
  return [
    { says: "Un secteur de plus", at: SIXTH_BY_AGE[age - 1] },
    { says: age < AGES ? `Âge ${age + 1}, ${AGE_NAMES[age]}` : "La fin de la carte", at: NEXT_BY_AGE[age - 1] },
  ].map(({ says, at }) => {
    const done = bestOf(s, age) >= at;
    return { done, says: done ? `✓ ${says} débloqué` : `${says} à science ${at} : il manque ${count(at - science)}` };
  });
}
