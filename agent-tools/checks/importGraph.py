#!/usr/bin/env python3
"""Import graph of the repo: files nobody imports, unused exports, cycles; --unreached: libs files no app reaches. Read only.
Command: python3 agent-tools/checks/importGraph.py [prefix=libs/] [--unreached] [--json=<file>]
Output: the lists on screen; --json writes the whole graph in <file>."""
import os,re,sys,json,collections
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ARGS=[a for a in sys.argv[1:] if not a.startswith('--')]; FLAGS=dict((a.split('=',1)+[''])[:2] for a in sys.argv[1:] if a.startswith('--'))
SKIP={'node_modules','.git','.claude','_archive','__archive__','iso-saves','dist-parties','dist','img'}
CODE=('.ts','.tsx','.js','.mjs')
files=[]; html=[]; text=[]
for r,d,fs in os.walk(ROOT):
    d[:]=[x for x in d if x not in SKIP]
    for f in fs:
        p=os.path.relpath(os.path.join(r,f),ROOT)
        if f.endswith(CODE): files.append(p)
        elif f.endswith('.html'): html.append(p)
        if f.endswith(('.json','.sh','.md','.css')) and not p.startswith('iso-config'): text.append(p)
fs_=set(files)
ALIAS={'@iso-engine/':'libs/engine/','@iso-game/':'iso-game/'}
# extra import maps (deno.json + html importmaps)
for p in html+[t for t in text if t.endswith('deno.json') or t.endswith('importmap.json')]:
    s=open(os.path.join(ROOT,p),errors='ignore').read()
    for k,v in re.findall(r'"(@[\w-]+/)"\s*:\s*"([^"]+)"',s):
        ALIAS.setdefault(k,v.lstrip('../reports/'))
def read(p): return open(os.path.join(ROOT,p),errors='ignore').read()
def strip(s):
    # remove comments, keep strings
    return re.sub(r'("(?:\\.|[^"\\\n])*"|\'(?:\\.|[^\'\\\n])*\'|`(?:\\.|[^`\\])*`)|//[^\n]*|/\*.*?\*/',lambda m:m.group(1) or ' ',s,flags=re.S)
def resolve(src,spec):
    spec=spec.split('?')[0]
    for a,t in ALIAS.items():
        if spec.startswith(a): c=t+spec[len(a):]; break
    else:
        if spec.startswith('.'): c=os.path.normpath(os.path.join(os.path.dirname(src),spec))
        elif spec.startswith('/'):
            c=spec.lstrip('/')
            if c not in fs_:
                suf=[f for f in files if f.endswith('/'+c)]
                if len(suf)==1: c=suf[0]
        else: return None
    for x in (c,c+'.ts',c+'.js',c+'/mod.ts',c+'/index.ts',re.sub(r'\.js$','.ts',c)):
        if x in fs_: return x
    return None
edges=collections.defaultdict(list)  # src -> (dst, names|'*', kind)
def istest(p): return bool(re.search(r"(^|/)tests?/|_test\.(ts|js)$|\.test\.ts$",p))
exports={}; unresolved=[]
IMP=re.compile(r'\b(import|export)\s+(type\s+)?((?:\*(?:\s+as\s+[\w$]+)?|[\w$]+(?:\s*,\s*(?:\{[^{}]*\}|\*\s+as\s+[\w$]+))?|\{[^{}]*\}))\s*from\s*["\']([^"\']+)["\']',re.S)
SIDE=re.compile(r'\bimport\s*["\']([^"\']+)["\']')
DYN=re.compile(r'\bimport\(\s*["\'`]([^"\'`$]+)["\'`]')
STR=re.compile(r'["\'`]((?:\.{1,2}/|/|@iso-|(?:libs|apps|iso-game)/)?[\w@./-]+\.(?:ts|js|mjs|tsx))(?:\?[^"\'`]*)?["\'`]')
def names(clause,isexp):
    out=[]
    if clause.startswith('*'):
        m=re.match(r'\*\s+as\s+([\w$]+)',clause)
        return ('STARAS',m.group(1)) if m and isexp else '*'
    br=re.search(r'\{([^{}]*)\}',clause)
    if br:
        for x in br.group(1).split(','):
            x=x.strip()
            if not x: continue
            x=re.sub(r'^type\s+','',x)
            a=re.split(r'\s+as\s+',x)
            out.append((a[0],a[-1]))
    d=re.match(r'([\w$]+)',clause)
    if d and not clause.startswith('{'): out.append(('default',d.group(1)))
    return out
reex=collections.defaultdict(list)
for p in files:
    s=strip(read(p)); seen=set()
    for m in IMP.finditer(s):
        kw,ty,cl,spec=m.groups(); t=resolve(p,spec)
        if not t:
            if spec.startswith(('.','@iso-')): unresolved.append((p,spec))
            continue
        seen.add(spec); n=names(cl,kw=='export'); kind='type' if ty else 'static'
        if kw=='export':
            reex[p].append((t,n)); edges[p].append((t,'RE',kind))
        else:
            edges[p].append((t,'*' if n=='*' else [a for a,b in n],kind))
    for rx,kind in ((SIDE,'side'),(DYN,'dyn')):
        for m in rx.finditer(s):
            t=resolve(p,m.group(1))
            if t: seen.add(m.group(1)); edges[p].append((t,'*',kind))
    for m in STR.finditer(s):   # entry points, workers, new URL(), bundle lists
        sp=m.group(1)
        if sp in seen: continue
        t=resolve(p,sp) or resolve(p,'../reports/'+sp) if not sp.startswith(('libs/','apps/','iso-game/')) else (sp if sp in fs_ else None)
        if t and t!=p and not p.startswith(('apps/home/','documents/')) and not istest(p): edges[p].append((t,[],'string'))
    ex={}
    for m in re.finditer(r'^\s*export\s+(?:declare\s+)?(?:default\s+)?(?:async\s+)?(?:abstract\s+)?(const|let|var|function\*?|class|interface|type|enum)\s+([\w$]+)',s,re.M):
        ex[m.group(2)]=m.group(1)
    for m in re.finditer(r'\bexport\s*(?:type\s*)?\{([^{}]*)\}(?!\s*from)',s):
        for x in m.group(1).split(','):
            x=re.sub(r'^type\s+','',x.strip())
            if x: ex[re.split(r'\s+as\s+',x)[-1]]='list'
    if re.search(r'^\s*export\s+default\b',s,re.M): ex['default']='default'
    exports[p]=ex
for p in html:
    s=read(p)
    for m in re.finditer(r'(?:src|href)\s*=\s*["\']([^"\']+\.(?:ts|js|mjs))|from\s+["\']([^"\']+)["\']|import\(\s*["\']([^"\']+)["\']|import\s+["\']([^"\']+)["\']',s):
        sp=next(g for g in m.groups() if g)
        t=resolve(p,sp) or resolve(p,'../reports/'+sp)
        if t: edges[p].append((t,'*','html'))
extern=set()  # referenced from json/sh/md
for p in text:
    s=read(p)
    for m in re.finditer(r'[\w./-]+\.(?:ts|js|mjs)\b',s):
        sp=m.group(0)
        t=sp if sp in fs_ else (resolve(p,'../reports/'+sp) if p.endswith(('.json','.sh')) else None)
        if t and not p.endswith('.md'): edges[p].append((t,'*','config'))
def istest(p): return bool(re.search(r'(^|/)tests?/|_test\.(ts|js)$|\.test\.ts$',p))
# export usage, following re-exports
use=collections.defaultdict(lambda: collections.defaultdict(set))  # file->name->importers
def mark(f,n,who,depth=0):
    if depth>12 or who in use[f][n]: return
    use[f][n].add(who)
    for t,cl in reex.get(f,[]):
        if cl=='*': mark(t,n,who,depth+1)
        elif isinstance(cl,tuple):
            if n==cl[1]: mark(t,'*',who,depth+1)
        else:
            for a,b in cl:
                if n==b or n=='*': mark(t,a if n!='*' else a,who,depth+1)
    if n=='*':
        for k in list(exports.get(f,{})): mark(f,k,who,depth+1)
        for t,cl in reex.get(f,[]):
            if cl=='*': mark(t,'*',who,depth+1)
for s,l in list(edges.items()):
    for t,n,k in l:
        if n=='RE': continue
        for x in (['*'] if n=='*' else n): mark(t,x,s)
ins=collections.defaultdict(set)
for s,l in edges.items():
    for t,n,k in l:
        if t!=s: ins[t].add(s)
if '--json' in FLAGS: json.dump({'edges':edges,'exports':exports,'unresolved':unresolved},open(FLAGS['--json'],'w'),default=list)
if __name__=='__main__':
    pre=ARGS[0] if ARGS else 'libs/'
    ex_=('libs/engine/config/','libs/engine/registry/')
    scope=[f for f in sorted(files) if f.startswith(pre) and not f.startswith(ex_)]
    # reachability from non-test roots
    roots={f for f in files+html+text if f=='webServer.ts' or f.endswith(('.html','.json','.sh')) or re.search(r'(^|/)(serve|check|main|cli|worker|mod)\.ts$',f) and f.startswith('apps/') or re.search(r'(^|/)(tools|essai)/',f) or f.startswith('apps/')}
    roots={f for f in roots if not istest(f)}
    def reach(rs):
        st=list(rs); seen=set(st)
        while st:
            x=st.pop()
            for t,n,k in edges.get(x,[]):
                if t not in seen and not istest(t): seen.add(t); st.append(t)
        return seen
    if '--unreached' in FLAGS:
        apps=[f for f in files+html+text if not istest(f) and (f=='webServer.ts' or f.startswith('apps/') and not re.search('/(tools|essai)/',f) or f.startswith('iso-game/') and '/.agent/' not in f and '/tools/' not in f)]
        live=reach(apps)
        print('## libs files NOT reachable from apps (without tools and essai), iso-game and the server')
        for f in scope:
            if not istest(f) and f not in live: print(' ',f,read(f).count('\n'),sorted({i for i,l in edges.items() for t,n,k in l if t==f})[:4])
        print('## reached only by a string')
        for f in scope:
            ks={k for i,l in edges.items() for t,n,k in l if t==f and i!=f}
            if not istest(f) and ks and ks<={'string','config'}: print(' ',f,ks,[i for i,l in edges.items() for t,n,k in l if t==f][:3])
        sys.exit()
    live=reach(roots)
    print('## FILES with no importer at all (non-test)')
    for f in scope:
        if not istest(f) and not ins[f]: print(' ',f)
    print('## FILES imported only by tests (directly)')
    for f in scope:
        if not istest(f) and ins[f] and all(istest(i) for i in ins[f]): print(' ',f,'<-',sorted(ins[f])[:3])
    print('## FILES unreachable from apps (other than the two lists above)')
    for f in scope:
        if not istest(f) and ins[f] and f not in live and not all(istest(i) for i in ins[f]): print(' ',f,'<-',sorted(ins[f])[:3])
    dead=[];own=[];tonly=[]
    for f in scope:
        if istest(f): continue
        s=strip(read(f))
        for n,kind in exports[f].items():
            imps={i for i in use[f].get(n,set()) if i!=f}
            # pass-through barrels do not count as users
            count=len(re.findall(r'(?<![\w$])'+re.escape(n)+r'(?![\w$])',s))
            if not imps:
                (dead if count<=1 else own).append((f,n,kind))
            elif all(istest(i) for i in imps) and count<=1: tonly.append((f,n,kind))
    print('## EXPORTS used by nobody (not even own file):',len(dead))
    for x in dead: print(' ',*x)
    print('## EXPORTS used only by tests:',len(tonly))
    for x in tonly: print(' ',*x)
    print('## EXPORTS used only inside own file (needless export):',len(own))
    c=collections.Counter(f for f,_,_ in own); print(' ',c.most_common(25))
    # cycles (value imports only)
    g={f:{t for t,n,k in edges.get(f,[]) if k in('static','side') or (n=='RE' and k!='type')} for f in files}
    sys.setrecursionlimit(20000)
    idx={};low={};st=[];on=set();cyc=[]
    def sc(v):
        idx[v]=low[v]=len(idx);st.append(v);on.add(v)
        for w in g.get(v,()):
            if w not in idx: sc(w);low[v]=min(low[v],low[w])
            elif w in on: low[v]=min(low[v],idx[w])
        if low[v]==idx[v]:
            c=[]
            while True:
                w=st.pop();on.discard(w);c.append(w)
                if w==v: break
            if len(c)>1: cyc.append(c)
    for f in files:
        if f not in idx: sc(f)
    print('## CYCLES (runtime, type-only imports excluded)')
    for c in cyc:
        if any(x.startswith(pre) for x in c): print(' ',len(c),sorted(c))
    print('## unresolved', [u for u in unresolved if u[0].startswith(pre)][:30])
