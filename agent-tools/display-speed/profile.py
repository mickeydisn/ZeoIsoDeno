"""Sums the newest V8 .cpuprofile of a folder by function, only the stacks inside the rules (tick, reduce).
Command: python3 agent-tools/display-speed/profile.py <folder with *.cpuprofile> <ticks profiled>
Output: ms a tick by function: its own time (SELF) and with what it calls (TOTAL)."""
import json, sys, glob, os

f = max(glob.glob(sys.argv[1] + '/*.cpuprofile'), key=os.path.getmtime)
ticks = int(sys.argv[2])
p = json.load(open(f))
nodes = {n['id']: n for n in p['nodes']}
parent = {c: n['id'] for n in p['nodes'] for c in n.get('children', [])}
own, total = {}, {}
name = lambda n: n['callFrame']['functionName'] + '@' + n['callFrame']['url'].split('/')[-1] + ':' + str(n['callFrame']['lineNumber'] + 1)
for i, d in zip(p['samples'], p['timeDeltas']):
    stack, j = [], i
    while j:
        stack.append(name(nodes[j]))
        j = parent.get(j)
    if not any(x.startswith(('tick@', 'reduce@')) for x in stack):
        continue
    own[stack[0]] = own.get(stack[0], 0) + d
    for x in set(stack):
        total[x] = total.get(x, 0) + d
for title, table, many in (('SELF', own, 30), ('TOTAL', total, 55)):
    print(title, ' '.join('%s=%.2f' % (a, b / 1000 / ticks) for a, b in sorted(table.items(), key=lambda x: -x[1])[:many]))
