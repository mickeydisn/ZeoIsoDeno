#!/usr/bin/env python3
"""Local picture archive of the project, for an artbook: agent-tools/notebook/picture-archive/ (git-ignored), page index.html.

  python3 agent-tools/pictures/archivePictures.py             bring it up to date (only what changed is read again)
  python3 agent-tools/pictures/archivePictures.py --status    last update, last picture, conversations changed since (1 s, writes nothing)
  python3 agent-tools/pictures/archivePictures.py --untitled  the boards without a title of ours, to name in curated.json
  python3 agent-tools/pictures/archivePictures.py --page      only titles, folders and page (after curated.json was changed)

Each run also thins: repeated pictures go to the Trash (the latest stays), the others are packed as WebP.
A board = one request of the owner, one job of an agent, or one web page, with its pictures and its texts.
Writes <theme>/<date>_<board>/ (pictures and notes.md), thumbs/, pages/, manifest.json (pictures), boards.json (texts),
state.json (what was read, and when), index.html and data.js. Reads curated.json (titles and themes) and excluded.txt.
"""
import bisect, collections, glob, hashlib, io, json, os, re, shutil, subprocess, sys, time, unicodedata
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime
from PIL import Image

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from archive import pages, sessions

Image.MAX_IMAGE_PIXELS = None
REPO = os.path.realpath(os.path.join(os.path.dirname(__file__), '../..'))
OUT = os.path.join(REPO, 'agent-tools/notebook/picture-archive')
PROJECT = re.sub(r'[^A-Za-z0-9]', '-', REPO)
PROJECTS = os.path.expanduser('~/.claude/projects/')
TMP = f'/private/tmp/claude-{os.getuid()}'
MIN_SIDE, MAX_BYTES, THUMB, WORKERS = 64, 600e6, 400, 6
HEAVY, QUALITY = 800e3, 86
REPEATS = 4  # pictures kept of a long series of one name, spread from the first to the last
PICTURE = re.compile(sessions.EXT + '$', re.I)
COMMITS = 'enregistré dans Git juste après'
OWN = {'thumbs', 'pages', '.incoming'}
IN_REPO = ('documents', 'agent-tools')  # their pictures are archived even when no conversation names them

# First match wins; tried on the title of the board, the names of its pictures, then the title of the session.
THEMES = [
    ('monorail', 'Monorail', r'mono|rails?\b|gare|train|station|nacelle|galler|m[eé]tro'),
    ('personnages', 'Personnages et monstres', r'monstre|monster|boss|bestiole|character|personnage|bonhomme|rigger|h[eé]ros|hero\b'),
    ('mini-jeux', 'Démo donjon et mini-jeux', r'\bar[eè]n[ae]|mini.?je|taxi|horde|feast|haul|\bfire|demo.?donj|demo.?dungeon'),
    ('donjons-avant-postes', 'Donjons et avant-postes', r'dungeon|donjon|outpost|avant.?poste|poste.? d.[eé]change|barrow|crypt|necropol|foundry|fonderie'),
    ('monuments', 'Monuments', r'monument|pyramid|ziggur|obelis|cathedr|temple'),
    ('lumiere-nuit', 'Lumière, nuit et effets', r'night|nuit|light|lumi|shadow|ombre|lamp|dusk|soir|shader|effet'),
    ('interface', 'Interface', r'\bui\b|panel|panneau|menu|window|fen[eê]tre|button|bouton|interface|hud\b|screen|mobile|savoir|research|recherche|maquette'),
    ('outils', 'Éditeurs et outils', r'editor|[eé]diteur|composer|\bapps?\b|manager|inventory|inventaire|graph'),
    ('marche-vitesse', 'Marche et vitesse', r'walk|march|\blag|speed|vitesse|fps|perso|anim|perf|heat|fluid'),
    ('kits-batiments', 'Bâtiments et quartiers', r'kit|house|maison|home|building|b[aâ]timent|atelier|workshop|roof|toit|hall|farm|ferme|barn|grange|store|observat|block|bloc|shape|forme|voxel|quart|module|aile'),
    ('cartes-terrain', 'Cartes et terrain', r'map|carte|terrain|\bland|river|rivi|water|biome|relief|height|hauteur|pente|slope|road|route|chemin|path|bridge|pont|canal|sea|mer\b'),
    ('pixel-art', 'Pixel art et icônes', r'pixel|sprite|asset|banana|tree|arbre|plant|item|icon|texture|palette|tile|sheet|d[eé]cor'),
    ('ville-ages', 'Ville et âges', r'city|ville|\b[aâ]ge|district|village|hamlet|hameau|town|mayor|maire|partie|game|jeu'),
    ('autres', 'Autres', r''),
    ('hors-jeu', 'Hors du jeu', r'^$'),
]
GENERIC = re.compile(r'^(?:[a-z]{1,3}\d*|\d+|out|img|image|shot|sheet|board|montage|zoom|crop|view|test|try|all|page|screen|screenshot|capture|after|before|compare|result|final)(?:-?\d+)*$')


def slug(text, n=40):
    text = unicodedata.normalize('NFKD', text or '').encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', text).strip('-')[:n].strip('-')


def load(name, default):
    path = os.path.join(OUT, name)
    return json.load(open(path)) if os.path.exists(path) else default


def save(name, value):
    path = os.path.join(OUT, name)
    with open(path + '.new', 'w') as f: json.dump(value, f, ensure_ascii=False, indent=0)
    os.replace(path + '.new', path)


def key_of(data):
    """(width, height, extension, key of the pixels, image) or None."""
    try:
        with Image.open(io.BytesIO(data)) as im:
            fmt, size, animated = im.format.lower(), im.size, getattr(im, 'is_animated', False)
            full = im.convert('RGBA')
    except Exception: return None
    pixels = data if animated else repr(size).encode() + full.tobytes()
    return size[0], size[1], {'jpeg': 'jpg'}.get(fmt, fmt), hashlib.sha256(pixels).hexdigest()[:16], full


def study(path):
    """One picture file: its hash, key, size, look (32 x 32 greys); writes its thumbnail."""
    data = open(path, 'rb').read()
    h, info = hashlib.sha256(data).hexdigest()[:16], key_of(data)
    if not info: return h, None
    w, high, ext, key, full = info
    if max(w, high) < MIN_SIDE: return h, None
    flat = Image.new('RGBA', full.size, (43, 46, 51, 255)); flat.alpha_composite(full); flat = flat.convert('RGB')
    thumb = f'{OUT}/thumbs/{key}.webp'
    if max(w, high) > THUMB and not os.path.exists(thumb):
        small = flat.copy(); small.thumbnail((THUMB, THUMB), Image.LANCZOS); small.save(thumb, quality=82)
    return h, {'key': key, 'w': w, 'h': high, 'ext': ext, 'bytes': len(data), 'look': flat.convert('L').resize((32, 32), Image.BOX).tobytes().hex()}


def pack(path):
    """Writes a picture again as WebP, same size, when that saves 15 %: without loss (pixels checked), or in high quality for a JPEG
    and for what stays over HEAVY. Returns (new path, lossless) or None."""
    data = open(path, 'rb').read()
    was, new = key_of(data), os.path.splitext(path)[0] + '.webp'
    photo = path.endswith('.jpg')
    try:
        with Image.open(io.BytesIO(data)) as im:
            if not was or getattr(im, 'is_animated', False) or im.mode.startswith(('I', 'F')) or max(im.size) > 16383: return None
            full, out, exact = im.convert('RGB' if photo else 'RGBA'), io.BytesIO(), not photo
        if exact:
            full.save(out, 'WEBP', lossless=True, exact=True, quality=60, method=4)
            now = key_of(out.getvalue())
            if not now or now[3] != was[3]: return None
        if photo or out.tell() > HEAVY: out, exact = io.BytesIO(), False; full.save(out, 'WEBP', quality=QUALITY, method=4)
    except (OSError, ValueError): return None
    if out.tell() > len(data) * .85: return None
    n = 1
    while os.path.exists(new): n += 1; new = f'{os.path.splitext(path)[0]}_{n}.webp'
    with open(new, 'wb') as f: f.write(out.getvalue())
    os.utime(new, (os.stat(path).st_mtime,) * 2)
    return new, exact


def colours(path):
    with Image.open(path) as im: return im.convert('RGBA').convert('RGB').resize((32, 32), Image.BOX).tobytes()


def conversations():
    out = []
    for root in [PROJECTS + PROJECT, *glob.glob(PROJECTS + PROJECT + '--claude-worktrees-*')]:
        for f in glob.glob(root + '/**/*.jsonl', recursive=True):
            s = os.stat(f)
            out.append((f, os.path.relpath(f, root).split(os.sep)[0].removesuffix('.jsonl'), [s.st_size, int(s.st_mtime)]))
    return out


def scan(job): return sessions.read_conversation(*job)


class Archive:
    def __init__(self):
        self.pictures = {e['key']: e for e in load('manifest.json', []) if os.path.exists(os.path.join(OUT, e['src']))}
        self.boards, self.state = load('boards.json', {}), load('state.json', {})
        for k in ('files', 'seen', 'looks', 'titles', 'calls', 'pages'): self.state.setdefault(k, {})
        self.curated = load('curated.json', {})
        ex = os.path.join(OUT, 'excluded.txt')
        self.excluded = {l.split()[0] for l in open(ex) if l.strip()} if os.path.exists(ex) else set()
        self.pictures = {k: e for k, e in self.pictures.items() if k not in self.excluded}
        self.added, self.duplicates, self.spare, self.bin = [], 0, [], ''  # spare: files removed once the manifest is written

    def changed(self): return [c for c in conversations() if self.state['files'].get(c[0]) != c[2]]

    def store(self):
        save('manifest.json', sorted(self.pictures.values(), key=lambda e: e['when'])); save('boards.json', self.boards); save('state.json', self.state)

    # --- reading

    def know(self, paths, pool):
        """Studies the picture files; returns {path: hash}."""
        out = {}
        for path, (h, info) in zip(paths, pool.map(study, paths, chunksize=8)):
            out[path] = h
            self.state['seen'][h] = info['key'] if info else ''
            if info:
                self.state['looks'][info['key']] = info['look']
                self.sizes[info['key']] = info
        return out

    def offer(self, path_of_bytes, h, when, name, step, session, board, caption=''):
        key = self.state['seen'].get(h)
        if not key or key in self.excluded: return None
        when = when or time.time()
        e = self.pictures.get(key)
        if e:
            if board and (not e.get('board') or when < e['when'] - 1): e['board'], e['sid'] = board, session
            if when < e['when']: e['when'] = when
            if not e['name'] and name: e['name'] = name
            if caption: e['caption'] = caption
            return key
        if key not in self.sizes or not os.path.exists(path_of_bytes): return None  # left the archive earlier
        info, stem = self.sizes[key], slug(os.path.splitext(name)[0])
        os.makedirs(f'{OUT}/.incoming', exist_ok=True)
        src = f'.incoming/{key}.{info["ext"]}'
        shutil.copyfile(path_of_bytes, os.path.join(OUT, src))
        self.pictures[key] = {'key': key, 'src': src, 'when': when, 'name': name, 'step': step, 'slug': stem if stem and not GENERIC.match(stem) else '',
                              'caption': caption, 'sid': session, 'board': board, 'bytes': info['bytes'], 'w': info['w'], 'h': info['h']}
        self.added.append(key)
        return key

    def update(self):
        self.sizes, incoming = {}, f'{OUT}/.incoming'
        for d in ('thumbs', 'pages', '.incoming'): os.makedirs(f'{OUT}/{d}', exist_ok=True)
        with ProcessPoolExecutor(WORKERS) as pool:
            # what is on disk already, files put there by hand included
            have = {e['src']: k for k, e in self.pictures.items()}
            disk = [os.path.relpath(os.path.join(r, n), OUT) for r, ds, ns in os.walk(OUT) if not ds.__setitem__(slice(None), [d for d in ds if d not in OWN]) for n in ns if PICTURE.search(n)]
            fresh = [f'{OUT}/{p}' for p in disk if p not in have or have[p] not in self.state['looks']]
            hashes = self.know(fresh, pool)
            for p in (p for p in fresh if os.path.relpath(p, OUT) not in have):
                key = self.state['seen'][hashes[p]]
                if key in self.pictures: self.spare.append(p); self.duplicates += 1  # same pixels as an archived picture
                elif key and key not in self.excluded:
                    self.offer(p, hashes[p], os.path.getmtime(p), os.path.basename(p), '', '', ''); self.spare.append(p)
            for k, e in self.pictures.items():
                if k in self.sizes: e.update(w=self.sizes[k]['w'], h=self.sizes[k]['h'])

            todo = self.changed()
            print(f'{len(todo)} conversations to read', flush=True)
            todo.sort(key=lambda c: -c[2][0])
            seen, found, named, captions = set(self.state['seen']), [], {}, {}
            for (path, sid, mark), got in zip(todo, pool.map(scan, [(p, s, REPO, seen, incoming) for p, s, _ in todo])):
                self.state['files'][path] = mark
                for s, t in got['titles'].items():
                    if t[0] >= self.state['titles'].get(s, [0])[0]: self.state['titles'][s] = list(t)
                self.state['calls'].update(got['calls'])
                for b in got['boards'].values():
                    captions.update({(sid, n): c for n, c in b.pop('captions').items()})
                    old = self.boards.get(b['id'])
                    # a fork repeats the start of a session: the first session keeps the board, the longer text wins
                    if old and old['session'] != b['session'] and len(old['report']) >= len(b['report']): continue
                    self.boards[b['id']] = b
                found += got['pictures']
                for p, m in got['mentioned'].items():
                    if p not in named or (m[0] or 9e9) < (named[p][0] or 9e9): named[p] = m
            for b in self.boards.values():
                if b.get('call'): b['parent'] = self.state['calls'].get(b['call'], '')

            loose = self.loose_files(named)
            news = [f'{incoming}/{n}' for n in os.listdir(incoming) if re.fullmatch(r'[0-9a-f]{16}', n) and n not in self.state['seen']]
            hashes = self.know(news + loose, pool)
        for p in sorted(found, key=lambda p: p['when'] or 9e9):
            self.offer(f"{incoming}/{p['hash']}", p['hash'], p['when'], p['name'], p['step'], p['session'], p['board'], captions.get((p['session'], p['name']), ''))
        for p in loose:
            when, sid, board, step = named.get(p) or named.get(p.replace('/private/tmp/', '/tmp/')) or (None, '', '', '')
            if not sid: sid = next((s for s in self.state['titles'] if s in p), '')
            when = when or os.path.getmtime(p)
            name = '' if '/tool-results/' in p else os.path.basename(p)
            if not board and p.startswith(REPO): board = self.folder_board(os.path.relpath(os.path.dirname(p), REPO), when)
            self.offer(p, hashes[p], when, name, step, sid, board or self.nearest(sid, when), captions.get((sid, name), ''))
        self.read_pages(named)
        for e in self.pictures.values():
            if not e.get('board') or e['board'] not in self.boards: e['board'] = self.nearest(e.get('sid', ''), e['when']) or self.kept_board(e)
        self.attach_notes(); self.commits()

    def loose_files(self, named):
        """Pictures of the tool results, the scratchpads of this project, the repo folders, and those a conversation names."""
        ids, out = {os.path.basename(p) for p in glob.glob(PROJECTS + PROJECT + '*/*') if os.path.isdir(p)}, []
        out += [p for p in glob.glob(PROJECTS + PROJECT + '*/*/tool-results/*') if PICTURE.search(p)]
        for root, _, names in os.walk(TMP):
            # short scratchpads "s/<n>" are shared by projects: only the files a conversation names
            if root.startswith(f'{TMP}/{PROJECT}') or ids & set(root.split(os.sep)): out += [os.path.join(root, n) for n in names if PICTURE.search(n)]
        for top in IN_REPO:
            for root, dirs, names in os.walk(os.path.join(REPO, top)):
                dirs[:] = [d for d in dirs if d not in ('picture-archive', 'icones', 'node_modules')]
                out += [os.path.join(root, n) for n in names if PICTURE.search(n)]
        for p in named:
            real = os.path.realpath(p)
            if (real.startswith(REPO + os.sep) or real.startswith('/private/tmp/')) and not real.startswith(OUT) and os.path.isfile(real): out.append(p)
        kept, marks = {}, self.state.setdefault('loose', {})
        for p in out:
            real = os.path.realpath(p)
            if real in kept or not os.path.isfile(real): continue
            s = os.stat(real); mark = [s.st_size, int(s.st_mtime)]
            if marks.get(real) != mark: kept[real] = p
            marks[real] = mark
        return list(kept.values())

    # --- boards

    def nearest(self, sid, when):
        """The board of the session that was open at that time."""
        starts = sorted((b['when'], b['id']) for b in self.boards.values() if b['session'] == sid and b['when'] and b['kind'] == 'demande') if sid else []
        i = bisect.bisect_right(starts, (when, '~'))
        return starts[max(0, i - 1)][1] if starts else ''

    def folder_board(self, folder, when):
        bid = 'dossier-' + slug(folder, 60)
        b = self.boards.setdefault(bid, {'id': bid, 'kind': 'dossier', 'session': '', 'when': when, 'until': when, 'name': folder, 'asked': '', 'brief': '', 'report': '', 'notes': [], 'parent': ''})
        b['when'], b['until'] = min(b['when'], when), max(b['until'], when)
        return bid

    def kept_board(self, e):
        """Pictures whose conversation is no longer on disk: grouped by the job written in their old caption, else by day."""
        session, day = e.get('session', ''), datetime.fromtimestamp(e['when'])
        sid = next((s for s, t in self.state['titles'].items() if session and t[1] == session), '')
        if sid and (near := self.nearest(sid, e['when'])): return near
        job = e['caption'].split(' — ', 1)[1] if ' — ' in e['caption'] else ''
        if session.startswith('dépôt'): name, session = "Planches d'essai du dossier documents", ''
        else: name = job if len(job) > 8 else f"{session.strip('-+ ') or 'Images'}, le {day:%d/%m/%Y}"
        bid = 'garde-' + slug(session, 30) + '-' + slug(name, 60)
        b = self.boards.setdefault(bid, {'id': bid, 'kind': 'garde', 'session': '', 'label': session.strip('-+ '), 'when': e['when'], 'until': e['when'], 'name': name, 'asked': '', 'brief': '', 'report': '', 'notes': [], 'parent': ''})
        b['when'], b['until'] = min(b['when'], e['when']), max(b['until'], e['when'])
        return bid

    def commits(self):
        """For the boards without a text: what was committed within the hours that followed."""
        log = pages.git(REPO, 'log', '--all', '--no-merges', '--reverse', '--format=%at%x1f%s%x1f%b%x1e')
        rows = sorted({(int(t), s, b.strip()) for t, s, b in (r.strip('\n').split('\x1f') for r in log.split('\x1e') if r.strip())})
        for b in self.boards.values():
            if b['kind'] != 'garde': continue
            near = [(s, '\n'.join(l for l in t.splitlines() if not l.startswith('Co-Authored-By'))[:1500]) for at, s, t in rows if b['when'] <= at <= b['until'] + 6 * 3600][:5]
            b['notes'] = [n for n in b['notes'] if n['name'] != COMMITS] + ([{'name': COMMITS, 'text': '\n\n'.join(f'## {s}\n\n{t}'.strip() for s, t in near)}] if near else [])

    def read_pages(self, named):
        pads = {m.group(0) for p in glob.glob(f'{TMP}/{PROJECT}*/*/scratchpad') + list(named) if (m := re.match(r'(?:/private)?/tmp/.*?/scratchpad', p))}
        for name, where, when, html, fetch, live in pages.find_pages(REPO, sorted({os.path.realpath(p) for p in pads if os.path.isdir(p)})):
            mark = pages.digest(html)
            if self.state['pages'].get(name) == mark: continue
            self.state['pages'][name] = mark
            got = pages.read_page(html, fetch, lambda raw: (i := key_of(raw)) and i[:4])
            if not got: continue
            title, sections = got
            bid, parts = 'page-' + slug(name.removesuffix('.html'), 60), []
            for s in sections:
                keys = []
                for raw, _, caption, file in s['pictures']:
                    tmp = f'{OUT}/.incoming/page'
                    with open(tmp, 'wb') as f: f.write(raw)
                    h, info = study(tmp)
                    if not info: continue
                    self.state['seen'][h] = info['key']; self.state['looks'][info['key']] = info['look']; self.sizes[info['key']] = info
                    key = self.offer(tmp, h, when, file, '', '', '', '')
                    if not key: continue
                    e = self.pictures[key]
                    if not e['caption']: e['caption'] = caption or s['title']
                    if not e['slug']: e['slug'] = slug(caption or s['title'])
                    if not e.get('board') or e['board'].startswith('dossier-'): e['board'] = bid
                    keys.append([key, caption])
                parts.append({'title': s['title'], 'text': s['text'], 'pictures': keys})
            page = ''
            if live and not re.search(r'src="data:image', html): page = '../../' + live
            else:
                page = f'pages/{slug(name.removesuffix(".html"), 60)}.html'
                with open(os.path.join(OUT, page), 'w') as f: f.write(html)
            self.boards[bid] = {'id': bid, 'kind': 'page', 'session': '', 'when': when, 'until': when, 'name': title or name, 'asked': '', 'brief': '', 'report': '',
                                'notes': [], 'parent': '', 'page': page, 'from': where, 'parts': parts}

    def attach_notes(self):
        """Notes of the repo that name a picture go with the board of that picture."""
        names = collections.defaultdict(set)
        for e in self.pictures.values():
            if e['name'] and not GENERIC.match(slug(os.path.splitext(e['name'])[0])): names[e['name']].add(e['board'])
        listed = pages.git(REPO, 'ls-files', '--', 'documents/*.md', 'agent-tools/archive/*.md').splitlines()
        for path in listed:
            if sessions.NOT_NOTES.search(path) or not os.path.exists(os.path.join(REPO, path)): continue
            text = open(os.path.join(REPO, path), errors='replace').read()
            for bid in {b for n in set(re.findall(r'[\w.@%-]+' + sessions.EXT, text)) for b in names.get(n, ())}:
                b, name = self.boards[bid], os.path.basename(path)
                b['notes'] = [n for n in b['notes'] if n['name'] != name] + [{'name': name, 'text': sessions.clean(text, sessions.MAX_NOTE)}]

    def shown(self, b):
        return [k for p in b['parts'] for k, _ in p['pictures'] if k in self.pictures] if b.get('parts') else self.of.get(b['id'], [])

    def finish(self):
        """Titles, themes, folders, notes.md, page."""
        self.of = collections.defaultdict(list)
        for e in sorted(self.pictures.values(), key=lambda e: e['when']): self.of[e['board']].append(e['key'])
        for bid, b in list(self.boards.items()):
            b['shown'] = bool(self.shown(b))
        parents = {b['parent'] for b in self.boards.values() if b['shown']}
        self.boards = {i: b for i, b in self.boards.items() if b['shown'] or i in parents}
        for b in self.boards.values():
            own = self.curated.get(b['id'], {})
            session = self.state['titles'].get(b['session'], [0, ''])[1].strip('-+ ')
            b['title'] = own.get('title') or b['name'] or self.first_words(b) or b.get('label') or session or 'Sans titre'
            b['label'], b['named'] = session or b.get('label', ''), bool(own.get('title'))
            names = collections.Counter(self.theme(self.pictures[k]['slug'] + ' ' + self.pictures[k]['caption']) for k in self.shown(b))
            guess = self.theme(b['title'])
            if guess == 'autres' and names: guess = next((t for t, _ in names.most_common() if t != 'autres'), 'autres')
            b['theme'] = own.get('theme') or (guess if guess != 'autres' else self.theme(b['label']))
        self.file_pictures()

    @staticmethod
    def first_words(b):
        text = ' '.join(re.sub(r'^(?:(?:ok|okay|oui|ouais|alors|bon|du coup|et|donc|en fait)[ ,.]+)+', '', b['asked'].strip(), flags=re.I).split())
        return (text[:87].rsplit(' ', 1)[0] + '…' if len(text) > 90 else text)[:1].upper() + (text[:87].rsplit(' ', 1)[0] + '…' if len(text) > 90 else text)[1:]

    @staticmethod
    def theme(text):
        low = re.sub(r'[_\-./]+', ' ', unicodedata.normalize('NFC', text or '').lower())
        return next((k for k, _, rx in THEMES if rx and re.search(rx, low)), 'autres') if low.strip() else 'autres'

    def repeated(self):
        """{key: key that stays}: the same picture again (almost the same pixels and colours), or one of a long series of one name."""
        safe = {k for b in self.boards.values() for p in b.get('parts', []) for k, _ in p['pictures']}  # pages show before and after
        out, shapes, names = {}, collections.defaultdict(list), collections.defaultdict(list)
        for e in sorted(self.pictures.values(), key=lambda e: -e['when']):
            look = bytes.fromhex(self.state['looks'].get(e['key'], ''))
            if look and e['key'] not in safe: shapes[round(e['w'] / e['h'], 1)].append((e, look, sum(look) / 1024))
        file = lambda e: os.path.join(OUT, e['src'])
        for group in shapes.values():
            kept = []
            for e, look, mean in group:
                for q, other, m in kept:
                    if abs(mean - m) > 1.5 or (e.get('thinned') and q.get('thinned')): continue
                    far, limit = [abs(a - b) for a, b in zip(look, other)], 16 if e['name'] and e['name'] == q['name'] else 4
                    if max(far) <= limit and sum(far) <= 1536 and max(abs(a - b) for a, b in zip(colours(file(e)), colours(file(q)))) <= limit * 2: out[e['key']] = q['key']; break
                else:
                    kept.append((e, look, mean))
                    stem = slug(os.path.splitext(e['name'])[0])
                    if stem and not GENERIC.match(stem): names[e['name'], round(e['w'] / e['h'], 1)].append(e)
        for series in names.values():
            if len(series) > REPEATS:
                stay = {round(i * (len(series) - 1) / (REPEATS - 1)) for i in range(REPEATS)}
                out.update({e['key']: series[0]['key'] for i, e in enumerate(series) if i not in stay})
        return out

    def thin(self):
        """Puts the repeated pictures in the Trash; every board keeps one picture at least."""
        left = collections.Counter(e['board'] for e in self.pictures.values())
        gone = []
        for key in self.repeated():
            e = self.pictures[key]
            if left[e['board']] < 2: continue
            left[e['board']] -= 1; gone.append(e)
        with open(f'{OUT}/excluded.txt', 'a') as f:
            for e in gone:
                self.trash(e)
                f.write(f"{e['key']} repeated\n"); self.excluded.add(e['key']); del self.pictures[e['key']]; self.state['looks'].pop(e['key'], None)
        for e in self.pictures.values(): e['thinned'] = True
        self.store()
        return len(gone), sum(e['bytes'] for e in gone)

    def trash(self, e):
        if not self.bin:
            self.bin = os.path.expanduser(f'~/.Trash/archive-images-{datetime.now():%Y-%m-%d_%H%M%S}'); os.makedirs(self.bin)
        shutil.move(os.path.join(OUT, e['src']), f"{self.bin}/{e['key']}_{os.path.basename(e['src'])}")

    def pack_all(self):
        """An original packed without loss is removed, the others go to the Trash."""
        todo = [e for e in self.pictures.values() if not e.get('packed')]
        heavy = [e for e in todo if e['bytes'] > (40e3 if e['src'].endswith(('.png', '.jpg')) else HEAVY)]
        with ProcessPoolExecutor(WORKERS) as pool:
            for e, got in zip(heavy, pool.map(pack, [os.path.join(OUT, e['src']) for e in heavy], chunksize=4)):
                if not got: continue
                if got[1]: self.spare.append(os.path.join(OUT, e['src']))
                else: self.trash(e)
                e.update(src=os.path.relpath(got[0], OUT), bytes=os.path.getsize(got[0]))
        for e in todo: e['packed'] = True
        self.store()
        for p in self.spare: os.remove(p)
        self.spare = []

    def file_pictures(self):
        """Moves each picture in the folder of its board."""
        homes, taken = {}, set()
        for b in sorted(self.boards.values(), key=lambda b: (b['when'] or 0, b['id'])):
            base = f"{b['theme']}/{datetime.fromtimestamp(b['when'] or 0):%Y-%m-%d}_{slug(b['title'], 50) or 'planche'}"
            home, n = base, 1
            while home in taken: n += 1; home = f'{base}-{n}'
            taken.add(home); homes[b['id']] = b['home'] = home
        try:
            for e in self.pictures.values():
                home, old = homes[e['board']], e['src']
                name = f"{datetime.fromtimestamp(e['when']):%m%d-%H%M}_{e['slug'] or slug(e.get('step', '')) or 'image'}"
                ext = os.path.splitext(old)[1]
                if os.path.dirname(old) == home and os.path.basename(old).startswith(name): continue
                rel, n = f'{home}/{name}{ext}', 1
                while os.path.exists(os.path.join(OUT, rel)): n += 1; rel = f'{home}/{name}_{n}{ext}'
                os.makedirs(os.path.join(OUT, home), exist_ok=True)
                os.rename(os.path.join(OUT, old), os.path.join(OUT, rel)); e['src'] = rel
        finally: self.store()
        for p in self.spare: os.remove(p)
        self.spare = []
        for b in self.boards.values():
            if self.of.get(b['id']): 
                with open(os.path.join(OUT, b['home'], 'notes.md'), 'w') as f: f.write(self.notes_text(b))
        shutil.rmtree(f'{OUT}/.incoming', ignore_errors=True)
        live = {os.path.join(OUT, b['home']) for b in self.boards.values() if self.of.get(b['id'])}
        for root, dirs, names in os.walk(OUT, topdown=False):
            rel = os.path.relpath(root, OUT)
            if rel == '.' or rel.split(os.sep)[0] in OWN or root in live: continue
            left = os.listdir(root)
            if set(left) <= {'notes.md', '.DS_Store'} and not any(l.startswith(root + os.sep) for l in live):  # our own note, the pictures have moved
                for n in left: os.remove(os.path.join(root, n))
                os.rmdir(root)

    def notes_text(self, b):
        ask = b['asked'] or self.boards.get(b['parent'], {}).get('asked', '')
        parts = [f"# {b['title']}", f"{datetime.fromtimestamp(b['when'] or 0):%d/%m/%Y}" + (f" · session « {b['label']} »" if b['label'] else '')]
        for head, text in (('Demande', ask), ('Consigne donnée à l’agent', b['brief']), ('Compte rendu', b['report'])):
            if text: parts.append(f'## {head}\n\n{text}')
        parts += [f"## Note : {n['name']}\n\n{n['text']}" for n in b['notes']]
        parts += [f"## {p['title']}\n\n{p['text']}" for p in b.get('parts', []) if p['text']]
        return '\n\n'.join(parts) + '\n'

    def near(self, keys):
        """{key: key of the later picture that is almost the same}, inside one board."""
        kept, out = [], {}
        for k in reversed(keys):
            look, e = bytes.fromhex(self.state['looks'].get(k, '')), self.pictures[k]
            twin = next((q for q, l in kept if (self.pictures[q].get('w'), self.pictures[q].get('h')) == (e.get('w'), e.get('h')) and look and max(abs(a - c) for a, c in zip(look, l)) < 5), None)
            if twin: out[k] = twin
            else: kept.append((k, look))
        return out

    def write_page(self):
        boards, used = [], set()
        for b in sorted((b for b in self.boards.values() if b['shown']), key=lambda b: b['when'] or 0):
            keys = self.shown(b); used.update(keys)
            up = self.boards.get(b['parent'], {})
            seen, parts = set(), []
            for p in b.get('parts', []):
                parts.append({'title': p['title'], 'text': p['text'], 'pictures': [x for x in p['pictures'] if x[0] in self.pictures]})
            boards.append({k: b.get(k) for k in ('id', 'kind', 'title', 'theme', 'when', 'label', 'brief', 'report', 'notes', 'page', 'home')} |
                          {'asked': b['asked'] or up.get('asked', ''), 'notes': b['notes'] + [n for n in up.get('notes', []) if n['name'] not in {m['name'] for m in b['notes']}],
                           'parts': parts, 'pictures': list(dict.fromkeys(keys)), 'near': {} if parts else self.near(keys)})
        pics = {k: [e['src'], e['when'], e['caption'] or e['name'] or e.get('step', ''), int(max(e.get('w') or 999, e.get('h') or 999) > THUMB), e.get('w'), e.get('h')] for k, e in self.pictures.items() if k in used}
        data = {'themes': [[k, l] for k, l, _ in THEMES], 'boards': boards, 'pictures': pics, 'updated': time.time()}
        with open(f'{OUT}/data.js', 'w') as f: f.write('const DATA=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
        shutil.copyfile(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'archive/page.html'), f'{OUT}/index.html')
        live = {f'{k}.webp' for k in self.pictures}
        for n in os.listdir(f'{OUT}/thumbs'):
            if n not in live: os.remove(f'{OUT}/thumbs/{n}')


def day(t): return f'{datetime.fromtimestamp(t):%Y-%m-%d %H:%M}'


def main():
    if subprocess.run(['git', '-C', REPO, 'check-ignore', '-q', OUT + '/x']).returncode:
        sys.exit('agent-tools/notebook/picture-archive/ is not git-ignored: nothing written')
    os.makedirs(OUT, exist_ok=True)
    a, args = Archive(), set(sys.argv[1:])
    last = max((e['when'] for e in a.pictures.values()), default=0)
    if '--status' in args:
        print(f"last update {day(a.state['updated']) if 'updated' in a.state else 'never'}, last picture {day(last)}, {len(a.pictures)} pictures, {len(a.boards)} boards")
        names = {a.state['titles'].get(s, [0, s])[1] for _, s, _ in a.changed()}
        print(f'{len(names)} sessions changed since:' if names else 'nothing new: no need to run it', *sorted(names)[:20], sep='\n  ' if names else ' ')
        return
    if '--untitled' in args:
        for b in sorted(a.boards.values(), key=lambda b: b['when'] or 0):
            if b.get('shown') and not b.get('named'):
                up = a.boards.get(b['parent'], {})
                print(json.dumps({'id': b['id'], 'kind': b['kind'], 'theme': b['theme'], 'title': b['title'], 'session': b['label'], 'asked': ' '.join((b['asked'] or up.get('asked', ''))[:220].split()), 'done': ' '.join(b['report'][:220].split()),
                                  'pictures': list(dict.fromkeys(e['slug'] or e['caption'][:60] for e in a.pictures.values() if e['board'] == b['id']))[:8]}, ensure_ascii=False))
        return
    if '--page' not in args:
        a.update()
        a.state['updated'] = time.time()
        n, size = a.thin()
        if n: print(f'{n} repeated pictures put in the Trash ({size / 1e6:.0f} MB)')
        a.pack_all()
        if a.bin: print('removed files are in', a.bin)
        if sum(e['bytes'] for e in a.pictures.values()) > MAX_BYTES: print('WARNING: the archive is over 600 MB, see "Too big" in the skill')
    a.finish(); a.store(); a.write_page()
    shown = [b for b in a.boards.values() if b['shown']]
    print(f"added {len(a.added)}, copies removed {a.duplicates}, archived {len(a.pictures)} ({sum(e['bytes'] for e in a.pictures.values()) / 1e6:.0f} MB), "
          f"boards {len(shown)} ({sum(b['kind'] == 'page' for b in shown)} web pages, {sum(bool(b['notes']) for b in shown)} with notes, {sum(not b['named'] for b in shown)} untitled), left out {len(a.excluded)}")
    print('last picture before', day(last), '| now', day(max(e['when'] for e in a.pictures.values())))
    print(dict(collections.Counter(b['theme'] for b in shown)))


if __name__ == '__main__': main()
