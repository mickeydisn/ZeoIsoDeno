/**
 * How many seeds a slow test tries: a few each time, so that a file stays well under a minute; all of them on demand,
 * after a change of the layout itself (minutes long):
 *
 *   ALL_SEEDS=1 deno test -A --no-check --parallel libs/engine/generator/building/tests/{grow,dungeon,ground}_test.ts
 */
const ALL = Deno.env.get("ALL_SEEDS") === "1";
export const seeds = (few: number, all: number, first = 1): number[] => Array.from({ length: ALL ? all : few }, (_, i) => i + first);
