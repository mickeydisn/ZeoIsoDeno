import { assertEquals } from "jsr:@std/assert";
import { configProblems, forMatch, JOB_DUTY, mayorConfig, WISH_DUTY } from "../mayor/config.ts";
import { jobs } from "../mayor/act/jobs.ts";
import { WISHERS } from "../mayor/wish/list.ts";
import { playRules } from "../../../server/play/playRules.ts";

Deno.test("mayor configs: every wish and job has a duty, a match lends the missing ones, unknown names are told", async () => {
  const rules = await playRules();
  assertEquals(WISHERS.map((w) => w.name).filter((n) => !WISH_DUTY[n]), []);
  const list = jobs({ know: { p: {}, memory: {} } } as unknown as Parameters<typeof jobs>[0]);
  assertEquals(list.map((j) => j.name).filter((n) => !["build", "overdue"].includes(n) && !JOB_DUTY[n]), []);
  const aide = forMatch(rules, mayorConfig(rules, "aide"));
  assertEquals([aide.hands, aide.lent, aide.wishes!.includes("studies"), aide.wishes!.includes("beds")], ["player", ["research", "monument", "posts", "supply", "trade"], true, false]);
  assertEquals(configProblems({ builder: { ...mayorConfig(rules, "builder"), wishes: ["dragons"] } }), ['builder.wishes: unknown wish "dragons"']);
});
