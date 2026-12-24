# Saved games

The saved games of Iso game 2 (`iso2/`) and Iso game (`iso1/`), kept in Git, one file each.

- Written by the server (`/api/saves`, `libs/server/saves/`): the Iso 2 page copies its save here while you
  play, and the saves panel (`libs/web/saves/`) renames, duplicates, imports, plays and deletes them.
- `kind`: `auto` follows a game while it is played (one per land or world); `named` is a snapshot made with
  "Save as": it changes only when saved again under that name. Loading a save never changes its file.
- `name` is what the menus show, `id` is what links a browser to its file, `content` is the game's save.
- A file that cannot be read (a merge conflict) is listed as broken and never written over.
- Commit the files you want to keep; a deleted save can be brought back with Git.
