# Buildings, quarters, monuments

**Mission.** Grow quarters that look different and good, for every age.
Growth engine: `libs/engine/generator/building/grow/` (`quarters/*.json`, `quarters.ts`); drawings:
`libs/engine/generator/voxelBuilding/kits/`.

**Results.** All families for ages 1 to 6, age 7 wired; monuments of ages 1 to 6 drawn stage by stage (age 7
pad stages exist in `research7Apart.ts`, not wired); age 4, 5, 6, 7 kits redone and wired 12-28.

**Commits.** 8d07cd647, 192cbc024, 3820bf026, 8ea09cdf4, e8e44fdea, 79c4356ec (replaced drawings removed).

**Tools.** `deno task building:recipes`, `building:looks`, `building:matrix`;
`apps/building-config` (shows quarters, outposts, dungeons; growth of `grow_*` quarters is in the research
code, so graph settings there only change drawing); `agent-tools/checks/`.
Pages: `documents/refonte-ages/kits-age5.html`, `kits-age6.html`, `kits-age7.html`.

**Wished, not done (check before starting).**
- Quarters on uneven ground (12-26): whole levels; the height rule sits on the links (a 2-wide path keeps its
  halves level, may differ by 1 elsewhere); one level inside a building; total climb about 6; no stairs; free
  path pieces outside the growth limit; levelling counts in a place's score; a player flag steers growth.
  Parts may have been done with the flag and ground work of 12-29: unsure.
- Player paths that reach into quarters: study `documents/enquete-chemins-quartiers.md`.
- Store groups per port, garden walking (age 4 touching halls done in the batch, unsure).

Looks: `../behavior/drawings-and-kits.md`.
