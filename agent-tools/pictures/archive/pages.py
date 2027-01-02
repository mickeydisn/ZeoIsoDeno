"""Finds the web pages made to show pictures (in the repo, deleted but still in Git, in the scratchpads) for the picture archive,
and reads their sections, texts and pictures. Used by ../archivePictures.py."""
import base64, glob, hashlib, os, re, subprocess
from html.parser import HTMLParser
from urllib.parse import unquote

WHERE = ('documents/', 'agent-tools/')
SKIP = re.compile(r'a-trier/|img-fixers|browser-trials|/skills/|^(?:agent-tools)/index\.html$|panels/out/|agent-tools/notebook/(?:index\.html|panels/|picture-archive/|plans/)|picture-archive|\.(?:before|orig)\.|before\.html$')
MIN_PICTURES, MIN_SIDE = 3, 96  # smaller ones are icons


def git(repo, *args, text=True):
    done = subprocess.run(['git', '-C', repo, *args], capture_output=True)
    return done.stdout.decode(errors='replace') if text else done.stdout


class Reader(HTMLParser):
    """Sections of a page: [{'title', 'text', 'pictures': [(src, caption)]}]."""
    HEAD, BREAK = {'h1', 'h2', 'h3', 'h4', 'summary'}, {'p', 'li', 'tr', 'div', 'figcaption', 'br', 'section', 'td'}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.title, self.sections = '', [{'title': '', 'text': '', 'pictures': []}]
        self.mute = 0; self.where = None; self.buffer = ''; self.waiting = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ('script', 'style', 'nav', 'template'): self.mute += 1
        elif tag == 'title': self.where, self.buffer = 'title', ''
        elif tag in self.HEAD: self.where, self.buffer = 'head', ''
        elif tag == 'figcaption': self.where, self.buffer = 'caption', ''
        elif tag == 'figure': self.waiting = []
        elif tag == 'img' and a.get('src') and not self.mute:
            shot = [a['src'], (a.get('alt') or a.get('title') or '').strip()]
            self.sections[-1]['pictures'].append(shot); self.waiting.append(shot)
        if tag in self.BREAK and not self.where: self.sections[-1]['text'] += '\n'

    def handle_endtag(self, tag):
        said = ' '.join(self.buffer.split())
        if tag in ('script', 'style', 'nav', 'template'): self.mute = max(0, self.mute - 1)
        elif tag == 'title' and self.where == 'title': self.title = self.title or said; self.where = None  # a drawing (svg) has titles too
        elif tag in self.HEAD and self.where == 'head':
            self.where = None
            if said: self.sections.append({'title': said, 'text': '', 'pictures': []})
        elif tag == 'figcaption' and self.where == 'caption':
            self.where = None
            for shot in self.waiting: shot[1] = said or shot[1]

    def handle_data(self, data):
        if self.mute: return
        if self.where: self.buffer += data
        else: self.sections[-1]['text'] += data


def tidy(text):
    lines = [' '.join(l.split()) for l in text.split('\n')]
    return '\n'.join(l for l in lines if len(l) > 2)[:6000]


def find_pages(repo, scratchpads):
    """-> [(id, label, when, html, reader of a relative file, live path or '')], the last version of each file name."""
    log, last, at = git(repo, 'log', '--all', '--no-renames', '--name-status', '--format=@%H %at', '--', *(w + '*.html' for w in WHERE)), {}, None
    first = {}
    for line in log.splitlines():
        if line.startswith('@'): at = line[1:].split()
        elif line:
            state, path = line.split('\t')[:2]
            last.setdefault(path, (state, *at)); first[os.path.basename(path)] = float(at[1])
    best = {}
    for path, (state, commit, when) in last.items():
        if SKIP.search(path): continue
        name, live = os.path.basename(path), os.path.exists(os.path.join(repo, path))
        if name == 'index.html': name = path
        if name not in best or (live, float(when)) > best[name][:2]:
            best[name] = (live, float(when), path, commit + ('^' if state == 'D' else ''))
    out = []
    for name, (live, when, path, commit) in best.items():
        base = os.path.dirname(path)
        def fetch(src, live=live, base=base, commit=commit):
            rel = os.path.normpath(os.path.join(base, src))
            if not rel.startswith(WHERE): return None
            if live:
                try: return open(os.path.join(repo, rel), 'rb').read()
                except OSError: return None
            return git(repo, 'show', f'{commit}:{rel}', text=False) or None
        html = open(os.path.join(repo, path), errors='replace').read() if live else git(repo, 'show', f'{commit}:{path}')
        out.append((name, path, first.get(os.path.basename(path), when) if os.path.basename(path) != 'index.html' else when, html, fetch, path if live else ''))
    said = lambda html: (re.search(r'<title>(.*?)</title>', html) or ['', ''])[1]
    alive = {said(p[3]) for p in out if p[5]}
    out = [p for p in out if p[5] or said(p[3]) not in alive]  # an older copy of a page that only moved
    for pad in scratchpads:
        for path in glob.glob(pad + '/*.html'):
            if SKIP.search(path): continue
            def fetch(src, pad=pad):
                full = os.path.realpath(os.path.join(pad, src))
                return open(full, 'rb').read() if full.startswith(os.path.realpath(pad) + os.sep) and os.path.isfile(full) else None
            out.append((os.path.basename(path), 'dossier temporaire', os.path.getmtime(path), open(path, errors='replace').read(), fetch, ''))
    return out


def read_page(html, fetch, open_picture):
    """-> (title, sections) with the bytes of each picture, or None when the page shows no board of pictures."""
    r = Reader(); r.feed(html)
    count, got = 0, {}
    for s in r.sections:
        kept = []
        for src, caption in s['pictures']:
            if src not in got:
                raw = None
                if src.startswith('data:image/') and ';base64,' in src[:60]:
                    try: raw = base64.b64decode(src.split(',', 1)[1])
                    except ValueError: pass
                elif not re.match(r'[a-z]+:|/|#', src) and '/icones/' not in '/' + src: raw = fetch(unquote(src.split('?')[0]))
                info = open_picture(raw) if raw else None
                got[src] = (raw, info) if info and max(info[0], info[1]) >= MIN_SIDE else None
            if got[src]: kept.append((*got[src], caption, '' if src.startswith('data:') else os.path.basename(src)))
        s['pictures'], s['text'] = kept, tidy(s['text']); count += len(kept)
    if count < MIN_PICTURES: return None
    return r.title or next((s['title'] for s in r.sections if s['title']), ''), [s for s in r.sections if s['pictures'] or s['text']]


def digest(html): return hashlib.sha256(html.encode()).hexdigest()[:16]
