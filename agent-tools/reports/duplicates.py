#!/usr/bin/env python3
"""Duplicate code: identical function bodies, helpers of one name in many files, cloned blocks of 10 lines. Read only.
Command: python3 agent-tools/reports/duplicates.py [top folders=libs iso-game apps]
Output: three lists on screen, the largest first."""
import os,re,collections,sys
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
TOPS=sys.argv[1:] or ['libs','iso-game','apps']
files=[]
for top in TOPS:
    for r,d,fs in os.walk(os.path.join(ROOT,top)):
        d[:]=[x for x in d if x not in('node_modules','_archive','__archive__','tests','fixtures','essai')]
        for f in fs:
            if f.endswith(('.ts','.js')) and not f.endswith(('_test.ts','.min.js')): files.append(os.path.relpath(os.path.join(r,f),ROOT))
def norm(f):
    s=open(os.path.join(ROOT,f),errors='ignore').read()
    s=re.sub(r'/\*.*?\*/',lambda m:'\n'*m.group(0).count('\n'),s,flags=re.S)
    return [re.sub(r'(^|\s)//.*$','',l).strip() for l in s.split('\n')]
bodies=collections.defaultdict(list); names=collections.defaultdict(list); wins=collections.defaultdict(list)
DEF=re.compile(r'^(?:export\s+)?(?:async\s+)?(?:function\*?\s+([\w$]+)|const\s+([\w$]+)\s*(?::[^=]+)?=\s*(?:async\s*)?(?:\([^)]*\)|[\w$]+)\s*(?::[^=]+)?=>)')
for f in sorted(files):
    L=norm(f)
    raw=open(os.path.join(ROOT,f),errors='ignore').read().split('\n')
    for i,l in enumerate(raw):
        m=DEF.match(l)
        if not m: continue
        d=0;j=i;opened=False
        while j<len(L)-1 and j<i+80:
            d+=sum(L[j].count(c) for c in '({[')-sum(L[j].count(c) for c in ')}]')
            opened=opened or d>0
            if d<=0 and L[j].endswith((';','}')): break
            j+=1
        name=m.group(1) or m.group(2)
        body=' '.join(x for x in L[i:j+1] if x)
        body=re.sub(r'^export\s+','',body)
        anon=re.sub(r'\s+','',re.sub(r'\b'+re.escape(name)+r'\b','_',body))
        if len(anon)>45: bodies[anon].append((f,i+1,name,j-i+1))
        names[name].append((f,i+1,j-i+1))
    K=[(i,x) for i,x in enumerate(L) if x and not x.startswith('import') and x not in('{','}','});','],',')','];','},')]
    for a in range(len(K)-9):
        w='\n'.join(x for _,x in K[a:a+10])
        if len(w)>300: wins[w].append((f,K[a][0]+1))
print('## identical bodies')
g=[v for v in bodies.values() if len({x[0] for x in v})>1]
for v in sorted(g,key=lambda v:-(len(v)-1)*v[0][3]):
    print((len(v)-1)*v[0][3],v[0][2],len(v),'copies',v[0][3],'lines:',' '.join(f'{a}:{b}' for a,b,_,_ in v[:8]))
print('## helper names defined in >=4 files')
for n,v in sorted(names.items(),key=lambda x:-len(x[1])):
    if len({x[0] for x in v})>=4: print(n,len(v),' '.join(f'{a}:{b}' for a,b,_ in v[:6]))
print('## cloned 10-line windows, by file pair')
pair=collections.defaultdict(list)
for v in wins.values():
    fsx=sorted({x[0] for x in v})
    if len(fsx)>1:
        pair[(fsx[0],fsx[1])].append(min(x[1] for x in v if x[0]==fsx[0]))
for p,v in sorted(pair.items(),key=lambda x:-len(x[1]))[:80]: print(len(v),p[0],min(v),p[1])
