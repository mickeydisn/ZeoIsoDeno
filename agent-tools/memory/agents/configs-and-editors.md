# Configs and editor apps

**Mission.** One shared way to read, check, save and rebuild configs, and editors that agree with the game.

**Results.** Config store and cascade (12-16); shared libs for saves, navigation and wheel; editors split into
modules; rules editor saves current rules without loss and warns on ignored fields; `configs:check`.
Apps: asset manager, sheet editor, composer, voxel environment and rigger, building tools, generators (map,
city, animation, sound), rules, game world, quarter inventory, home.

**Commits.** 3852b50b7, 27ec63e30, 7a979ef2e.

**Guides.** `apps/.agent/app-builder/AGENT.md` (how to build an app), `AGENT.md` (import rules),
`.agent/cleaner/` (structure rules and `check-deps.ts`).

**Open (audit of 12-30, part may be fixed since).** Some readers still go to disk; `batiments-posables`
configs duplicate engine data; old unused archive files.

Rules: `../behavior/configs.md`.
