/**
 * The one mayor, whatever the config: `new Mayor(config, port)`, then one decision at a time with `step()`; what it knows
 * is `mind`. The port is the hands it acts with (act/hands.ts): the state, the rules, the world, `send` and `answer`.
 */
import { Brain } from "./brain.ts";
import type { Hands } from "./act/hands.ts";
import type { MayorConfig } from "./config.ts";
import { tryHabits } from "./know/habits.ts";

export { forMatch, type MayorConfig, mayorConfig } from "./config.ts";

export class Mayor extends Brain {
  constructor(readonly config: MayorConfig, port: Hands) {
    // (habits are one for the process: one config in each)
    tryHabits(Object.entries(config.set ?? {}).map((pair) => pair.join("=")).join(","));
    super(port, config);
  }
}
