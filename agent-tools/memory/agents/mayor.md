# Mayor (the city that grows alone)

**Mission.** A mayor that takes a town through the ages: streets, quarters, resources, research, monuments,
with general logic. Two parts: `libs/engine/game/mayor/` (the robot that plays) and
`libs/engine/game/cityMayor/`, `streets/` (the player's mayor).

**Results.** Design `documents/regles-ville-automatique.md`; council loop; forecast and one answer to
shortages; food first when short; lost orders fixed (up to 1 in 6 were overwritten); market blocked by
neighbours moved; engines burn coal only when used; city stats at each unlock; rebuilt in floors.
Best measured valley run to the end of age 6: 564 min (from 649).

**Commits.** 4297b889e, 16df8322d, 3b5ac40bd (nurseries), cf7e66236 (short walks), 435a4d582 (modules).

**Tools.** `agent-tools/simulations/` (`council.ts`, `moments.ts`, `gaps.ts`, `waits.ts`, `needs.ts`),
`documents/maire-structure.md`.

**Open.** Age 6 slow, the mayor is the main measured cause (it thinks while walking and skips turns);
upgrades mostly ignored; mountain land lacks iron; a second map had many unemployed; learning (`know/
lessons.ts`) measured neutral over one day only.

Rules: `../behavior/city-mayor-and-council.md`.
