/**
 * The growing quarters as their files say them: quarters/<name>.json, all that is of one quarter, or of the ages of one
 * that go on alike (`research1`: ages 1 to 4), and quarters/_shared.json. Read here once, checked, and made into what the
 * layout (research.ts), the graphs (siteGraph.ts), the kits and the pages take. A new quarter: its file, a line in `FILES`. Pure.
 *
 *   ages      by age: its court, its name and text, the kind it aims at by itself
 *   takes     the quarter whose kinds, borrowed kits and `over` it has too: after its own, or before them (`first`), some
 *             left out (`without`); its own of the same name win. A kit borrowed as `null` is borrowed no more
 *   kinds     its own pieces (`SiteKind`)
 *   pavedRim  the border of its court is walked: what stands there is within its nine middle tiles
 *   pass      what the player walks over (pass.ts), over that of `takes` and of _shared.json
 *   the rest  as `SiteNames` and `Family` say (siteKinds.ts)
 */
import { LAMP_TINTS, lampKit, tintOf } from "../../../../core/placed/lamps.ts";
import { cap } from "../research/researchTiles.ts";
import { type Family, familyWith, type SiteKind, type SiteNames } from "./siteKinds.ts";
import { checkPass, type Pass } from "./pass.ts";
import shared from "./_shared.json" with { type: "json" };
import craft1 from "./craft1.json" with { type: "json" };
import craft2 from "./craft2.json" with { type: "json" };
import craft3 from "./craft3.json" with { type: "json" };
import craft4 from "./craft4.json" with { type: "json" };
import craft5 from "./craft5.json" with { type: "json" };
import craft6 from "./craft6.json" with { type: "json" };
import craft7 from "./craft7.json" with { type: "json" };
import farm2 from "./farm2.json" with { type: "json" };
import harvest1 from "./harvest1.json" with { type: "json" };
import home1 from "./home1.json" with { type: "json" };
import home5 from "./home5.json" with { type: "json" };
import home6 from "./home6.json" with { type: "json" };
import home7 from "./home7.json" with { type: "json" };
import mine2 from "./mine2.json" with { type: "json" };
import research1 from "./research1.json" with { type: "json" };
import research5 from "./research5.json" with { type: "json" };
import research7 from "./research7.json" with { type: "json" };
import store1 from "./store1.json" with { type: "json" };
import store2 from "./store2.json" with { type: "json" };
import store3 from "./store3.json" with { type: "json" };
import store4 from "./store4.json" with { type: "json" };
import store5 from "./store5.json" with { type: "json" };
import store7 from "./store7.json" with { type: "json" };

/** Each one after the one it takes from. */
const FILES = { research1, research5, research7, home1, home5, home6, home7, harvest1, farm2, mine2, craft1, craft2, craft3, craft4, craft5, craft6, craft7, store1, store2, store3, store4, store5, store7 };
export type QuarterName = keyof typeof FILES;

type Kinds = Readonly<Record<string, SiteKind>>;
type Borrow = NonNullable<SiteNames["borrow"]>;
interface QuarterFile extends Pick<SiteNames, "id" | "kit" | "album" | "ground" | "art" | "old" | "over"> {
  about: string;
  ages: Readonly<Record<number, SiteNames["ages"][number] & { court: string }>>;
  manners: Family["manners"];
  alias?: Family["alias"];
  takes?: { from: QuarterName; first?: true; without?: string[] };
  kinds: Kinds;
  hues?: SiteNames["hues"];
  pavedRim?: true;
  pass?: Pass;
  borrow?: Readonly<Record<string, Borrow[string] | null>>;
}
export interface Quarter {
  site: SiteNames;
  family: Family;
  /** Its own kinds, without those it takes. */
  own: Kinds;
}

/** The lamps every quarter has (core/placed/lamps.ts): one drawing, in the tint of its family. */
const LAMP: SiteKind = { age: 1, w: 1, d: 1, tall: 1, how: "thing", gives: "thing" };
const lampOf = (id: string): Borrow[string] => { const at = LAMP_TINTS.indexOf(tintOf(id.replace("grow_", ""))); return { kit: lampKit("#"), at: [at, at, at] }; };

const RIM = Array.from({ length: 25 }, (_, i) => i).filter((i) => i % 5 === 0 || i % 5 === 4 || i < 5 || i > 19);
const HOWS = [undefined, "slim", "hall", "side", "thing", "field"];

/** What a file may get wrong, told by its place in it. */
function check(name: string, f: QuarterFile, kinds: Kinds): void {
  const must = (ok: unknown, what: string) => { if (!ok) throw new Error(`quarters/${name}.json: ${what}`); };
  for (const [id, k] of Object.entries(f.kinds)) {
    must([k.age, k.w, k.d, k.tall].every((n) => typeof n === "number" && n > 0) && k.gives, `kinds.${id}: age, w, d, tall and gives`);
    must(HOWS.includes(k.how), `kinds.${id}.how: "${k.how}"`);
    must(k.how !== "slim" || k.roof, `kinds.${id}: a slim house has a roof`);
    // a whole building with a tower is glued to the slim houses of these roofs (place/nook.ts)
    const nook = k.tower && !k.how, roofs = Object.values(kinds).flatMap((o) => o.how === "slim" ? [o.roof!] : []);
    must(!(k.head || k.between || (k.tower && !nook)) || (k.how === "hall" && kinds[k.roof!]?.how === "hall"), `kinds.${id}.roof: "${k.roof}" is no hall`);
    must(!nook || Object.keys(k.tower!).every((r) => roofs.includes(r)), `kinds.${id}.tower: no slim house of such a roof`);
    for (const other of [k.with, k.onto?.kind, k.beside]) must(!other || kinds[other], `kinds.${id}: no kind "${other}"`);
  }
  for (const [age, { does }] of Object.entries(f.ages)) must(kinds[does], `ages.${age}.does: no kind "${does}"`);
  for (const [to, of] of Object.entries(f.alias ?? {})) for (const k of [of].flat()) must(kinds[k], `alias.${to}: no kind "${k}"`);
}

export const FAMILIES = {} as Record<QuarterName, Quarter>;
for (const [name, file] of Object.entries(FILES)) {
  const f = file as unknown as QuarterFile, { takes } = f, before = takes && FAMILIES[takes.from];
  if (takes && !before) throw new Error(`quarters/${name}.json: takes from "${takes.from}", which is not before it in FILES`);
  const courts = Object.fromEntries(Object.entries(f.ages).map(([age, a]) => [age, a.court]));
  const left = [...takes?.without ?? [], ...Object.values(before?.family.courts ?? {})];
  const taken = Object.fromEntries(Object.entries(before?.family.kinds ?? {}).filter(([k]) => k !== "crystal" && !left.includes(k)));
  const kinds: Kinds = { ...(takes?.first ? { ...taken, ...f.kinds } : { ...f.kinds, ...taken, ...Object.fromEntries(Object.entries(f.kinds).filter(([k]) => k in taken)) }), crystal: LAMP };
  check(name, f, kinds);
  const family: Family = { ...familyWith(kinds, courts, f.manners), ...(f.alias ? { alias: f.alias } : {}), pass: { ...(before?.family.pass ?? shared.pass as Pass), ...f.pass } };
  checkPass(name, family.kinds, f.pass);
  const borrow = Object.fromEntries(Object.entries({ ...before?.site.borrow, ...f.borrow, crystal: lampOf(f.id) }).filter((b): b is [string, Borrow[string]] => b[1] !== null));
  const { id, kit, ages, album, ground, art, old } = f;
  const site: SiteNames = { family, id, kit, ages, hues: f.hues ?? shared.hues, album, ground, art, old, borrow, over: f.over ?? before?.site.over, ...(f.pavedRim ? { paved: RIM } : {}) };
  FAMILIES[name as QuarterName] = { site, family, own: f.kinds };
}

/** Every quarter by its id (`grow_craft5`): the site it is of, and its age. */
export const QUARTERS: Readonly<Record<string, Quarter & { age: number }>> = Object.fromEntries(Object.values(FAMILIES).flatMap((q) => Object.keys(q.site.ages).map((age) => [`${q.site.id}${age}`, { ...q, age: +age }])));

const BY_COURT = new Map(Object.values(QUARTERS).map(({ family, age }) => [`${cap(family.courts[age])}Lone0`, { family, age }]));
/** Which family a config is of, and its age: told by its court, the first tile of its graph. Null: another building. */
export function familyOf(cfg: { listFaceKey: readonly { name?: string }[] }): { family: Family; age: number } | null {
  return BY_COURT.get(cfg.listFaceKey.find((t) => /Lone0$/.test(t.name ?? ""))?.name ?? "") ?? null;
}
