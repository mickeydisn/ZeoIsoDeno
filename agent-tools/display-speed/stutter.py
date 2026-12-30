"""Late pictures, back-and-forths and jolts of a walk logged by walk.ts.
Command: python3 agent-tools/display-speed/stutter.py <out folder of walk.ts> look:effects:fps:zoom ...
Output: for each case the steps of the view sent, the jolts of the land and, with HACK=who, late pictures and player."""
import json, sys, statistics as st

folder, cases = sys.argv[1], sys.argv[2:]
changes = lambda s: [abs(b - a) for a, b in zip(s, s[1:])]
steps = lambda v: [b - a for a, b in zip(v, v[1:])]
row = lambda s: ' '.join('%.1f' % x for x in s)
for c in cases:
    name = c.replace(':', '-')
    log = json.load(open(f'{folder}/log-{name}.json'))
    drawn = [x for x in log if x[0] == 'd'][60:]
    view = [x for x in log if x[0] == 'v'][60:]
    print('##', c)
    if len(view) > 2:
        # screen px a picture from the view sent: zoom x device scale 2, 13 px a level
        zoom = float(name.split('-')[-1]) * 2
        s = steps([((a[2] + a[3]) * 16 + a[4] * 13) * zoom for a in view])
        j = changes(s)
        print('  view: px/picture mean %.1f min %.1f max %.1f sd %.2f | change between two: mean %.2f max %.2f'
              % (st.mean(s), min(s), max(s), st.pstdev(s), st.mean(j), max(j)))
    if len(drawn) > 2:
        s = steps([x[3] for x in drawn])
        j = sorted(changes(s))
        print('  land: jolt mean %.2f p95 %.1f max %.1f |' % (st.mean(j), j[int(len(j) * .95)], j[-1]), row(s[40:75]))
    who = [x for x in drawn if len(x) > 4 and x[4]]
    if len(who) > 2:
        gaps = steps([x[4][2] for x in who])
        back = lambda s: sum(1 for a, b in zip(s, s[1:]) if a * b < 0 and min(abs(a), abs(b)) > .3)
        print('  pictures %d late(>25ms) %d (>40ms) %d worst %.0f | player back-and-forths y %d x %d'
              % (len(gaps), sum(d > 25 for d in gaps), sum(d > 40 for d in gaps), max(gaps),
                 back(steps([x[4][1] for x in who])), back(steps([x[4][0] for x in who]))))
