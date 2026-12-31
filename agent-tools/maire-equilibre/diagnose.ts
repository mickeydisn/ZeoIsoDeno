/**
 * What blocks the rounds of long games, short and in French: what comes back, why, the biggest blocks, what should not be.
 *
 *   deno run -A --no-check agent-tools/maire-equilibre/diagnose.ts <round folder> [older round folders...] [--block=<n>]
 *
 * The blocks are the waits of waits.ts. Sections 3 and 4 are about the first folder given; `--block=<n>` details one.
 */
import { answers, type Block, blocksOf, inputsOf, lies, linesIn, name, shopsOf, townsOf } from "./diagnose/blocks.ts";
import { CHECKS } from "./diagnose/anomalies.ts";
import { FILES, KINDS, whyWords } from "./diagnose/words.ts";

const folders = Deno.args.filter((a) => !a.startsWith("--"));
if (!folders.length) throw new Error("diagnose.ts <round folder> [older round folders...] [--block=<n>]");
const rounds = folders.map(townsOf), towns = rounds.flat(), blocks = blocksOf(towns);
const names = rounds.map((r) => r[0]?.round ?? "?"), tag = (r: string) => `T${r.match(/\d+$/)?.[0] ?? r}`;
const mine = blocks.filter((b) => b.at.round === names[0]);
const m = Math.round, minutes = (list: Block[]) => m(list.reduce((n, b) => n + b.to - b.from, 0));
const byRound = (list: Block[]) => [...names].reverse().map((r) => `${tag(r)} ${minutes(list.filter((b) => b.at.round === r))}`).join(" → ");
const short = (s: string, n: number) => s.length > n ? `${s.slice(0, n - 1)}…` : s;

const chain = (b: Block) => b.verdicts.map((v) => `${name(v.item)} (${v.note})`).join(" ← ") || name(b.item);
const state = (b: Block, item: string) => {
  const s = shopsOf(b.at.game, item, (b.from + b.to) / 2);
  if (!s.standing) return `${name(item)} : aucun atelier debout`;
  const why = s.whys.map(([c, v]) => `${whyWords(c)} ${m(100 * v)} %`).join(", ");
  return `${name(item)} : ${s.standing} atelier(s), ${s.places} places, ${s.wanted} voulues, ${s.gens} personnes, ${s.work} % au travail${why ? ` ; attend : ${why}` : ""}`;
};
/** The good to look for: the input that lacks at the end of the chain, else the thing itself. */
const sought = (b: Block) => b.verdicts.at(-1)?.input ?? b.root;
/** Where what lacks lies; with no workshop standing, where its inputs lie. */
const where = (b: Block) => {
  const t = (b.from + b.to) / 2, item = sought(b), inputs = shopsOf(b.at.game, item, t).standing ? [] : inputsOf(item);
  return (inputs.length ? inputs.slice(0, 3) : [item]).map((id) => `${name(id)} : ${lies(b.at.game, id, t)}`).join(" ; ");
};
const head = (b: Block, i: number) => `${i}. ${b.at.town}, min ${m(b.from)}-${m(b.to)} (${m(b.to - b.from)} min), âge ${b.age}, ${short(b.step, 90)}`;

function detail(n: number): string[] {
  const b = mine[n - 1];
  if (!b) return [`Pas de blocage n° ${n} : ${mine.length} en tout dans ${names[0]}.`];
  const out = [head(b, n), `Cause : ${b.kind}. Fichiers du maire : ${FILES[b.kind]}`, "Chaîne :"];
  for (const v of b.verdicts.slice(0, 4)) out.push(`  ${name(v.item)} : ${v.note}`, `    ${state(b, v.item)}`);
  out.push(where(b));
  const said = answers(b);
  out.push(`Réponses du maire : ${said.map(([k, v]) => `${k} ×${v}`).join(", ") || "aucune sur ce bien"}`, "Minute par minute (résumé) :");
  const lines = linesIn(b), room = Math.max(1, 30 - out.length), step = Math.max(1, Math.ceil(lines.length / room));
  for (let i = 0; i < lines.length; i += step) {
    const l = lines[i], done = lines.slice(i, i + step).flatMap((x) => (x as { ordres?: { fait: boolean; quoi: string }[] }).ordres ?? []).filter((o) => o.fait);
    out.push(`  ${m(l.t)} : attend ${(l.chemin ?? []).map(name).join(" < ") || "rien de dit"} ; ${l.libre} libres ; ${done.length} ordres${done.length ? ` (${short(done.map((o) => o.quoi).join(", "), 90)})` : ""}`);
  }
  return out.slice(0, 30);
}

function report(): string[] {
  const out = [`Ce qui revient (attentes de 8 min ou plus, ${towns.length} parties) :`];
  const goods = [...Map.groupBy(blocks, (b) => b.item)].sort((a, b) => minutes(b[1]) - minutes(a[1])).slice(0, 7);
  for (const [item, list] of goods) {
    const never = names.length > 1 && names.every((r) => list.some((b) => b.at.round === r));
    const cause = [...Map.groupBy(list, (b) => b.root)].sort((a, b) => minutes(b[1]) - minutes(a[1]))[0][0];
    out.push(`- ${name(item)}${cause !== item ? ` (surtout faute de ${name(cause)})` : ""} : ${minutes(list)} min, ${new Set(list.map((b) => b.at)).size}/${towns.length} parties ; ${byRound(list)}${never ? " ; JAMAIS RÉGLÉ" : ""}`);
  }
  out.push("Pourquoi (minutes par tournée) :");
  for (const kind of KINDS) {
    const list = blocks.filter((b) => b.kind === kind);
    if (list.length) out.push(`- ${kind} : ${byRound(list)}`);
  }
  out.push(`Les 5 plus gros blocages de ${names[0]} (détail : --block=<n>) :`);
  mine.slice(0, 5).forEach((b, i) => {
    const said = answers(b)[0];
    out.push(
      head(b, i + 1),
      `   ${short(chain(b), 200)}`,
      `   ${state(b, b.root)} | ${where(b)}`,
      `   Maire : ${said ? `« ${said[0]} » ×${said[1]}` : "aucune réponse sur ce bien"} | ${b.kind} : ${FILES[b.kind]}`,
    );
  });
  out.push(`Anomalies de ${names[0]} :`);
  for (const [title, check] of CHECKS) {
    const hits = rounds[0].flatMap((at) => {
      const h = check(at);
      return h ? [{ ...h, text: `${at.town} : ${h.text}` }] : [];
    }).sort((a, b) => b.weight - a.weight);
    if (hits.length) out.push(`- ${title} — ${hits.map((h) => h.text).join(" | ")}`);
  }
  return out;
}

const one = Deno.args.find((a) => a.startsWith("--block="))?.slice(8);
console.log((one ? detail(Number(one)) : report()).join("\n"));
