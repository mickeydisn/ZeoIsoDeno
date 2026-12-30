"""Assemble la maquette en une seule page : python3 documents/maquette-interface/assembler.py"""
import os
H=os.path.dirname(os.path.abspath(__file__)); read=lambda f:open(os.path.join(H,f),encoding='utf-8').read()
STYLE=['style/theme.css','style/pieces.css','style/ecran.css']
CODE=['pieces/lettres.js','pieces/etat.js','pieces/pieces.js','pieces/jour.js','pieces/autour.js']+[f'panneaux/{n}.js' for n in 'ville batiments savoir sac trains carte barres'.split()]+['pieces/jeu.js']
page=read('page.html')
for mark,text in (('/*STYLE*/','\n'.join(map(read,STYLE))),('/*DATA*/',read('donnees.json')),('/*IMG*/',read('images.json')),('/*CODE*/','\n'.join(map(read,CODE)))):
    assert page.count(mark)==1,mark; page=page.replace(mark,text.replace('</script','<\\/script'))
out=os.path.join(H,'..','maquette-interface.html'); open(out,'w',encoding='utf-8').write(page); print(len(page)//1024,'Ko')
