---
name: update-picture-archive
description: Use to bring the local picture archive (agent-tools/picture-archive/) up to date with the pictures of the Claude sessions, sort them and rebuild the manifest and the page.
---
# Update the picture archive

## When to use / not
- The owner asks to update, sort or complete the archive ("remonte les images", "mets à jour l'archive").
- The archive is for game screenshots, version comparisons and trial boards, not for generated images (assets in `img/`).
- Not to draw a picture: [make-pictures](make-pictures.md).

## Command (from the root, about 1 min 15, needs Pillow)
`nice -n 15 python3 agent-tools/pictures/archivePictures.py`

It only adds: pictures already there are recognised by their pixels, so it can be run again at any time.

## Reads and writes
- Reads this project's Claude conversations (`~/.claude/projects/<project>/`, pictures and `tool-results/`), its
  temporary folders in `/private/tmp/claude-<uid>/`, and the repo pictures the conversations mention.
- Writes `agent-tools/picture-archive/` (git-ignored, never committed): `<subject>/<date>_<time>_<name>.<ext>`,
  `manifest.json`, `index.html` (the page to open).
- Pictures of `documents/` and `agent-tools/` are listed in the page, not copied. Stops at 2 GB.
- Temporary folders get cleared: run it before a restart if recent pictures matter.

## Never
- Never read `manifest.json` or `index.html` in full (hundreds of KB), never open the pictures one by one.
  Use a short script that prints counts, names and captions.

## Check, in one short script
1. Before: copy `manifest.json` to the scratchpad. After: no key lost, `added` equals the new entries.
2. List the new entries only, grouped by `session`, `subject`, `slug`, and see if a group is in the wrong folder.

## Sorting
- The subject comes from the file name, then the step, the agent task, the session title: first match in `SUBJECTS`.
- A whole session about one subject goes in `SESSION_SUBJECTS` (its title decides alone).
- A changed rule only applies to new pictures. To move old ones: move the file **and** change `src` and `subject`
  in the manifest, then run the command again to rebuild the page.
- To leave a picture out for good: delete the file and add its `key` to `excluded.txt`. Only if the owner asks.

## Hand back
Number added, total and size, new pictures by subject, what was moved. Page: `agent-tools/picture-archive/index.html`.
