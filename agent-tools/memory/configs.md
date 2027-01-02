# Configs

- `iso-config/` holds the JSON that game and editors share. Apps never write it directly: writes go through
  the store and pipeline (`libs/server/config`), which cascades config to config and rebuilds images. UIs
  push and listen (`libs/web/configClient.ts`). Why: per-tool handling did not scale (12-16).
- A new tool that makes files from a config adds a server builder (`libs/server/config/builder.ts`,
  `libs/server/*/builders.ts`) and its relation in `libs/engine/config/relations.ts`, never a browser export.
  New consumers declare `dependsOn` in `CONFIG_DOMAINS` (`libs/engine/registry/domains.ts`).
- `iso-config/asset-building-kit/` is generated from the voxel kit folder on save: do not edit by hand.
- A missing-asset warning must come from the tool reading the configs, not from an agent listing them.
- Keep paths in one constants file; check old URLs after a rename.
- Opening an editor must write nothing.
- Editor apps: how to build one `apps/.agent/app-builder/AGENT.md`; structure `.agent/cleaner/`.
- Open (audit of 12-30, part may be fixed): some readers still go to disk; `batiments-posables` configs
  duplicate engine data.
