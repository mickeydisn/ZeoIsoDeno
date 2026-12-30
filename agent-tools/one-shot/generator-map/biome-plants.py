"""Gives each biome of the bois-vallee map its plants (writes items.json).
  python agent-tools/one-shot/generator-map/biome-plants.py <map folder> [--retouche]
(French notes below are kept from the work log.)
Une regle prend 1 case sur 128 (0,78 %) d'une bande de `flore` (bruit lent, 0 a 255) : les densites ci-dessous sont en %."""
import json,re,sys,random
f=sys.argv[1]+'/items.json'; raw=open(f,encoding='utf8').read(); d=json.loads(raw); random.seed(7)
RETOUCHE=len(sys.argv)>2 and sys.argv[2]=='--retouche'   # applique seulement les retouches de fin de fichier a une carte deja faite
# retouches du lot « arbre » : (1) une tache de fleurs bleues (lin) a 36 cases du camp, du cote du camp de la riviere :
# la ou `flore` depasse 212 en plaine autour de (-26,-25), a 20 % ;
# (2) le cuivre pousse aussi dans la foret de pins (-6), un peu plus rare (0,10 au lieu de 0,15) pour rester plus rare que le fer ;
# (3) un premier filon de cuivre garanti en (-100,190), dans la foret de pins, a 215 cases du camp
COPPER_X,COPPER_Y=-100,190
def regles_lin_camp():
    rnd=random.Random(11); eqs=rnd.sample(range(128),26)
    fl='H285_S90_C100_B100'
    return [{'b':['1'],'l':[0,255],'flore':{'mod':128,'eq':eq,'min':212,'max':256},'key':f"vox_flower_purple{'AB'[i%2]}_{['NE','NW','SE','SW'][i%4]}#{fl}",'cFilter':fl} for i,eq in enumerate(eqs)]
def ligne(i): return '    { "b": %s, "l": [0, 255], "flore": { "mod": %d, "eq": %d, "min": %d, "max": %d }, "key": "%s", "cFilter": "%s" }'%(json.dumps(i['b']),i['flore']['mod'],i['flore']['eq'],i['flore']['min'],i['flore']['max'],i['key'],i['cFilter'])
if RETOUCHE:   # python biome-plants.py <folder> --retouche : le texte de la carte change a peine, une ligne en plus ou en moins
    t=raw
    t=t.replace('"ore": "vox_ore_copper", "b": ["2"], "weight": 3, "chance": 0.15,','"ore": "vox_ore_copper", "b": ["2", "-6"], "weight": 3, "chance": 0.1,')
    if '"x": %d, "y": %d, "r": 5'%(COPPER_X,COPPER_Y) not in t:
        t=t.replace('{ "ore": "vox_ore_iron", "x": 72, "y": 104, "r": 6 }','{ "ore": "vox_ore_iron", "x": 72, "y": 104, "r": 6 },\n      { "ore": "vox_ore_copper", "x": %d, "y": %d, "r": 5 }'%(COPPER_X,COPPER_Y))
    if '"min": 212, "max": 256' not in t:
        t=t.replace('\n  ],\n  "deposits"',',\n'+',\n'.join(ligne(i) for i in regles_lin_camp())+'\n  ],\n  "deposits"')
    open(f,'w',encoding='utf8',newline='\n').write(t); print('retouches faites'); sys.exit()
# filons de depart : le point du biome le plus proche du camp, a 9 cases (argile) ou 15 cases (fer) de tout autre biome
CLAY_X,CLAY_Y,IRON_X,IRON_Y=-27,-128,72,104
nom=lambda k: re.sub(r'_(NE|NW|SE|SW)(#.*)?$','',k)
filtres={}
for i in d['items']:
    if set(i['b'])&{'1','-2','2','mont1','mountL','river'}: filtres.setdefault(nom(i['key']),[]).append(i['cFilter'])
FEUILLUS={'vox_tree_broad':7,'vox_tree_oak':6,'vox_tree_broadB':5,'vox_tree_birch':4,'vox_tree_detailed':4,'vox_tree_default':2,'vox_tree_small':3}
MIXTE={'vox_tree_pineTallB':9,'vox_tree_pineTallD':7,'vox_tree_pineSmallA':5,'vox_tree_birch':5,'vox_tree_broad':3}
FLEURS={'vox_flower_yellowA':1,'vox_flower_redB':1}   # fleurs jaunes et rouges : partout
LIN={'vox_flower_purpleA':1,'vox_flower_purpleB':.8}   # fleurs violettes = le lin : seulement en prairie (-2)
HERBE={'vox_grass':1,'vox_grass_large':1,'vox_grass_leafs':.5,'vox_grass_leafsLarge':.5}
def k(t,total):
    s=sum(t.values()); return {a:v*total/s for a,v in t.items()}
def m(*l):
    o={}
    for t in l:
        for a,v in t.items(): o[a]=o.get(a,0)+v
    return o
SOUS={'vox_tree_fern':10,'vox_tree_bushRound':3,'vox_tree_bushRoundB':2.5,'vox_mushroom_redGroup':2,'vox_rockSmall':.8}
CLAIR={'vox_tree_fern':5,'vox_tree_bushRound':3,'vox_rockSmall':.8}
SOUS_PINS={a:v for a,v in SOUS.items() if 'rock' not in a}      # forêt de pins : ni rocher ni pierre
CLAIR_PINS={a:v for a,v in CLAIR.items() if 'rock' not in a}
PLAINE=m(k(FEUILLUS,1.6),{'vox_tree_bushRound':1.6,'vox_tree_bushRoundB':.8,'vox_tree_fern':1.6,'vox_rockSmall':.8},k(HERBE,22),k(FLEURS,3))
ROCHERS=m({'vox_rocks':6,'vox_rockLarge':4,'vox_rockSmall':4,'vox_tree_bushRound':1.6},k(HERBE,14))
def sol(m,force,densite):  # une couche de minerai au sol : force '' (centre), '_mid', '_low' (bord)
    return {f'vox_ore_{m}{force}':densite}
for m_ in ('iron','copper','coal'):
    for f_ in ('','_mid','_low'): filtres[f'vox_ore_{m_}{f_}']=['H0_S100_C100_B100']
B={
 # foret : des arbres partout, une clairiere la ou `flore` est tres bas
 '2':[(0,60,m(k(FEUILLUS,6),CLAIR,k(HERBE,16),k(FLEURS,6))),(60,256,m(k(FEUILLUS,31),SOUS,k(HERBE,6)))],
 '-6':[(0,60,m(k(MIXTE,6),CLAIR_PINS,k(HERBE,14),k(FLEURS,3))),(60,256,m(k(MIXTE,29),SOUS_PINS,k(HERBE,4)))],
 # plaine : de l'herbe, des rochers par endroits, un bosquet la ou `flore` est haut
 '1':[(0,150,PLAINE),(150,158,ROCHERS),(158,168,PLAINE),  # un banc de pierre a l'oree du bois, rive du camp
      (168,256,m(k(FEUILLUS,24),{'vox_tree_bushRound':3,'vox_tree_fern':6},k(HERBE,10)))],
 # prairie : des fleurs par grandes taches, presque pas d'arbres
 '-2':[(0,120,m({'vox_tree_oak':.8,'vox_tree_bushRound':1.6,'vox_rockSmall':.8},k(HERBE,20),k(FLEURS,6.3),k(LIN,5.7))),
       (120,256,m({'vox_tree_birch':.8,'vox_tree_broad':.8,'vox_tree_bushRoundB':2.4},k(HERBE,16),k(FLEURS,12.6),k(LIN,11.4)))],
}
# montagne : gros filons ; ajoutes apres les plantes d'avant, donc lus en premier
MONT=[]
d['items']=[i for i in d['items'] if 'vox_ore_' not in i['key']]
garde=[]
for i in d['items']:
    b=[x for x in i['b'] if x not in B]
    if b: garde.append({**i,'b':b})
def regle_biome(i):  # lin seulement en prairie ; pins seulement en foret de pins ; la montagne n'a plus de pins
    n=nom(i['key']); b=i['b']
    if n.startswith('vox_flower_purple'): b=[x for x in b if x=='-2']
    if n.startswith('vox_tree_pine'):
        if set(b)&{'mont1','mountL'}:
            if hash_(i)%3: return None       # 2 pins sur 3 disparaissent, le 3e devient une fougere
            return {**i,'key':re.sub(r'vox_tree_pine[A-Za-z]*','vox_tree_fern',i['key']).split('#')[0]+'#'+filtres['vox_tree_fern'][0],'cFilter':filtres['vox_tree_fern'][0]}
    return {**i,'b':b} if b else None
hash_=lambda i:i['flore']['eq']
garde=[j for j in (regle_biome(i) for i in garde) if j]
def couche(b,lo,hi,a,p):  # une couche au sol : 1 case sur 4 par regle, 4 regles = tout le sol
    for eq in range(round(p/25)):
        neuf.append({'b':[b],'l':[0,255],'flore':{'mod':4,'eq':eq,'min':lo,'max':hi},'key':f"{a}_{['NE','NW','SE','SW'][eq]}#{filtres[a][0]}",'cFilter':filtres[a][0]})
neuf=[]
for b,bandes in B.items():
    for lo,hi,t in bandes:
        cases=list(range(128)); random.shuffle(cases); reste=0
        for a,p in t.items():
            if a.startswith('vox_ore_'): couche(b,lo,hi,a,p); continue
            reste+=p*1.28; n=int(reste+.5); reste-=n
            for _ in range(n):
                fl=random.choice(filtres[a]); neuf.append({'b':[b],'l':[0,255],'flore':{'mod':128,'eq':cases.pop(),'min':lo,'max':hi},'key':f"{a}_{random.choice(['NE','NW','SE','SW'])}#{fl}",'cFilter':fl})
for lo,hi,t in MONT:
    cases=list(range(128)); random.shuffle(cases)
    for a,p in t.items():
        if a.startswith('vox_ore_'): couche('mont1',lo,hi,a,p); continue
        for _ in range(min(128,int(p*1.28+.5))):
            fl=random.choice(filtres[a]); neuf.append({'b':['mont1'],'l':[0,255],'flore':{'mod':128,'eq':cases.pop(),'min':lo,'max':hi},'key':f"{a}_{random.choice(['NE','NW','SE','SW'])}#{fl}",'cFilter':fl})
ORES=('iron','copper','coal','stone','clay')
for m_ in ORES:
    for f_ in ('','_mid','_low'): neuf.append({'b':[],'l':[0,255],'flore':{'mod':1,'eq':0,'min':0,'max':0},'key':f'vox_ore_{m_}{f_}_NE#H0_S100_C100_B100','cFilter':'H0_S100_C100_B100'})
def sorte(m,b,w,rare,taille,qte,loin=0): return {'ore':'vox_ore_'+m,'b':b,'weight':w,'chance':rare,'size':taille,'amount':qte,'from':loin}  # qte = [pieces par case min, max]
# decisions de Fable : un seul minerai par biome (en plus de la pierre), peu de filons, petits, plus ou moins rares
# chance reelle d'une cellule = part du poids dans le biome x chance : pierre 24 %, charbon et argile 21 %, fer 12 %, cuivre 9 %
d['deposits']={'cell':80,'chance':1,'size':[3,5],'clear':40,'kinds':[
  sorte('stone',['1','-2','2','mont1'],2,.6,[3,5],[40,5000]), sorte('coal',['1'],3,.35,[3.5,6],[150,20000],40), sorte('clay',['-2'],3,.35,[3,5],[80,8000],60),
  sorte('iron',['mont1'],3,.2,[5,8],[500,100000],90), sorte('copper',['2','-6'],3,.1,[4,6],[400,60000],150)],
 # un premier filon garanti de chaque sorte utile a l'age 2, dans son biome ; le cuivre (age 3) a le sien dans la foret de pins, a 215 cases (la foret de feuillus est a 430)
 # argile et fer : le point du biome le plus proche du camp, puis 15 cases vers l'interieur
 'start':[{'ore':'vox_ore_stone','x':-30,'y':16,'r':4},{'ore':'vox_ore_coal','x':42,'y':-14,'r':4},
   {'ore':'vox_ore_clay','x':CLAY_X,'y':CLAY_Y,'r':4},{'ore':'vox_ore_iron','x':IRON_X,'y':IRON_Y,'r':6},
   {'ore':'vox_ore_copper','x':COPPER_X,'y':COPPER_Y,'r':5}]}
# rien ne pousse dans l'eau : une rive nue, avec des roseaux au bord
d['banks']={'river':2.3,'sea':4,'keep':['tree_reed','plant_flatTall']}
neuf+=regles_lin_camp()   # la tache de lin pres du camp : ajoutee en dernier, donc lue en premier
d['items']=garde+neuf
open(f,'w',encoding='utf8',newline='\n').write('{\n  "version": 1,\n  "items": [\n'+',\n'.join('    '+json.dumps(i,ensure_ascii=False) for i in d['items'])+'\n  ],\n  "deposits": '+json.dumps(d['deposits'])+',\n  "banks": '+json.dumps(d['banks'])+'\n}\n')
print(len(garde),'gardees',len(neuf),'neuves')
