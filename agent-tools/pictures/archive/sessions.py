"""Reads one Claude conversation for the picture archive: its boards (one request of the owner, or one job of an agent),
their texts (request, brief, report, notes written) and the pictures seen in each. Used by ../archivePictures.py."""
import base64, hashlib, json, os, re
from datetime import datetime

EXT = r'\.(?:png|jpe?g|webp|gif)'
MAGIC = ('iVBOR', '/9j/', 'UklGR', 'R0lGO')
URI_RX = re.compile(r'data:image/[a-z+]+;base64,([A-Za-z0-9+/=]{2000,})')
TAGS = re.compile(r'<(system-reminder|ide_[a-z_]+|local-command-[a-z]+|command-[a-z]+)>.*?</\1>', re.S)
PASTE = re.compile(r'</?pasted_content[^>]*>')
SECRET = re.compile(r'\b(?:sk-[\w-]{16,}|gh[pousr]_\w{20,}|github_pat_\w{20,}|AKIA\w{16}|AIza[\w-]{30,}|eyJ[\w-]{20,}\.[\w-]{10,}\.[\w-]+)')
HEREDOC = re.compile(r"cat\s*>\s*[\"']?([^\s\"'<>]+\.md)[\"']?\s*<<\s*-?\s*['\"]?(\w+)['\"]?\n(.*?)\n\2\b", re.S)
# notes for agents, not about pictures
NOT_NOTES = re.compile(r'(^|/)(CLAUDE|AGENT|AGENTS|MEMORY|SKILL|README)\.md$|/skills/|/memory/|^\$M/', re.I)
SMALL, MAX_TEXT, MAX_NOTE = 45, 9000, 40000  # a request shorter than SMALL ("oui, commit") continues the board before it


def stamp(ts):
    return datetime.fromisoformat(ts.replace('Z', '+00:00')).timestamp() if ts else None


def clean(text, limit=MAX_TEXT):
    text = SECRET.sub('[secret]', PASTE.sub('', TAGS.sub('', text or ''))).strip()
    return text if len(text) <= limit else text[:limit] + '\n\n[…]'


def words(content):
    if isinstance(content, str): return content
    return '\n'.join(b.get('text', '') for b in content or [] if isinstance(b, dict) and b.get('type') == 'text')


def read_conversation(path, session, repo, seen, incoming):
    """-> dict(titles, boards, pictures, mentioned, calls). New bytes are written in `incoming`, named by their hash."""
    agent = '/subagents/' in path
    out = {'titles': {}, 'boards': {}, 'pictures': [], 'mentioned': {}, 'calls': {}}
    path_rx = re.compile(r'(?:' + re.escape(repo) + r'|(?:/private)?/tmp)/[\w./@-]+' + EXT, re.I)
    st = {'board': None, 'when': None, 'step': '', 'tools': {}}

    def board(bid, **info):
        st['board'] = bid
        out['boards'].setdefault(bid, {'id': bid, 'session': session, 'when': st['when'], 'until': st['when'], 'asked': '', 'brief': '',
                                       'report': '', 'notes': [], 'captions': {}, 'parent': '', 'name': '', **info})

    if agent:
        meta = {}
        try: meta = json.load(open(path.removesuffix('.jsonl') + '.meta.json'))
        except (OSError, ValueError): pass
        board('agent-' + os.path.basename(path).removesuffix('.jsonl').removeprefix('agent-'), kind='agent',
              name=meta.get('description', ''), call=meta.get('toolUseId', ''))

    def picture(data, tool_id):
        try: raw = base64.b64decode(data)
        except ValueError: return
        h = hashlib.sha256(raw).hexdigest()[:16]
        inp = st['tools'].get(tool_id, {})
        name = os.path.basename(str(inp.get('file_path') or ''))
        if h not in seen and not os.path.exists(f'{incoming}/{h}'):
            tmp = f'{incoming}/{h}.{os.getpid()}'
            with open(tmp, 'wb') as f: f.write(raw)
            os.replace(tmp, f'{incoming}/{h}')
        out['pictures'].append({'hash': h, 'when': st['when'], 'name': name, 'step': inp.get('description') or (st['step'] if name else ''),
                                'session': session, 'board': st['board'] or ''})

    def walk(o, tool_id):
        if isinstance(o, dict):
            tool_id = o.get('tool_use_id') or tool_id
            src = o.get('source') if o.get('type') == 'image' else None
            if isinstance(src, dict) and src.get('type') == 'base64': return picture(src.get('data', ''), tool_id)
            for k, v in o.items():
                if k in ('base64', 'data') and isinstance(v, str) and len(v) > 2000 and v.startswith(MAGIC): picture(v, tool_id)
                else: walk(v, tool_id)
        elif isinstance(o, list):
            for v in o: walk(v, tool_id)
        elif isinstance(o, str) and ';base64,' in o:
            for m in URI_RX.findall(o): picture(m, tool_id)

    def note(file, text):
        b = out['boards'].get(st['board'])
        if not b or NOT_NOTES.search(file) or len(text) < 200: return
        name = os.path.basename(file)
        b['notes'] = [n for n in b['notes'] if n['name'] != name] + [{'name': name, 'text': clean(text, MAX_NOTE)}]

    def human(e, content):
        origin = e.get('turnOrigin')
        text = clean(words(content))
        if not text or text.startswith(('This session is being continued', '[Request interrupted', '<', 'Caveat:')): return
        if origin not in (None, 'human') or e.get('isMeta') or e.get('isSidechain') or e.get('toolUseResult') is not None: return
        if origin is None and e.get('rowSource') == 'harness': return
        if len(text) < SMALL and st['board']:
            b = out['boards'][st['board']]
            if len(b['asked']) < MAX_TEXT: b['asked'] += '\n\n— ' + text
            return
        # the same request keeps the same board in a forked session
        board('demande-' + hashlib.sha256((str(e.get('timestamp', ''))[:16] + text[:300]).encode()).hexdigest()[:14], kind='demande', asked=text)

    with open(path, errors='replace') as lines:
        for line in lines:
            pic = any(m in line for m in MAGIC)
            paths = path_rx.findall(line)
            if not (pic or paths or '"tool_use"' in line or '-title"' in line or '"type":"user"' in line or '"text"' in line): continue
            try: e = json.loads(line)
            except ValueError: continue
            kind, sid = e.get('type'), e.get('sessionId') or session
            if kind == 'custom-title': out['titles'][sid] = (2, e.get('customTitle', ''))
            elif kind == 'ai-title' and out['titles'].get(sid, (0,))[0] < 2: out['titles'][sid] = (1, e.get('aiTitle', ''))
            st['when'] = stamp(e.get('timestamp')) or st['when']
            message = e.get('message')
            content = message.get('content') if isinstance(message, dict) else None
            if kind == 'user':
                if not agent: human(e, content)
                elif not out['boards'][st['board']]['brief']: out['boards'][st['board']]['brief'] = clean(words(content))
            b = out['boards'].get(st['board'])
            if b and st['when']:
                b['when'] = min(b['when'] or st['when'], st['when']); b['until'] = max(b['until'] or 0, st['when'])
            for p in paths: out['mentioned'].setdefault(p, (st['when'], session, st['board'] or '', st['step']))
            if kind == 'assistant' and b:
                for x in content if isinstance(content, list) else []:
                    if not isinstance(x, dict): continue
                    if x.get('type') == 'text' and x.get('text', '').strip():
                        if len(x['text']) > 200 or len(b['report']) <= 200: b['report'] = b['report'] if b.get('handed') else clean(x['text'])
                    if x.get('type') != 'tool_use': continue
                    inp, tool = x.get('input') or {}, x.get('name')
                    st['tools'][x.get('id')] = inp
                    if tool == 'Bash':
                        st['step'] = inp.get('description') or st['step']
                        for file, _, text in HEREDOC.findall(inp.get('command', '')): note(file, text)
                    elif tool == 'Write' and str(inp.get('file_path', '')).endswith('.md'): note(inp['file_path'], inp.get('content', ''))
                    elif tool == 'SubagentHandback': b['report'], b['handed'] = clean(str(inp.get('message', ''))), True
                    elif tool in ('Agent', 'Task'): out['calls'][x.get('id')] = st['board']
                    elif tool == 'SendUserFile' and inp.get('caption'):
                        files = inp.get('files') or []
                        for f in files if isinstance(files, list) else [files]: b['captions'][os.path.basename(str(f))] = inp['caption']
            if pic: walk(e, None)
    return out
