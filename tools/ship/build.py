# python build.py <work folder> [corner] : puts the ship together from hold.py and the others and writes world.pkl for bake.py and pack.py
import sys, os, json, pickle, time, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import kit
W = sys.argv[1]; WHAT = sys.argv[2] if len(sys.argv) > 2 else 'all'; kit.CELL.update(json.load(open(W + '/../tex/pack/cells.json'))); kit.CELL['dirt']['line'] = [.375, .94, .02, .02]; import hold as h, geo
t = time.time(); a = kit.Area('hold')
if WHAT == 'corner': sides, ids = (0,), ('r1',)
else: sides, ids = range(-h.N, h.N + 1), None
for i in sides: h.wall(a, i); h.floor(a, i); h.ceiling(a, i); h.lamps(a, i); h.wash(a, i)
for i in [min(sides) - 1, *sides]: h.rib(a, i); h.beam(a, i)
h.things(a, ids)
if not ids:
    h.free(a); h.way(a); h.bulkhead(a, 1); h.bulkhead(a, -1); [h.core(a, i, h.Y, h.H) for i in range(-h.N, h.N + 1)]
    with a.at((0, h.Y, 0)): h.door(a)
AREAS = [a]
if not ids:
    import shaft, commons, bridge
    for n, m in (('shaft', shaft), ('commons', commons)): b = kit.Area(n); m.all_(b); AREAS.append(b)
    was = [r.bit_generator.state for r in (kit.q0, geo.R)]; b = kit.Area('bridge'); bridge.all_(b); AREAS.append(b); [setattr(r.bit_generator, 'state', s) for r, s in zip((kit.q0, geo.R), was)]  # what is made after it stays as it was
G = {g.name: g.done() for q in AREAS for g in (q.room, q.goods, q.ink, q.lens)}; G = {k: v for k, v in G.items() if v}
if not ids: import held; G = held.add(G)  # straps, nets and clips over all of it
import loose; FREE = loose.make()
for d in [*G.values(), *FREE.values()]: p, T = d['p'], d['tri']; f = np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]]); b = (f * d['n'][T].sum(1)).sum(1) < 0; T[b] = T[b][:, ::-1]; d['tri'] = T[np.linalg.norm(f, axis=1) > 1e-10]  # every triangle looks the way its corners say
for k, d in G.items(): print(k, len(d['p']), 'corners', len(d['tri']), 'triangles')
T15 = np.pi * 7 / 12
zones = [dict(y=(h.Y + .1, h.Y + h.H - .1), r=(h.OUT + .05, h.HULL + .15), a=T15), dict(y=(0, 32.6), r=(0, 3.4), a=4.), dict(y=(18.4, 21.4), r=(h.OUT + .05, h.HULL + .15), a=np.pi * 5 / 12), dict(y=(3.6, 5.7), r=(3.3, 3.9), a=.2), dict(y=(18.4, 20.5), r=(3.3, 3.9), a=.2), dict(y=(29.6, 33.9), r=(h.OUT + .05, h.HULL + .15), a=np.pi / 4), dict(y=(29.6, 31.7), r=(3.3, 3.9), a=.2)]; grid = [dict(o=[-12.75, h.Y + .25, -3.75], s=[.5, .5, .5], n=[52, 14, 34]), dict(o=[-12.75, .25, -12.75], s=[.75, .75, .75], n=[35, 43, 35]), dict(o=[-12.5, 18.55, .75], s=[.5, .4, .5], n=[51, 8, 25]), dict(o=[-9., 29.8, 2.5], s=[.5, .4, .5], n=[37, 11, 21])]
pickle.dump(dict(G=G, free=FREE, size={k: 4096 if k not in ('room_shaft', 'room_bridge') else 2048 for k in G if k.startswith('room')}, zones=zones, grid=grid, lights=kit.LIGHTS, spots=[] if ids else bridge.SPOTS, own=list(loose.OWN)), open(W + '/world.pkl', 'wb'), -1); print(round(time.time() - t), 's')
