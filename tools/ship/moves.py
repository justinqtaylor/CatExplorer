"""How the people of the ship move: python -I moves.py. Takes work/clips.npz (tools/people/moves.py: recorded movements of the Rocketbox library, MIT) and writes moves.bin into OUT: turns of 22 bones, ten times a second, and where the pelvis is"""
import sys, os, json, gzip, struct; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'people'))
import numpy as np
from crowd import BONES, quats
OUT = os.environ.get('OUT', 'out').rstrip('/') + '/'
CLIPS = {f'{s}_{a}': s + b for s in 'mf' for a, b in dict(walk_stroll_01='walk', walk_slow_01='slow', idle_neutral_03='rest', idle_neutral_04='rest', idle_neutral_06='idle', idle_look_around_03='look', documents_idle='read', sit_table_idle_neutral_01='table', sit_table_idle_neutral_02='table2', sit_table_gestic_thoughtful='muse', sit_chair_idle_neutral_01='chair', sit_chair_idle_relaxed_01='ease', gestic_talk_relaxed_01='chat').items()}
C = np.load('work/clips.npz'); out = bytearray(); head = dict(bones=BONES, clips=[]); LONG = 190
def add(a):
    a = np.ascontiguousarray(a); a = np.concatenate([a[:1], np.diff(a.astype(np.int64), axis=0).astype(a.dtype)]); a = np.frombuffer(a.tobytes(), np.uint8).reshape(len(a), -1).T
    while len(out) % 4: out.append(0)
    o = len(out); out.extend(np.ascontiguousarray(a).tobytes()); return o
for n, k in CLIPS.items():
    if n + '|r' not in C: continue
    q, p, fps = quats(C[n + '|r']), C[n + '|p'].copy(), float(C[n + '|fps']); walk = 'walk' in n; go = float(p[-1, 2] - p[0, 2]) if walk else 0
    if walk: p[:, 2] -= p[0, 2] + go * np.arange(len(p)) / (len(p) - 1)
    if len(q) > LONG: m = 10; q, p = q[:LONG], p[:LONG]; e = np.linspace(0, 1, m)[:, None, None]; a = np.where((q[0:1] * q[-m:]).sum(-1, keepdims=True) < 0, -1, 1) * q[0:1]; q[-m:] = q[-m:] * (1 - e) + a * e; q /= np.linalg.norm(q, axis=-1, keepdims=True); p[-m:] = p[-m:] * (1 - e[:, 0]) + p[0] * e[:, 0]  # the end leads back to the start
    head['clips'].append(dict(name=k, n=len(q), fps=fps, go=round(go, 3), q=add(np.round(q.reshape(len(q), -1) * 32767).astype(np.int16)), p=add(np.round(p * 8192).astype(np.int16)))); print(k, len(q), end='; ')
j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); z = gzip.compress(struct.pack('<I', len(j)) + j + bytes(out), 9, mtime=0); open(OUT + 'moves.bin', 'wb').write(z); print('\nmoves.bin', len(z) // 1024, 'kB')
