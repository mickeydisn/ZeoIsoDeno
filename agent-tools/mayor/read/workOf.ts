/**
 * Work by age of saved towns (rules with `ageWork`): places held and empty by age of trade, beds and idle people by age of home,
 * beds the work needs, carriers by band and the goods nobody carries.
 *   REGLES=<folder> deno run -A --no-lock --no-check --config deno.json agent-tools/mayor/read/workOf.ts <save.json>...
 */
import { playRules } from "../../../libs/server/play/playRules.ts";
import { readState } from "../common.ts";
import { bedsNeeded, workReport } from "../../../libs/engine/game/people/workReport.ts";
import { carriersByAge, missingCarriers } from "../../../libs/engine/game/carriers/homeStore.ts";

const rules = await playRules();
for (const file of Deno.args) {
  const s = readState(file)!, r = workReport(s, rules), need = bedsNeeded(s, rules), none = missingCarriers(s, rules);
  console.log(`\n${file} : âge ${s.age}, ${s.citizens.length} habitants, ${Math.round(s.time / 60)} min`);
  console.log(" métiers  ", r.trades.map((t) => `${t.research ? "savoir " : "âge "}${t.age}: ${t.held}/${t.wanted} tenues, ${t.nobody} sans personne permise`).join(" | "));
  console.log(" logements", r.homes.map((h) => `âge ${h.age}: ${h.beds} lits (besoin ${need.byAge[h.age] ?? 0}), ${h.free} libres, ${h.idle} sans travail, ${h.gaining} bonus, ${h.losing} malus, vitesse ${Math.round(h.speed * 100)} %`).join(" | "), `| tous âges: besoin ${need.anyAge}`);
  console.log(" porteurs ", `${r.carriers.held}/${r.carriers.wanted}`, carriersByAge(s, rules).map((c) => `âges ${c.from}-${c.to}: ${c.people}/${c.places}, ${Math.round(c.waiting)} en attente`).join(" | "), `| sans porteur: ${none.items.join(", ") || "rien"}`);
}
