/** The four named moments of a day. */
import { assertEquals } from "@std/assert";
import { type ClockSettings, PHASE_NAMES, phaseOf, sunTimes } from "../day/clock.ts";

const set: ClockSettings = { dayMinutes: 24, monthDays: 1000, startMonth: 3, startHour: 0, winterRegrow: 2, seasonNames: [], monthNames: [] };

Deno.test("a day goes night, dawn, day, dusk, night", () => {
  const { rise, set: down } = sunTimes(2);
  const at = (hour: number) => phaseOf((hour / 24) * set.dayMinutes * 60, set);
  assertEquals([at(1), at(rise - 0.3), at(12), at(down + 0.3), at(23.5)], ["night", "dawn", "day", "dusk", "night"]);
  assertEquals(PHASE_NAMES[at(12)], "Jour");
});
