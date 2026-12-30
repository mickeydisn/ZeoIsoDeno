# City, dungeons, polish (12-29 and 12-30)

## 12-29
- Mayor: weighs measured needs, council loop, roads, bridges, nurseries, then rebuilt in floors in 7 steps
  (`documents/maire-structure.md`).
- Quarter growth engine split and sped up (slow draws 16 s to 4 s by a two-line fix), definitions in
  `libs/engine/generator/building/grow/quarters/`; dungeons and exchange posts now grow with the same engine
  from a flag. Old block-by-block dungeon code removed (0ca6ead85).
- Monsters and bosses; a dungeon demo with several games replaces the quarter demo on GitHub Pages
  (aca3fa689).
- Monorail at age 4, old train system deleted (124d8437b).
- Night light and cast shadows in all graphics versions.

## 12-30
- Smooth walking and night without jerks, lamps, crystals from age 2, decor building, train headlights.
- Pixel interface in every panel.
- Big cleanup: mayor in modules, dead code and 3D leftovers removed, shared config reading, one command for
  all configs, rules editor keeps current rules, agent scripts moved to `agent-tools/`.

## Open on 12-30 (collected, not all re-checked)
- About 1 picture in 20 still late on the age 7 save; slight tremble in pixel art.
- 50 tests failing before the cleanup: 23 stale kept games; real bugs listed were demolition bonus text
  (fixed b8fcbe660), ground level tool beside a quarter, rules editor choice ids, one missing research
  picture (also b8fcbe660, unsure which), design targets of ages 6 and 7.
- Mountain land starves for iron; long stretches with no quest or research progress.
- Outposts need graphs and tests; dungeon test is slow.
- Monorail: in-game check, prices, gate under slopes.
- Balance of the whole seven-age game has not been proven by a run.
