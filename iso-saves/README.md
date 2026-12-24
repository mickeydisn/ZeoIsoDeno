# Saved games

The saved games of Iso game 2 (`iso2/`) and Iso game (`iso1/`), kept in Git, one file each.

- Written only when asked, from Game World (the games keep their saves in the browser), through the server
  (`/api/saves`, `libs/server/saves/`). Nothing is committed by itself.
- `kind`: `named` changes only when written again; `auto` comes from an earlier version that copied games here.
- `name` is what the menus show, `id` is what links a browser to its file, `content` is the game's save.
- A file that cannot be read (a merge conflict) is listed as broken and never written over.
- Commit the files you want to keep; a deleted save can be brought back with Git.
