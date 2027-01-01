# notebook : le carnet des rapports

Toutes les pages HTML faites pour le propriétaire, un dossier par sujet. La marche à suivre : [skill.md](skill.md).

| Fichier | Rôle |
|---|---|
| `build.ts` | **écrit** `index.html`, la dernière page de chaque sorte (1 s) ; range les plus anciennes dans `archive/` |
| `page.ts` | les briques communes des rapports : style, page, tableaux, tuiles, barres, Markdown, `publish` |
| `reports.json` | la liste des rapports, avec leur fiche et leur script |
| `skill.md` | la fiche : mettre à jour le carnet, ajouter un rapport |
