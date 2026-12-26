"""Writes the layered recipes of the second sound round into iso-config/game-sounds/.
The recipe a file had before is kept in its "before" field (put it back in "recipe" to go back).
Run from the root: python apps/game-iso2/tools/sound-recipes.py"""
import json, os

DIR = "iso-config/game-sounds"

def layer(gen, gain=0, at=0, dec=None, **p):
    out = {"gen": gen, "p": p}
    if gain: out["gain"] = gain
    if at: out["debut"] = at
    if dec is not None: out["dec"] = dec
    return out

def mat(m, freq, ring=1, hard=0.6, gain=0, at=0, broken=0.3):
    return layer("matiere", gain, at, matiere=m, freq=freq, resonne=ring, durete=hard, casse=broken)

def thud(sub, weight, click, body, gain=0, at=0):
    return layer("impact", gain, at, sub=sub, poids=weight, claque=click, corps=body, chute=1.0)

def bits(kind, dens, freq, size, gain=-14, at=0.03, dec=0.08, end=1, spread=1.6):
    return layer("grains", gain, at, dec, genre=kind, densite=dens, freq=freq, taille=size, ecart=spread, finir=end)

def breath(freq, color="rose", kind="bas", gain=-10, at=0, dec=0.06, q=0.8, sweep=0, att=0.002):
    out = layer("bruit", gain, at, dec, couleur=color, type=kind, freq=freq, q=q, balaye=sweep, largeur=0)
    out["att"] = att
    return out

def room(dose=0.14, long=0.6, size=0.45, dark=0.65):
    return [{"fx": "espace", "p": {"dose": dose, "duree": long, "taille": size, "sombre": dark}}]

def write(name, nom, level, dur, layers, fx=None, variants=5, loop=False, rate=None, gain=None):
    path = f"{DIR}/{name}.json"
    old = json.load(open(path, encoding="utf-8")) if os.path.exists(path) else None
    recipe = {"format": 1, "id": name, "nom": nom, "cat": "Jeu 2", "duree": dur, "graine": 11, "couches": layers, "fx": fx or []}
    if loop: recipe["boucle"] = True
    out = {"level": level, "variants": 1 if loop else variants}
    if not loop: out["vary"] = True
    if rate or (old and old.get("rate")): out["rate"] = rate or old["rate"]
    if gain is not None: out["gain"] = gain
    elif old and old.get("gain") is not None: out["gain"] = old["gain"]
    out["recipe"] = recipe
    if old: out["before"] = old.get("before", old["recipe"])
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write("\n")

# ---- gestures: transient (tool) + body (material) + debris + small room ----
write("chop", "Hache dans le tronc", "gesture", 0.55, [
    thud(95, 0.45, 0.7, 700), mat("bois", 170, 1.5, 0.75, 3), mat("bois", 390, 0.8, 0.8, -4, 0.006),
    bits("crepit", 90, 2200, 3, -14, 0.035)], room(0.12, 0.5))
write("pick", "Pioche dans la roche", "gesture", 0.65, [
    thud(80, 0.35, 0.9, 2400, -6), mat("pierre", 560, 1.3, 1, 3), mat("pierre", 1500, 0.9, 0.9, 1, 0.004),
    bits("caillou", 55, 1900, 4, -13, 0.05, 0.16)], room(0.16, 0.8))
write("rockBreak", "La roche cède", "gesture", 1.2, [
    thud(65, 0.8, 1, 1100, 2), mat("pierre", 260, 2.5, 1, 2, broken=0.8), mat("pierre", 700, 1.5, 0.9, -3, 0.07, 0.8),
    bits("caillou", 90, 900, 9, -7, 0.1, 0.35), bits("crepit", 120, 2600, 3, -18, 0.08, 0.3)], room(0.18, 1.0), variants=3)
write("dig", "Pelle dans la terre mouillée", "gesture", 0.6, [
    thud(90, 0.4, 0.25, 500, -4), breath(1200, "rose", "bas", -1, 0, 0.09), breath(1900, "rose", "bande", -6, 0.07, 0.12, sweep=-2),
    bits("caillou", 70, 800, 3, -17, 0.12, 0.15)], room(0.08, 0.4))
write("flint", "Silex taillé", "gesture", 0.45, [
    breath(3400, "blanc", "bande", -4, 0, 0.012), mat("pierre", 1350, 0.9, 1, 1), mat("pierre", 280, 0.6, 0.6, -6),
    bits("caillou", 40, 3200, 2, -18, 0.04, 0.09)], room(0.1, 0.4), rate=32000)
write("pickup", "Ramasser", "gesture", 0.35, [
    breath(1500, "rose", "bande", -6, 0, 0.05, att=0.008), mat("bois", 300, 0.5, 0.25, -5, 0.04), thud(120, 0.1, 0.1, 400, -16, 0.04),
    bits("crepit", 60, 2400, 2, -20, 0.02, 0.06)])

# ---- building: wood, stone, metal, soft ----
def build(name, nom, hits, dur, fx):
    write(name, nom, "gesture", dur, [l for i, at in enumerate((0, 0.2, 0.47)) for l in hits(at, (-3, -5, 0)[i])], fx)

build("buildWood", "Charpente", lambda at, g: [thud(100, 0.4, 0.6, 600, g, at), mat("bois", 210, 1.6, 0.7, g + 2, at),
      bits("crepit", 60, 2000, 3, g - 15, at + 0.03, 0.06)], 1.0, room(0.14, 0.7))
build("buildStone", "Maçonnerie", lambda at, g: [thud(85, 0.55, 0.5, 900, g, at), mat("pierre", 330, 1.1, 0.8, g + 2, at),
      bits("caillou", 60, 1200, 4, g - 14, at + 0.04, 0.08)], 1.05, room(0.16, 0.8))
build("buildMetal", "Rivetage", lambda at, g: [thud(110, 0.35, 0.8, 1200, g, at), mat("metal", 310, 0.8, 0.9, g + 1, at, 0.7),
      mat("metal", 860, 0.35, 0.8, g - 8, at, 0.6)], 1.2, room(0.18, 1.0, 0.55, 0.5))
build("buildSoft", "Terre et torchis", lambda at, g: [thud(90, 0.5, 0.15, 350, g, at), mat("peau", 95, 0.7, 0.3, g - 2, at),
      breath(1100, "brun", "bas", g - 6, at, 0.1)], 0.95, room(0.1, 0.5))

# ---- steps: heel then sole, a little debris ----
def step(name, nom, *layers, dur=0.3):
    write(name, nom, "step", dur, list(layers), room(0.07, 0.3, 0.3, 0.75))

step("stepGrass", "Pas dans l'herbe", thud(100, 0.2, 0.05, 300, -6), breath(2600, "rose", "bande", -6, 0, 0.06, att=0.012),
     breath(3600, "blanc", "bande", -16, 0.08, 0.05, att=0.01), bits("crepit", 80, 2800, 2, -20))
step("stepEarth", "Pas sur la terre", thud(95, 0.3, 0.1, 420), breath(800, "brun", "bas", -5, 0, 0.05),
     breath(1600, "rose", "bande", -14, 0.075, 0.04), bits("caillou", 50, 1500, 2, -20))
step("stepWood", "Pas sur le plancher", thud(110, 0.25, 0.25, 500, -3), mat("bois", 150, 0.9, 0.35),
     mat("bois", 230, 0.6, 0.3, -8, 0.085))
step("stepStone", "Pas sur la pierre", thud(120, 0.2, 0.5, 900, -4), mat("pierre", 650, 0.5, 0.55, -2),
     breath(2400, "blanc", "bande", -18, 0.07, 0.04), bits("caillou", 35, 2600, 2, -22))
step("stepWater", "Pas dans l'eau", thud(90, 0.3, 0.05, 500, -5), breath(1400, "blanc", "bande", -5, 0, 0.12, sweep=-2, att=0.008),
     bits("goutte", 45, 900, 8, -10, 0.05, 0.18), dur=0.45)
step("stepSand", "Pas sur le sable", thud(90, 0.2, 0, 300, -8), breath(3000, "rose", "bande", -5, 0, 0.09, att=0.025),
     bits("crepit", 200, 4000, 1, -18, 0.01, 0.1))
step("stepSnow", "Pas dans la neige", thud(100, 0.25, 0.05, 350, -6), breath(1900, "rose", "bande", -10, 0, 0.08, att=0.02),
     bits("crepit", 260, 1700, 4, -10, 0.02, 0.12, 0, 0.8))

write("treeFall", "L'arbre craque et tombe", "loud", 2.4, [
    mat("bois", 260, 1.4, 1, 0, 0, 0.9), bits("crepit", 45, 1500, 8, -6, 0.05, 0.3, 0),
    breath(1400, "rose", "bande", -8, 0.35, 0.45, sweep=2, att=0.5), thud(55, 1, 0.6, 500, 3, 1.15),
    mat("bois", 110, 2, 0.6, 0, 1.15, 0.7), bits("crepit", 160, 2600, 4, -12, 1.18, 0.35),
], room(0.2, 1.3, 0.6, 0.6), variants=3)
write("demolish", "Démolition", "gesture", 1.3, [
    thud(70, 0.8, 0.7, 700), mat("bois", 190, 1.2, 0.8, 0, 0.02, 0.9), mat("pierre", 360, 1, 0.7, -3, 0.16, 0.8),
    mat("bois", 280, 1, 0.7, -5, 0.3, 0.9), bits("caillou", 80, 1000, 7, -9, 0.1, 0.4), breath(600, "brun", "bas", -10, 0.1, 0.5, att=0.05),
], room(0.17, 1.0))

# ---- the head of the tool, played with chop / pick / dig: what the tier sounds like ----
write("headFlint", "Outil de silex : sec", "gesture", 0.2, [
    breath(2800, "blanc", "bande", 0, 0, 0.01), mat("pierre", 1500, 0.4, 1, -4)], gain=-4, rate=32000)
write("headMetal", "Outil de métal : il sonne", "gesture", 0.8, [
    breath(5000, "blanc", "haut", -10, 0, 0.008), mat("metal", 1180, 0.9, 1, 0, 0, 0.35), mat("metal", 2700, 0.35, 0.9, -10)],
    room(0.14, 0.7, 0.45, 0.45), gain=-5, rate=32000)
write("headPower", "Outil à moteur", "gesture", 0.6, [
    layer("moteur", 0, 0, regime=68, corps=620, charge=0.9, usure=0.45, siffle=0.3), breath(1800, "rose", "bande", -6, 0, 0.25),
    bits("caillou", 110, 2200, 3, -10, 0.02, 0.3, 0)], gain=-1)

# ---- ambience loops: lengths that do not align ----
write("leaves", "Feuillage", "ambient", 7.3, [
    layer("vent", -2, force=0.25, rafales=0.8, couleur=2400, aigu=0.7), bits("crepit", 35, 3200, 2, -16, 0, None, 0)], loop=True)
write("insects", "Insectes du jour", "ambient", 8.6, [
    breath(4600, "blanc", "bande", -10, 0, None, q=14, att=0.3), breath(3100, "blanc", "bande", -16, 0, None, q=18, att=0.3)],
    [{"fx": "tremble", "p": {"vitesse": 17, "force": 0.7}}], loop=True, rate=32000, gain=-6)
write("village", "Voix du village, au loin", "ambient", 12.4, [
    layer("gorge", -4, 0.4, 0.5, freq=150, voyelle="a", vers="o", taille=1, souffle=0.4, rauque=0.15, glisse=-3),
    layer("gorge", -8, 2.9, 0.4, freq=210, voyelle="e", vers="a", taille=1.1, souffle=0.4, rauque=0.1, glisse=2),
    layer("gorge", -6, 4.1, 0.55, freq=120, voyelle="o", vers="u", taille=0.95, souffle=0.4, rauque=0.2, glisse=-2),
    layer("gorge", -9, 7.3, 0.35, freq=255, voyelle="a", vers="e", taille=1.2, souffle=0.4, rauque=0.1, glisse=3),
    layer("gorge", -7, 9.6, 0.5, freq=170, voyelle="u", vers="a", taille=1, souffle=0.4, rauque=0.15, glisse=-4),
    mat("bois", 240, 0.6, 0.5, -12, 6.2), mat("bois", 240, 0.6, 0.5, -13, 6.75),
], [{"fx": "filtre", "p": {"type": "bas", "freq": 1500, "q": 0.7}}, *room(0.45, 1.8, 0.8, 0.6)], loop=True)
write("owl", "La chouette", "ambient", 2.2, [
    layer("gorge", 0, 0, 0.3, freq=390, voyelle="u", vers="u", taille=0.9, souffle=0.25, rauque=0, glisse=-1),
    layer("gorge", -2, 0.75, 0.6, freq=370, voyelle="u", vers="u", taille=0.9, souffle=0.25, rauque=0, glisse=-3),
], room(0.4, 2.0, 0.8, 0.5), variants=2, gain=-3)
write("crow", "Un corbeau au loin", "ambient", 1.2, [
    layer("gorge", 0, 0, 0.12, freq=520, voyelle="a", vers="e", taille=0.5, souffle=0.3, rauque=0.8, glisse=-4),
    layer("gorge", -3, 0.34, 0.12, freq=500, voyelle="a", vers="e", taille=0.5, souffle=0.3, rauque=0.8, glisse=-5),
], room(0.4, 1.6, 0.8, 0.45), variants=3, gain=-4)
write("gull", "Une mouette", "ambient", 1.4, [
    layer("gorge", 0, 0, 0.2, freq=900, voyelle="i", vers="a", taille=0.45, souffle=0.15, rauque=0.35, glisse=-7),
    layer("gorge", -4, 0.42, 0.2, freq=860, voyelle="i", vers="a", taille=0.45, souffle=0.15, rauque=0.35, glisse=-8),
], room(0.3, 1.4, 0.7, 0.4), variants=3, gain=-5, rate=32000)
write("animal", "Une bête du troupeau", "ambient", 1.4, [
    layer("gorge", 0, 0, 0.4, freq=135, voyelle="o", vers="a", taille=0.6, souffle=0.2, rauque=0.45, glisse=-4),
], room(0.35, 1.5, 0.8, 0.6), variants=3, gain=-3)

# ---- boats ----
write("hull", "L'eau contre la coque", "ambient", 6.9, [
    breath(420, "brun", "bas", -4, 0, None, att=0.2), bits("goutte", 7, 520, 14, -6, 0, None, 0), bits("goutte", 3, 240, 30, -9, 0, None, 0)],
    room(0.12, 0.6), loop=True)
write("sail", "La toile et les cordages", "ambient", 9.1, [
    layer("vent", -6, force=0.5, rafales=0.9, couleur=500, aigu=0.3),
    breath(900, "rose", "bande", -6, 1.7, 0.12, att=0.03), breath(800, "rose", "bande", -9, 2.0, 0.1, att=0.02),
    breath(1000, "rose", "bande", -8, 6.1, 0.14, att=0.04), mat("bois", 130, 2, 0.2, -12, 4.4, 0.8)], loop=True)
write("paddle", "La roue à aubes", "machine", 4.0, [
    *[breath(900, "rose", "bande", -3, i * 0.5, 0.16, att=0.06, sweep=-1) for i in range(8)],
    *[thud(70, 0.35, 0, 250, -8, i * 0.5 + 0.03) for i in range(8)], bits("goutte", 30, 800, 9, -13, 0, None, 0)],
    room(0.14, 0.8), loop=True)
write("boatEngine", "Le moteur du bateau", "machine", 3.2, [
    layer("moteur", 0, regime=23, corps=170, charge=0.6, usure=0.3, siffle=0.05), breath(600, "brun", "bas", -10, 0, None, att=0.2)],
    loop=True)
