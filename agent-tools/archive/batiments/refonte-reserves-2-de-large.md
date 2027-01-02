# Refonte des 12 réserves, 2 de large

Image des exemples : `essai-reserves.png`. Même principe que les 30 kits de métiers (`refonte-kits-2-de-large.md`) : des bâtiments de deux cases de large, droits, en L ou en U, au plus deux sortes par bâtiment. Branchées dans les quartiers de réserves (`essai-quartiers-reserves.png`).

## La règle des réserves
- Une réserve montre ce qu'elle garde : des baies ouvertes pleines des choses de son âge, de grandes portes, des palans, presque pas de fenêtres.
- La pointe est ce qui range ou ce qui est rangé, de plus en plus moderne : panier, caisse et épi, chariot et tonneaux, balance et palan, bras robot et flocon.
- Les murs droits ont toujours leur baie ; une case droite change de marchandises selon son dessin.

| Groupe | Coupe | Réserves |
|---|---|---|
| `cache1` | plancher de rondins, plat, sans mur | réserve (âge 1) |
| `shed2` | basse, planches | réserve (âge 2) |
| `grain2` | haute et raide, deux niveaux | grenier (âge 2) |
| `hall3` | haute halle | halle de bois, grande grange |
| `vault3` | voûte ronde | magasin de pierre |
| `trade4` | trois niveaux et plus sous un toit moyen | halle marchande, grand entrepôt |
| `salt4` | murs bas, toit géant | grenier à sel |
| `deck6` | haut, toit plat, coins ronds | rayonnage automatique, chambre froide |
| `drum6` | halle basse, coins ronds, tours dessus | silos numérotés |

Trois paires peuvent donc partager un bâtiment : halle de bois + grande grange, halle marchande + grand entrepôt, rayonnage + chambre froide. Aucune réserve ne se joint à celle d'un autre âge, ni à un métier.

| Réserve | Âge | Silhouette | Toit | Matière et couleurs | Coin | Pointe | Dans les baies | Groupe |
|---|---|---|---|---|---|---|---|---|
| Réserve | 1 | plate-forme sur pilotis, ouverte partout | plancher de rondins couvert de tas, garde-corps lié | rondins, cordes, peaux | poteau rond lié de cordes, qui dépasse du plancher | hotte géante : bûches, gerbe, peau, racines | bûches, pierres, peaux roulées, fibres, racines | `cache1` |
| Réserve | 2 | hangar bas à étagères | planches grises tenues par des pierres | bois brun, portes jaunes | poteau brun sur sa pierre | caisse géante ouverte | planches, briques, tonneaux, charbon, pots, toiles | `shed2` |
| Grenier | 2 | deux niveaux sur pieds de pierre, pignon à palan | bardeaux gris-bleu, bord doré | planches de chêne, volets jaunes | poteau de chêne sur un pied de pierre | épi de blé géant | blé, sacs, jarres, fromages sous le plancher | `grain2` |
| Halle de bois | 3 | hauts poteaux de chêne, porte à charrettes | tuiles rouges, lucarnes à claire-voie | chêne, pieds de pierre | poteau de chêne épais sur socle de pierre | chariot chargé | poutres, roues, tonneaux, cuivre, bronze | `hall3` |
| Magasin de pierre | 3 | murs épais penchés, grilles, porte de fer | voûte cerclée de fer | pierre grise, fer, laiton | contrefort de pierre penché | cadenas géant | lingots de cuivre et de bronze, coffres | `vault3` |
| Grande grange | 3 | arcs de deux niveaux, contreforts, pignon à palan | tuiles vernissées en losanges | pierre blonde, vert, jaune, rouge | pilier à grosses pierres claires | trois grands tonneaux | sacs, tonneaux, poutres, caisses | `hall3` |
| Halle marchande | 4 | arcades et étage vitré | verre et fer vert | pierre de miel, stores rayés | chaînage de pierre crème | coupole et balance dorée | livres, papier, verre, sable, sel | `trade4` |
| Grenier à sel | 4 | murs bas, pignon blanc à trois rangs de volets | toit géant à rangées de lucarnes | pierre claire, bleu, tuile | chaînage de pierre claire | tas de sel et sa pelle | sel qui déborde des arcs | `salt4` |
| Grand entrepôt | 4 | quatre niveaux de portes de chargement, pignons en gradins | ardoise, lucarnes à palan | brique sombre, pierre ocre, vert | pilier de brique à bagues ocre | portique, palan et caisse | acier, papier, sacs, caisses | `trade4` |
| Rayonnage automatique | 6 | rayons de la rue au toit, ascenseurs de verre | plat, panneaux solaires | ivoire, ocre, verre, boîtes de couleur | tour de verre ronde | bras robot qui porte une boîte | boîtes, monte-charge éclairés | `deck6` |
| Chambre froide | 6 | panneaux de glace, ventilateurs, porte ronde | givre et stalactites | blanc, bleu | coin rond, panneaux de glace | flocon géant | conserves, blocs de glace, boîtes | `deck6` |
| Silos numérotés | 6 | une tour par case sur une halle vitrée | dômes reliés par des tubes | ocre, ivoire, corail, vert | coin rond vitré, la tour au-dessus | entonnoir de cristaux | chariots sous les becs | `drum6` |

## Dans le jeu
- Le « Grand grenier » (`loft`) est supprimé avec sa recherche.
- L'âge 5 reste comme il est ; le quai de fret garde derrière lui les rangées de l'ancien rayonnage.
