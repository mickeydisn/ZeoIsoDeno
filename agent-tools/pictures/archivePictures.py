#!/usr/bin/env python3
"""Local picture archive of the project, in agent-tools/picture-archive/ (git-ignored).

Reads this project's Claude conversations (base64 pictures, tool-results), its temporary
folders and the pictures of the repo that the conversations mention. Re-runnable: only new
pictures are added. Writes <subject>/<date>_<time>_<name>.<ext>, manifest.json, index.html.
To leave a picture out for good: delete it and add its key (manifest "key") to excluded.txt.
"""
import base64, glob, hashlib, io, json, os, re, subprocess, sys, time, unicodedata
from datetime import datetime
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
REPO = os.path.realpath(os.path.join(os.path.dirname(__file__), '../..'))
OUT = os.path.join(REPO, 'agent-tools/picture-archive')
SESSIONS = os.path.expanduser('~/.claude/projects/' + re.sub(r'[^A-Za-z0-9]', '-', REPO))
TMP = f'/private/tmp/claude-{os.getuid()}'
MIN_SIDE, MAX_BYTES, SERIES_GAP = 64, 2 * 1024 ** 3, 300
EXT = r'\.(?:png|jpe?g|webp|gif)'
PATH_RX = re.compile(r'(?:' + re.escape(REPO) + r'|(?:/private)?/tmp)/[\w./@-]+' + EXT, re.I)
URI_RX = re.compile(r'data:image/[a-z+]+;base64,([A-Za-z0-9+/=]{2000,})')
MAGIC = ('iVBOR', '/9j/', 'UklGR', 'R0lGO')
LISTED = ('documents', 'agent-tools')  # listed in the page, never copied

# First match wins; tried on the file name, then the step, the agent task, the session title.
SUBJECTS = [
    ('monorail', 'Monorail', r'mono|rails?\b|gare|train|station|nacelle|galler'),
    ('donjons-avant-postes', 'Donjons et avant-postes', r'dungeon|donjon|\bar[eè]n[ae]|outpost|avant.?poste|barrow|crypt|necropol|foundry|fonderie'),
    ('monuments', 'Monuments', r'monument|pyramid|ziggur|obelis|cathedr|temple'),
    ('lumiere-nuit', 'Lumière et nuit', r'night|nuit|light|lumi|shadow|ombre|lamp|dusk|soir'),
    ('interface', 'Interface', r'\bui|panel|panneau|menu|window|fen[eê]tre|button|bouton|interface|hud\b|editor|[eé]diteur|screen|mobile|savoir|research|recherche|inventory|compos|demo'),
    ('marche-vitesse', 'Marche et vitesse', r'walk|march|\blag|speed|vitesse|fps|perso|character|anim|perf|heat|bonhomme|gemini'),
    ('kits-batiments', 'Kits de bâtiments', r'kit|house|maison|home|building|b[aâ]timent|atelier|workshop|roof|toit|hall|farm|ferme|barn|grange|store|observat|block|bloc|shape|forme|voxel'),
    ('cartes-terrain', 'Cartes et terrain', r'map|carte|terrain|\bland|river|rivi|water|biome|relief|height|hauteur|pente|slope|road|route|chemin|path|bridge|pont|canal|sea|mer\b'),
    ('pixel-art', 'Pixel art et icônes', r'pixel|sprite|asset|banana|tree|arbre|plant|item|icon|texture|palette|tile|sheet'),
    ('ville-ages', 'Ville et âges', r'city|ville|\bage|quarter|quartier|district|village|hamlet|hameau|town|mayor|maire|partie|game|jeu'),
    ('autres', 'Autres', r''),
]
# Session title that decides alone, before the names: a session about one subject only.
SESSION_SUBJECTS = [('donjons-avant-postes', r'\bar[eè]nes?\b')]
GENERIC = re.compile(r'^(?:[a-z]{1,3}\d*|\d+|out|img|image|shot|sheet|board|montage|zoom|crop|view|test|try|all|page|screen|screenshot|capture|after|before|compare|result)(?:-?\d+)*$')


def slug(text, n=40):
    text = unicodedata.normalize('NFKD', text or '').encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', text).strip('-')[:n].strip('-')


def stamp(ts):
    return datetime.fromisoformat(ts.replace('Z', '+00:00')).astimezone().timestamp() if ts else None


found = {}  # hash of the bytes -> earliest occurrence
titles, mentioned, stats = {}, {}, {'thumbnails': 0, 'unreadable': 0}


def offer(data, when, **info):
    h = hashlib.sha256(data).hexdigest()[:16]
    old = found.get(h)
    if old:
        if not old['name'] and info.get('name'): old.update({k: v for k, v in info.items() if v})
        if when and when < old['when']: old['when'] = when
        return
    found[h] = {'when': when or time.time(), 'data': data, 'name': '', 'step': '', 'session': '', 'task': '', **info}


def b64(text, when, **info):
    try: offer(base64.b64decode(text), when, **info)
    except ValueError: stats['unreadable'] += 1


def scan_line(line, ctx):
    has_picture = any(m in line for m in MAGIC)
    paths = PATH_RX.findall(line) if re.search(EXT, line, re.I) else []
    if not (has_picture or paths or '"tool_use"' in line or '-title"' in line): return
    try: entry = json.loads(line)
    except ValueError: return
    sid = entry.get('sessionId') or ctx['session']
    kind = entry.get('type')
    if kind == 'custom-title': titles[sid] = (2, entry.get('customTitle', ''))
    elif kind == 'ai-title' and titles.get(sid, (0,))[0] < 2: titles[sid] = (1, entry.get('aiTitle', ''))
    when = stamp(entry.get('timestamp')) or ctx['when']
    ctx['when'] = when
    for p in paths:
        if when and (p not in mentioned or when < mentioned[p][0]): mentioned[p] = (when, sid, ctx['task'], ctx['step'])
    message = entry.get('message')
    content = message.get('content') if isinstance(message, dict) else None
    for block in content if isinstance(content, list) else []:
        if isinstance(block, dict) and block.get('type') == 'tool_use':
            inp = block.get('input') or {}
            ctx['tools'][block.get('id')] = inp
            if block.get('name') == 'Bash' and inp.get('description'): ctx['step'] = inp['description']
    if not has_picture: return

    def walk(o, tool_id):
        if isinstance(o, dict):
            tool_id = o.get('tool_use_id') or tool_id
            src = o.get('source') if o.get('type') == 'image' else None
            if isinstance(src, dict) and src.get('type') == 'base64':
                emit(src.get('data', ''), tool_id); return
            for k, v in o.items():
                if k in ('base64', 'data') and isinstance(v, str) and len(v) > 2000 and v.startswith(MAGIC): emit(v, tool_id)
                else: walk(v, tool_id)
        elif isinstance(o, list):
            for v in o: walk(v, tool_id)
        elif isinstance(o, str) and ';base64,' in o:
            for m in URI_RX.findall(o): emit(m, tool_id)

    def emit(data, tool_id):
        inp = ctx['tools'].get(tool_id, {})
        name = os.path.basename(str(inp.get('file_path') or ''))
        b64(data, when, name=name, step=inp.get('description') or (ctx['step'] if name else ''), session=sid, task=ctx['task'])

    walk(entry, None)


def scan_conversations():
    files = sorted(glob.glob(SESSIONS + '/**/*.jsonl', recursive=True), key=os.path.getmtime)
    for i, f in enumerate(files, 1):
        if i % 50 == 0: print(f'  conversations {i}/{len(files)}', flush=True)
        rel = os.path.relpath(f, SESSIONS).split(os.sep)
        ctx = {'session': rel[0].removesuffix('.jsonl'), 'when': None, 'tools': {}, 'step': '', 'task': ''}
        meta = f.removesuffix('.jsonl') + '.meta.json'
        if os.path.exists(meta):
            try: ctx['task'] = json.load(open(meta)).get('description', '')
            except ValueError: pass
        with open(f, errors='replace') as lines:
            for line in lines: scan_line(line, ctx)


def scan_files():
    """Tool results, temporary folders of this project, repo pictures the conversations mention."""
    picture = re.compile(EXT + '$', re.I)
    loose = [p for p in glob.glob(SESSIONS + '/*/tool-results/*') if picture.search(p)]
    ids = {os.path.basename(p) for p in glob.glob(SESSIONS + '/*') if os.path.isdir(p)}
    ids |= {os.path.basename(p)[:-6] for p in glob.glob(SESSIONS + '/*.jsonl')}
    for root, _, names in os.walk(TMP):
        # short scratchpads "s/<n>" are shared by projects: only the files a conversation mentions
        if not root.startswith(f'{TMP}/{os.path.basename(SESSIONS)}') and not ids & set(root.split(os.sep)): continue
        loose += [os.path.join(root, n) for n in names if picture.search(n)]
    for p, _ in mentioned.items():
        real = os.path.realpath(p)
        inside = real.startswith(REPO + os.sep) or real.startswith('/private/tmp/')
        if inside and os.path.isfile(real) and not real.startswith(tuple(f'{REPO}/{d}/' for d in LISTED)): loose.append(p)
    for p in loose:
        if not os.path.isfile(p): continue
        when, sid, task, step = mentioned.get(p, (os.path.getmtime(p), '', '', ''))
        if '/tool-results/' in p: sid = p.split('/tool-results/')[0].rsplit('/', 1)[1]
        name = '' if '/tool-results/' in p else os.path.basename(p)
        offer(open(p, 'rb').read(), when, name=name, step=step, session=sid, task=task)


def classify(*texts):
    for text in texts:
        low = re.sub(r'[_\-./]+', ' ', (text or '').lower())
        for folder, _, rx in SUBJECTS:
            if rx and re.search(rx, low): return folder
    return 'autres'


def subject_of(title, *texts):
    low = unicodedata.normalize('NFC', title or '').lower()
    return next((folder for folder, rx in SESSION_SUBJECTS if re.search(rx, low)), None) or classify(*texts, title)


def open_picture(data):
    """(width, height, extension, key of the pixels) or None."""
    try:
        with Image.open(io.BytesIO(data)) as im:
            fmt, size = im.format.lower(), im.size
            animated = getattr(im, 'is_animated', False)
            pixels = data if animated else repr(size).encode() + im.convert('RGBA').tobytes()
    except Exception:
        return None
    return size[0], size[1], {'jpeg': 'jpg'}.get(fmt, fmt), hashlib.sha256(pixels).hexdigest()[:16]


def listed_pictures():
    """Pictures of documents/ and agent-tools/: path only, dated by their first commit."""
    log = subprocess.run(['git', '-C', REPO, 'log', '--diff-filter=A', '--name-only', '--format=@%at', '--', *LISTED],
                         capture_output=True, text=True).stdout
    added, at = {}, None
    for line in log.splitlines():
        if line.startswith('@'): at = float(line[1:])
        elif line: added[line] = at
    out = []
    for top in LISTED:
        for root, dirs, names in os.walk(os.path.join(REPO, top)):
            dirs[:] = [d for d in dirs if d not in ('picture-archive', 'icones', 'node_modules')]
            for n in names:
                if not re.search(EXT + '$', n, re.I): continue
                p = os.path.join(root, n)
                try:
                    with Image.open(p) as im: w, h = im.size
                except Exception: continue
                if max(w, h) < MIN_SIDE: continue
                rel = os.path.relpath(p, REPO)
                out.append({'src': '../../' + rel, 'when': added.get(rel) or os.path.getmtime(p), 'name': n,
                            'subject': classify(n, os.path.dirname(rel)), 'slug': slug(os.path.splitext(n)[0]),
                            'caption': rel, 'session': 'dépôt : ' + top})
    return out


def add_new(manifest, excluded):
    known = {e['key'] for e in manifest} | excluded
    used = sum(e['bytes'] for e in manifest)
    added = 0
    for p in sorted(found.values(), key=lambda p: p['when']):
        info = open_picture(p['data'])
        if not info: stats['unreadable'] += 1; continue
        w, h, ext, key = info
        if max(w, h) < MIN_SIDE: stats['thumbnails'] += 1; continue
        if key in known: continue
        known.add(key)
        title = titles.get(p['session'], (0, ''))[1]
        stem = slug(os.path.splitext(p['name'])[0])
        name = stem if stem and not GENERIC.match(stem) else (slug(p['step']) or slug(p['task']) or slug(title) or stem or 'capture')
        subject = subject_of(title, stem, p['step'], p['task'])
        base = f"{datetime.fromtimestamp(p['when']):%Y-%m-%d_%H%M}_{name}"
        rel, n = f'{subject}/{base}.{ext}', 1
        while os.path.exists(os.path.join(OUT, rel)): n += 1; rel = f'{subject}/{base}_{n}.{ext}'
        used += len(p['data'])
        if used > MAX_BYTES: print('STOP: the archive would pass 2 GB'); break
        os.makedirs(os.path.join(OUT, subject), exist_ok=True)
        with open(os.path.join(OUT, rel), 'wb') as f: f.write(p['data'])
        caption = ' — '.join(x for x in (p['name'], p['step'] or p['task']) if x)
        manifest.append({'key': key, 'src': rel, 'when': p['when'], 'name': p['name'], 'subject': subject, 'slug': name,
                         'caption': caption, 'session': title or p['session'][:8], 'bytes': len(p['data'])})
        added += 1
    return added


PAGE = r'''<!doctype html><html lang="fr"><meta charset="utf-8"><title>Archive d'images</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
body{margin:0;background:#1b1d21;color:#e6e6e6;font:14px system-ui,sans-serif}
header{position:sticky;top:0;background:#24272c;padding:10px 16px;z-index:1}
button{margin:2px;padding:5px 10px;border:1px solid #555;border-radius:4px;background:none;color:inherit;cursor:pointer}
button.on{background:#e6e6e6;color:#111}
main{padding:0 16px 40px}h2{margin:28px 0 8px}h3{margin:14px 0 6px;font-weight:400;color:#aaa}
.row{display:flex;flex-wrap:wrap;gap:10px}
.series{border:1px solid #444;border-radius:6px;padding:6px}
figure{margin:0;width:220px}figure img{width:220px;height:160px;object-fit:contain;background:#000;image-rendering:auto}
figcaption{font-size:12px;color:#bbb;overflow-wrap:anywhere}small{color:#888}
</style>
<header><b>Archive d'images</b> <span id="total"></span><div id="filter"></div></header><main></main>
<script>
const DATA=__DATA__;
const main=document.querySelector('main'),bar=document.getElementById('filter');
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
const date=t=>new Date(t*1000).toLocaleString('fr-FR',{dateStyle:'medium',timeStyle:'short'});
function figure(p){const f=el('figure'),a=el('a'),i=el('img'),c=el('figcaption');
a.href=encodeURI(p.src);a.target='_blank';i.loading='lazy';i.src=a.href;a.append(i);
c.append(el('div',date(p.when)),el('div',p.caption||p.slug),el('small',p.session));f.append(a,c);return f}
function show(only){main.textContent='';
for(const b of bar.children)b.className=b.dataset.k===only?'on':'';
for(const[key,label]of DATA.subjects){if(only&&key!==only)continue;
const list=DATA.pictures.filter(p=>p.subject===key).sort((a,b)=>a.when-b.when);if(!list.length)continue;
main.append(el('h2',label+' ('+list.length+')'));
const groups=[];for(const p of list){const g=groups.findLast(g=>g[0].slug===p.slug);
if(g&&p.when-g.at(-1).when<__GAP__)g.push(p);else groups.push([p])}
const row=el('div','','row');for(const g of groups){
if(g.length===1){row.append(figure(g[0]));continue}
const s=el('div','','series'),r=el('div','','row');s.append(el('h3','Série : '+g[0].slug+' ('+g.length+')'),r);
g.forEach(p=>r.append(figure(p)));row.append(s)}
main.append(row)}}
for(const[k,l]of[['','Tous'],...DATA.subjects]){const b=el('button',l);b.dataset.k=k;b.onclick=()=>show(k);bar.append(b)}
document.getElementById('total').textContent=DATA.pictures.length+' images';
show('');
</script></html>
'''


def write_page(pictures):
    keys = ('src', 'when', 'subject', 'slug', 'caption', 'session')
    data = {'subjects': [[k, label] for k, label, _ in SUBJECTS], 'pictures': [{k: p[k] for k in keys} for p in pictures]}
    with open(os.path.join(OUT, 'index.html'), 'w') as f:
        f.write(PAGE.replace('__GAP__', str(SERIES_GAP)).replace('__DATA__', json.dumps(data, ensure_ascii=False).replace('<', '\\u003c')))


def main():
    if subprocess.run(['git', '-C', REPO, 'check-ignore', '-q', OUT + '/x']).returncode:
        sys.exit('agent-tools/picture-archive/ is not git-ignored: nothing written')
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, 'manifest.json')
    manifest = json.load(open(path)) if os.path.exists(path) else []
    ex = os.path.join(OUT, 'excluded.txt')
    excluded = {l.split()[0] for l in open(ex) if l.strip()} if os.path.exists(ex) else set()
    manifest = [e for e in manifest if e['key'] not in excluded and os.path.exists(os.path.join(OUT, e['src']))]
    scan_conversations(); scan_files()
    added = add_new(manifest, excluded)
    json.dump(manifest, open(path, 'w'), ensure_ascii=False, indent=0)
    listed = listed_pictures()
    write_page(manifest + listed)
    counts = {k: sum(e['subject'] == k for e in manifest) for k, _, _ in SUBJECTS}
    print(f'added {added}, archived {len(manifest)} ({sum(e["bytes"] for e in manifest) / 1e6:.0f} MB), listed {len(listed)}, left out {len(excluded)}')
    if manifest:
        days = sorted(e['when'] for e in manifest)
        print(f'from {datetime.fromtimestamp(days[0]):%Y-%m-%d} to {datetime.fromtimestamp(days[-1]):%Y-%m-%d}')
    print(counts, stats)


if __name__ == '__main__':
    main()
