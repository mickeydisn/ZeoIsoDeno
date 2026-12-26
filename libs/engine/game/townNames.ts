/** The names of the inhabitants: the pool, the choice for a newcomer, and how to tell namesakes apart. Pure. */

/** Used with the names of the rules (`settings.names`): short, invented, from prehistory to the middle ages. */
export const MORE_NAMES: string[] = `Aba Ada Adel Aelis Aimon Alda Alix Amal Anouk Arno Asa Aster Aude Avel
Bako Basile Bera Berin Bodo Brida Brun Cael Cerin Cleo Colin Dago Dalia Dara Doran Duna Eda Edric Eira Elan Elvi
Enna Erwan Esme Fara Fiona Flore Galan Garin Gisla Goran Gwen Hadel Hana Helga Hugo Ilda Ilan Ines Ivo Jadis Joran
Jude Kael Kaya Kenan Koru Lana Laric Leif Lena Liam Lior Lis Loup Luce Maelle Malo Mara Mael Mira Milo Nael Naia
Nils Noa Nour Oda Odon Olwen Orin Oska Paol Perrin Pia Raoul Reva Rhun Rina Rolf Runa Sacha Saia Selma Sefa Sigrid
Soan Tadeo Talia Tarek Teva Thea Tibo Ulla Uma Urbain Vala Vanya Vero Wann Wilma Yara Yann Ysol Yuna Zita Zora`.split(/\s+/);

/** A name nobody has while there is one: first those of the rules, then the others. `roll`: 0..1. */
export function pickName(own: string[], taken: Iterable<string>, roll: number): string {
  const used = new Set(taken);
  const lists = [own, MORE_NAMES, own].map((l, i) => i < 2 ? l.filter((n) => !used.has(n)) : l);
  const list = lists.find((l) => l.length)!;
  return list[Math.floor(roll * list.length) % list.length];
}

const ROMAN: [number, string][] = [[100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
function roman(n: number): string {
  let out = "";
  for (const [v, t] of ROMAN) for (; n >= v; n -= v) out += t;
  return out;
}

/** The name to show for each id: the eldest keeps it, the next ones are "Bran II", "Bran III". The save is not changed. */
export function shownNames(people: readonly { id: number; name: string }[]): Map<number, string> {
  const seen = new Map<string, number>();
  return new Map([...people].sort((a, b) => a.id - b.id).map((z) => {
    const n = (seen.get(z.name) ?? 0) + 1;
    seen.set(z.name, n);
    return [z.id, n > 1 ? `${z.name} ${roman(n)}` : z.name];
  }));
}
