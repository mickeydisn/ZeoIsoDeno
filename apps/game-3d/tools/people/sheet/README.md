# Painted people: what a new one needs

The heroic man is made from two pictures and one markup of pixel numbers (`heroic.json`). **A new trade needs no number
placed by hand as long as its pictures are the heroic ones repainted in place.**

    python -E -P build.py <folder of the new pictures> --name smith --sheet check.png

writes `iso-config/3d-people/smith.bin/.json/.webp`. Same body, same joints, same gestures; only the paint changes.

## The layout the painter (Gemini) must keep

Give him the two heroic pictures and ask him to **repaint over them without moving any outline**.

`1-rotation.png`, 1344 x 756, plain flat grey ground, no shadow, no text:

| View | Column of its middle | Columns it stays within |
|---|---|---|
| front | 223 | 34 to 413 |
| left profile (facing left of the picture) | 540 | 462 to 607 |
| back | 841 | 652 to 1030 |
| right profile (facing right) | 1147 | 1080 to 1226 |

In all four: top of the hair on row 88, soles on row 681, the same A pose, seen straight on (no perspective).

`2-tete-details.png`, 1344 x 756, same grey:

- top row, left to right: head from the front (middle column 206), profile facing left (tip of the nose on column 396),
  back (middle column 820), from above (middle column 1132); hair from row 68, chin on row 350;
- bottom row: the tool (today the axe only: haft upright on column 166 from row 438 to 715, head in rows 432 to 540),
  the closed fist (columns 325 to 500, rows 465 to 697); the rest of the row is only reference.

`check.png` shows the painting beside the mesh and prints the overlap of the silhouettes: under 90 % the pictures have
moved and the paint will slide.

## What a repaint can change, and what it cannot yet

| Can (paint only) | Cannot yet (needs a shape in the tool) |
|---|---|
| clothes, their colours and patterns, apron drawn flat on the tunic | a hat, an apron standing away from the body |
| hair colour, beard colour, face features within the same outline | another hair cut or beard outline, a beardless face |
| the look of the axe within its outline | another tool (the pick, the hammer: the old plain ones are held) |

Each of the right column is one more small module beside `axe.py` (a shape, and the view that paints it).
