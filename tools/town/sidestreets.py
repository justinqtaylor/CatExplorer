# python sidestreets.py <src/levels/town/data> <osm_ground.json> : draws the side streets and the parking lots into ways.png as roads, and the brick along Standish Street beside the ice cream shop. Run it after make.py, and edges.py after it.
import sys, json, math, re
from PIL import Image, ImageDraw
d = sys.argv[1]; im = Image.open(d + '/ways.png').convert('RGB'); W, H = im.size; S = 4; big = im.resize((W * S, H * S), Image.BICUBIC); g = ImageDraw.Draw(big); K = W * S / 880
xz = lambda q: ((q['lon'] + 70.1876559999089) * 111319.49 * math.cos(math.radians(42.0512489991138)), -(q['lat'] - 42.0512489991138) * 111132)
P = lambda p: ((p[0] + 440) * K, (p[1] + 440) * K)
def line(pts, w, col):
    q = [P(p) for p in pts]; g.line(q, fill=col, width=round(w * K), joint='curve')
    for x, y in (q[0], q[-1]): r = w * K / 2; g.ellipse((x - r, y - r, x + r, y + r), fill=col)
E = json.load(open(sys.argv[2], encoding='utf8'))['elements']; ROAD = (255, 0, 0); WIDE = {'Standish Street': 10.4, 'Ryder Street': 11, 'Lopes Square': 6.4, 'Winslow Street': 6.5, 'Ryder Street Extension': 7, 'Conwell Street': 7.4}
c, s = math.cos(-1.068), math.sin(-1.068); ox, oz = 146.96 + 14.7 * c, -82.93 - 14.7 * s; uo = lambda u, o: (ox - s * u + c * o, oz - c * u - s * o) # along the front of the shop, and out of it
line([uo(8.4, 1), uo(8.4, -30)], 2.6, (0, 255, 0)); line([uo(21.6, -4), uo(21.6, -30)], 2.4, (0, 255, 0))
for e in E:
    t = e.get('tags', {}); G = e.get('geometry')
    if not G: continue
    pts = [xz(q) for q in G]; hw = t.get('highway')
    if t.get('amenity') == 'parking' and pts[0] == pts[-1]: g.polygon([P(p) for p in pts], fill=ROAD)
    elif hw in ('residential', 'tertiary', 'living_street', 'unclassified', 'service') and t.get('name') not in ('Commercial Street', 'Bradford Street', 'High Pole Hill Road', 'MacMillan Wharf') and (t.get('name') or min(math.hypot(*p) for p in pts) < 420): w = re.match(r'[\d.]+$', t.get('width') or '4'); w = float(w[0]) if w else 5; line(pts, WIDE.get(t.get('name'), min(w, 6.5)), ROAD)
big.resize((W, H), Image.BOX).save(d + '/ways.png', optimize=True)
