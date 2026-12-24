# Atelier de sons: the engine

`bloc-sons.js` (the engine), `modules.js` (generators and effects) and `mes-modules.js`
(his own modules) come from Gaïlen's page "Atelier de sons". Never edit them here.

To bring a newer version: replace these three files with the new ones, then run
`deno test -A --no-lock libs/web/gameUi/tests/atelier_test.ts`. If `bloc-sons.js` changed,
the fingerprint test fails on purpose: check it is wanted and update the value in the test.

The game only talks to `atelier.ts` (typed door). The sounds themselves are data:
`iso-config/game-sounds/`.
