/** Switches, loops and 2 to 6 trains, several thousand steps each, on a clock of their own. */
import { assert, assertEquals } from "@std/assert";
import { randomTrains, runTrains } from "./trainNets.ts";

const STEPS = 6000, DT = 0.25;

for (let seed = 1; seed <= 8; seed++) {
  Deno.test(`trains: switches and loops, seed ${seed}: never two on a tile, nobody stuck without saying so`, () => {
    const s = randomTrains(seed);
    const { state, seen, shared } = runTrains(s, STEPS, DT);
    assertEquals(shared, 0);
    const asks = state.rail!.trains.some((t) => t.why === "deadlock");
    for (const t of state.rail!.trains) {
      const quiet = STEPS * DT - seen.get(t.id)!.last;
      assert(asks || quiet < 500, `train ${t.id} has not arrived for ${quiet} s: ${t.why}`);
    }
  });
}
