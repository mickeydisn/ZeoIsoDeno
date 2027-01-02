---
name: update-picture-archive
description: Use to bring the picture archive (agent-tools/notebook/picture-archive/, page index.html) up to date with the pictures, web pages and notes of the Claude sessions, name its boards and rebuild the page. It is the source of a future artbook.
---
# Update the picture archive

Use when:
- The owner asks to update, sort or complete the archive ("remonte les images", "mets à jour l'archive", "l'artbook").
- A job made pictures to test, compare or show something: run it once at the end.
- Not for the pictures the game uses (`img/`), not to draw one: [make-pictures](make-pictures.md).

## Commands (from the root, need Pillow)
1. `python3 agent-tools/pictures/archivePictures.py --status` (1 s, writes nothing): date of the last update, of the last
   picture, sessions changed since. **It says "nothing new": stop here.** Your own session always counts as changed: if it
   is the only one and you made no picture, stop too.
2. `python3 agent-tools/pictures/archivePictures.py`: reads only the conversations, files and pages that changed since
   (`state.json` keeps the size and date of each), adds, sorts, rebuilds the page. A few seconds; a few minutes from nothing.
3. `python3 agent-tools/pictures/archivePictures.py --untitled`: the boards without a title of ours, one JSON line each.
   Name them in `agent-tools/notebook/picture-archive/curated.json`: `{"<id>": {"title": "…", "theme": "…"}}`. Title: French, 3 to
   9 words, what the pictures show, no agent talk. Theme: a key of `THEMES` in the script. Over 60 boards: Haiku agents.
4. `python3 agent-tools/pictures/archivePictures.py --page`: applies the titles (folders and page).

## Kept light: about 500 MB, a story and not a store (owner, 2027-01-01)
Every run of step 2 thins by itself:
- the same picture again (almost the same pixels **and** colours): the latest stays. Colour variants, before/after and the
  pictures of web pages are not repeats and stay;
- a long series of one file name: 4 stay, spread from the first to the last. A board always keeps one picture;
- PNG packed without loss; JPEG and very large ones in high-quality WebP, same size.
What leaves goes to the **Trash** (never deleted outright) and its key to `excluded.txt`, so it does not come back.
Too big (warning over 600 MB): show the heaviest boards to the owner and ask; never empty boards on your own.

## What is a board
One request of the owner, one job of an agent, one web page, or one folder: its pictures together with the texts made at
the same time, which say what, why and how.
- Request, brief of the agent, final report, `.md` notes written during the work (not skills, memory or README).
- Web pages: `.html` of `documents/` and `agent-tools/`, **deleted ones too (read in Git)**, and those of the scratchpads.
  Each section keeps its title, text and pictures; the page is saved in `pages/`.
- Conversation no longer on disk: the job is found in the old captions, the text is what Git recorded in the next hours.

## Files (all in `agent-tools/notebook/picture-archive/`, never in Git)
| Path | Content |
|---|---|
| `index.html`, `data.js` | the page: day by day, by theme or session, boards that open and close, search in the texts |
| `<theme>/<date>_<board>/` | the pictures of a board and its `notes.md` |
| `curated.json` | our titles and themes: written by hand, the script never changes it |
| `manifest.json`, `boards.json`, `state.json` | pictures, texts, what was read and when |
| `excluded.txt` | keys left out for good: repeats (added by the script) and what the owner refused (move the file to the Trash, add its key) |
| `thumbs/`, `pages/` | small pictures, saved web pages |

Code: `agent-tools/pictures/archivePictures.py`, with `sessions.py` (conversations), `pages.py` (web pages) and `page.html`
(the page) in `agent-tools/pictures/archive/`.

## Traps
- Never read the `.json` files, `data.js` or the pictures in full: a short script that prints counts and titles.
- Claude Code deletes old conversations and the scratchpads are cleared: what was not archived by then is lost. Run it often.
- Never move or rename a picture by hand: change the theme or title in `curated.json`, then `--page`.
- A file dropped in the folder by hand is adopted; if its pixels are already archived, the copy is deleted.
- Theme `hors-jeu`: pictures of sessions that are not about the game. Leave them out of an artbook.
- Before changing the script: `cp -cR` the folder to the scratchpad (instant), then compare the keys of `manifest.json`: none lost.

## Hand back
Pictures added, repeats put in the Trash, boards new and named, total and size. Page: `agent-tools/notebook/picture-archive/index.html`.

## The report page
The page is `picture-archive/index.html`; then `deno run --no-lock --allow-read --allow-write agent-tools/notebook/build.ts` renews the
index. No analysis in it: your titles and themes stay in `curated.json`.
Rules of every report (one page, older one archived, the words of the agent in the violet frame): [notebook](../notebook/skill.md).
