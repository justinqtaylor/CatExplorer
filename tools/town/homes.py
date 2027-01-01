# What one sees through the windows of the houses in Provincetown: twelve ways to dress a window (82 x 136 cm, cut out: curtains, shades, blinds, things on the sill) and four rooms behind them (2.7 x 2.7 m, straight on).
#   python homes.py <out folder> [names]      then  python homes.py pack <out folder> <public/town>      (the first needs Python with Blender as a module)
import sys, os, math
if sys.argv[1] == 'pack':
    import numpy as np; from PIL import Image
    src, dst = sys.argv[2:4]; im = np.zeros((1024, 1024, 4), np.uint8)
    for i in range(12):
        q = np.asarray(Image.open(f'{src}/d{i}.png').convert('RGBA')).astype(float); w = q[..., 3:] / 255; h = [341, 341, 342][i // 4]; c = np.asarray(Image.fromarray(np.clip(np.concatenate([q[..., :3] * w, q[..., 3:]], -1), 0, 255).astype(np.uint8)).resize((256, h), Image.LANCZOS)).astype(float)
        k = np.maximum(c[..., 3:] / 255, 1e-3); c[..., :3] = np.where(c[..., 3:] > 5, np.clip(c[..., :3] / k, 0, 255), 90); y = (i // 4) * 341; im[y:y + h, (i % 4) * 256:(i % 4 + 1) * 256] = c.astype(np.uint8)
    Image.fromarray(im).save(f'{dst}/w6.avif', quality=66, speed=2); im = Image.new('RGBA', (1024, 1024))
    for i in range(4): im.paste(Image.open(f'{src}/r{i}.png').convert('RGB').resize((512, 512), Image.LANCZOS), ((i % 2) * 512, (i // 2) * 512))
    im.putalpha(255); im.save(f'{dst}/w7.avif', quality=60, speed=2); print(os.path.getsize(f'{dst}/w6.avif'), os.path.getsize(f'{dst}/w7.avif')); sys.exit()
OUT = sys.argv[1]; ALL = sys.argv[2].split(',') if len(sys.argv) > 2 else [f'd{i}' for i in range(12)] + [f'r{i}' for i in range(4)]; sys.argv = [sys.argv[0], OUT, '']; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import windows as W; from windows import *; import numpy as np; from PIL import Image, ImageFilter
bpy = W.bpy; C = bpy.context; D = bpy.data; WW, HH = .82, 1.36
def dress(key, c, img=None, alpha=None, thin=0, rough=.9):   # cloth: daylight falls on it and a little comes through
    k = ('dress', key)
    if k in MATS: return MATS[k]
    m = D.materials.new(key); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; out = N['Material Output']; last = b.outputs[0]
    if img: t = N.new('ShaderNodeTexImage'); t.image = D.images.load(img, check_existing=True); L.new(t.outputs[0], b.inputs['Base Color'])
    if thin or alpha:
        x = N.new('ShaderNodeBsdfTransparent'); mx = N.new('ShaderNodeMixShader'); mx.inputs[0].default_value = 1 - thin; L.new(x.outputs[0], mx.inputs[1]); L.new(last, mx.inputs[2]); last = mx.outputs[0]
        if alpha: t = N.new('ShaderNodeTexImage'); t.image = D.images.load(alpha, check_existing=True); t.image.colorspace_settings.name = 'Non-Color'; L.new(t.outputs[0], mx.inputs[0])
    L.new(last, out.inputs[0]); MATS[k] = m; return m
def cloth(edge, z0, z1, m, y=.05, folds=7, amp=.018, seed=0, tile=.3, hem=0):   # edge(t) -> (left, right) for t = 0 at the top .. 1 at the bottom
    nu, nv = 200, 70; v = []; f = []; uv = []; full = 1.9; w0 = edge(0)[1] - edge(0)[0]
    for j in range(nv + 1):
        t = j / nv; a, b = edge(t); z = z1 + (z0 - z1) * t
        for i in range(nu + 1):
            u = i / nu; p = u * folds * math.tau + seed; q = noise.noise(Vector((u * 3 + seed, t * 1.6, seed))); s = math.sin(p + q * 2.2) + .35 * math.sin(p * 2.3 + 1 + seed); k = amp * (.55 + .6 * t) * (1 + .5 * q)
            v.append((a + (b - a) * (u + .010 * math.cos(p)), y - s * k, z + hem * math.sin(u * folds * math.pi) ** 2)); uv.append((u * w0 * full / tile, z / tile))
    f = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]; return obj(v, f, m, True, uv=uv)
def rod(z=1.31, c=(.5, .38, .2)): tube([(-.05, .05, z), (.9, .05, z)], .009, mat('rod', c, .35, .7))
def tied(side, at=.62, open_=.30, pull=.13):   # a curtain held back by a tie
    def e(t):
        k = math.exp(-((t - at) / .16) ** 2); low = smooth((t - at) / .4) if t > at else 0; w = open_ * (1 - .25 * t) - (open_ - pull) * k * .95 + low * .03; return (-.03, w) if side < 0 else (WW - w, WW + .03)
    return e
smooth = lambda t: (lambda q: q * q * (3 - 2 * q))(max(0, min(1, t)))
def pattern(name, draw, n=512): p = f'{OUT}/{name}.png'; Image.fromarray((np.clip(draw(*np.meshgrid(np.linspace(0, 1, n, False), np.linspace(0, 1, n, False))), 0, 1) * 255).astype(np.uint8)).save(p); return p
def gingham(a, b): return lambda x, y: np.array(a) + (np.array(b) - np.array(a)) * ((((x * 8) % 1 < .5) * .5 + ((y * 8) % 1 < .5) * .5))[..., None]
def stripes(a, b): return lambda x, y: np.array(a) + (np.array(b) - np.array(a)) * (((x * 6) % 1 < .32) | (abs((x * 6) % 1 - .46) < .03))[..., None]
def lace(x, y):
    d = .52 + .1 * np.sin(x * 400) * np.sin(y * 400); s = lambda a, b: (lambda r, h: np.exp(-((r - .17 - .06 * np.cos(h * 6)) / .03) ** 2) + (r < .06))(np.hypot((x * 3 + a) % 1 - .5, (y * 3 + b) % 1 - .5), np.arctan2((y * 3 + b) % 1 - .5, (x * 3 + a) % 1 - .5)); return np.repeat((d + .45 * np.clip(s(0, 0) + .7 * s(.5, .5), 0, 1))[..., None], 3, -1)
def geranium(x, y, z, c=(.62, .03, .05)):
    lathe([(0, 0), (.045, 0), (.062, .09), (.07, .09), (.07, .112), (.06, .112), (.055, .1), (0, .1)], mat('terra', (.46, .17, .08), .8, two=(.36, .13, .07), scale=14), (x, y, z)); g = mat('geran', (.06, .17, .035), .6, two=(.10, .25, .05), scale=20); st = mat('stemg', (.10, .2, .05))
    for i in range(46):
        a = R.uniform(0, 6.28); r = R.uniform(.02, .12); h = R.uniform(.13, .27); p = (x + math.cos(a) * r, y + math.sin(a) * r * .6, z + h); tube([(x, y, z + .1), ((x + p[0]) / 2, (y + p[1]) / 2, z + h * .75), p], .0016, st, 5); k = R.uniform(.022, .036); o = lathe([(0, 0), (k * .5, .003), (k, .009), (k * 1.03, .006), (k * .5, -.001)], g, p, 14, .25); o.rotation_euler = (R.uniform(.2, 1.1), R.uniform(-.6, .6), 0)
    for i in range(6):
        a = R.uniform(0, 6.28); r = R.uniform(.02, .09); p = Vector((x + math.cos(a) * r, y - .03 + math.sin(a) * r * .5, z + R.uniform(.27, .35))); tube([(x, y, z + .14), tuple(p)], .0018, st, 5)
        for _ in range(26): d = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized() * .024; o = lathe([(0, 0), (.007, .002), (.009, .005)], mat('bloom', c, .6), tuple(p + d), 7); o.rotation_euler = (R.uniform(-1, 1) + 1.1, R.uniform(-1, 1), 0)
def old_bottle(x, y, z, c, h=.2, r=.03): lathe([(0, .002), (r, 0), (r, h * .62), (r * .8, h * .72), (r * .34, h * .8), (r * .34, h * .96), (r * .46, h * .97), (r * .46, h), (0, h)], mat('glass', c, .08), (x, y, z))
def table_lamp(x, y, z, k=1, on=1.6): lathe([(0, 0), (.06 * k, 0), (.065 * k, .015), (.02 * k, .03), (.05 * k, .1 * k), (.055 * k, .15 * k), (.018 * k, .22 * k), (.012, .27 * k)], glaze(), (x, y, z)); lathe([(.085 * k, .46 * k), (.14 * k, .25 * k)], mat('lampshade', (.95, .72, .42), .8, emit=on), (x, y, z))
def shade(z, c, y=.02): box(-.02, WW + .02, y, y + .004, z, 1.4, dress('shade%g' % c[0], c), 0); box(-.02, WW + .02, y - .004, y + .009, z - .012, z + .012, dress('hem%g' % c[0], tuple(q * .9 for q in c)), .004); tube([(WW / 2, y - .006, z - .01), (WW / 2, y - .006, z - .085)], .0016, mat('cord', (.6, .57, .5))); o = lathe([(.011, -.004), (.015, -.004), (.015, .004), (.011, .004), (.011, -.004)], mat('cord', (.6, .57, .5)), (WW / 2, y - .006, z - .098), 20); o.rotation_euler = (math.pi / 2, 0, 0)
def sill(): box(-.05, .9, .0, .2, -.03, .02, mat('sillw', (.72, .70, .65), .5), .004)
def snap(name, w, h, px, clear, at=0): c = D.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = max(w, h); o = D.objects.new('c', c); o.location = (at + w / 2, -6, h / 2); o.rotation_euler = (math.pi / 2, 0, 0); C.scene.collection.objects.link(o); s = C.scene; s.camera = o; s.render.resolution_x = px; s.render.resolution_y = round(px * h / w); s.render.film_transparent = clear; s.cycles.samples = 220; s.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)
LINEN, CREAM, WHITE = (.74, .69, .58), (.80, .73, .57), (.82, .81, .77)
def window(i):
    start(); W.R.seed(20 + i); lamp(.41, -1.6, 2.2, 3, 1.6, 34, (.95, .98, 1), rx=math.radians(52)); lamp(-1.4, -1.2, .9, 1.5, 1.5, 9, (1, .96, .9), rx=math.radians(78)) if i % 2 else None
    if i == 0: m = dress('linen', WHITE); rod(); [cloth(tied(s), -.02, 1.33, m, seed=s + 2, folds=6) for s in (-1, 1)]; cloth(lambda t: (-.03, WW + .03), 1.14, 1.35, m, .025, 13, .012, 4, hem=.02)
    elif i == 1: m = dress('cafe', WHITE, pattern('ging', gingham((.80, .79, .75), (.10, .20, .42)))); rod(.70); cloth(lambda t: (-.02, WW + .02), -.02, .715, m, seed=1, folds=10, tile=.24); cloth(lambda t: (-.03, WW + .03), 1.16, 1.36, m, .03, 12, .013, 3, tile=.24)
    elif i == 2: shade(.86, CREAM); sill(); old_bottle(.16, .09, .02, (.05, .16, .30)); old_bottle(.25, .11, .02, (.10, .26, .16), .14, .026); old_bottle(.335, .08, .02, (.38, .17, .03), .17, .028); shell(.62, .08, .02)
    elif i == 3: m = dress('lace', WHITE, alpha=pattern('lace', lace)); rod(); cloth(lambda t: (-.03, .41 + .0 * t), -.02, 1.33, m, seed=1, folds=5, tile=.16, amp=.012); cloth(lambda t: (.405, WW + .03), -.02, 1.33, m, seed=5, folds=5, tile=.16, amp=.012)
    elif i == 4:
        m = wood((.62, .46, .28)) if R.random() < 0 else mat('slat', (.76, .73, .66), .45)
        for k in range(23): z = 1.31 - k * .034; o = box(-.02, WW + .02, -.021, .021, -.0014, .0014, m, .0008); o.location = (0, .05, z); o.rotation_euler = (math.radians(38), 0, 0)
        box(-.02, WW + .02, .03, .07, 1.325, 1.37, m); box(-.02, WW + .02, .035, .065, .525, .55, m); [tube([(x, .03, .54), (x, .03, 1.33)], .0015, mat('cord', (.6, .57, .5))) for x in (.14, .41, .68)]; sill(); geranium(.55, .1, .02)
    elif i == 5: m = dress('sheer', WHITE, thin=.38); rod(); cloth(lambda t: (-.03, .37 - .05 * t), -.02, 1.33, m, seed=2, folds=7, amp=.014); cloth(lambda t: (.45 + .03 * t, WW + .03), -.02, 1.33, m, seed=6, folds=7, amp=.014)
    elif i == 6: sill(); geranium(.2, .1, .02); geranium(.58, .1, .02, (.72, .30, .38)); m = dress('linen', LINEN); rod(); cloth(lambda t: (-.03, WW + .03), 1.10, 1.35, m, .03, 11, .016, 4, hem=.03)
    elif i == 7: m = dress('ticking', WHITE, pattern('tick', stripes((.80, .77, .68), (.09, .15, .28)))); rod(); [cloth(lambda t, s=s: ((-.03, .21 + .03 * t) if s < 0 else (WW - .21 - .03 * t, WW + .03)), -.02, 1.33, m, seed=s + 3, folds=5, tile=.22) for s in (-1, 1)]; sill(); W.boat(.41, .09, .02)
    elif i == 8: shade(.44, (.66, .68, .62)); sill()
    elif i == 9: sill(); W.light(.17, .09, .02); W.shell(.36, .08, .02); W.jar(.66, .09, .02); W.vase(.52, .1, .02)
    elif i == 10: m = dress('drape', (.16, .25, .27)); rod(c=(.12, .09, .07)); cloth(lambda t: (-.03, .30 - .03 * t), -.02, 1.33, m, seed=2, folds=5, amp=.024); m = dress('sheer', WHITE, thin=.5); cloth(lambda t: (.2, WW + .03), -.02, 1.32, m, .09, 9, .012, 5)
    elif i == 11: m = dress('mustard', (.60, .36, .10)); rod(); [cloth(tied(s, .58, .26, .1), -.02, 1.33, m, seed=s + 2, folds=5) for s in (-1, 1)]; sill(); geranium(.43, .1, .02, (.75, .72, .66))
    snap(f'd{i}', WW, HH, 512, True)
def room(i):
    start(); W.R.seed(40 + i); w = C.scene.world.node_tree.nodes['Background'].inputs; w[0].default_value = (.85, .92, 1, 1); w[1].default_value = .5; lamp(1.35, -2.4, 1.5, 2.4, 1.6, 42, (.92, .96, 1), rx=math.radians(88)); c = [(.50, .56, .54), (.66, .58, .42), (.60, .60, .56), (.34, .42, .46)][i]
    box(-2, 5, .30, .33, -.3, 3, mat('wallp', c, .9, bump=.2, scale=7), 0); box(-2, 5, .27, .3, -.3, .02 if i != 1 else -.1, wood((.5, .46, .4)), 0); tr = mat('trim', (.70, .68, .62), .5); box(-2, 5, .26, .3, 2.52, 2.7, tr, .01)
    if i == 0:   # a bedroom
        m = wood((.30, .17, .09)); box(.5, 1.95, .1, .16, 0, 1.0, m, .03); [tube([(.55 + k * .225, .06, .1), (.55 + k * .225, .06, .9)], .014, m) for k in range(7)]; q = mat('quilt', (.62, .60, .55), .9, bump=.6, scale=14); box(.45, 2.0, -1.6, .1, .0, .34, q, .08); [box(.6 + k * .68, 1.18 + k * .68, -.22, .02, .34, .62, mat('pillow', (.76, .74, .70), .9), .09) for k in (0, 1)]; box(2.12, 2.6, -.1, .25, 0, .5, m, .01); table_lamp(2.36, .05, .5, 1.2, 1.5); W.frame(1.22, .26, 1.35, W.picture(1), .8, .56); W.frame(.2, .26, 1.3, W.picture(2), .3, .4)
    elif i == 1:   # a kitchen
        m = mat('cab', (.28, .38, .36), .5); box(-.5, 3.2, -.25, .3, -.2, .78, m, .005); [box(-.48 + k * .5, -.02 + k * .5, -.268, -.25, -.1, .7, m, .008) for k in range(8)]; box(-.5, 3.2, -.3, .3, .78, .83, wood((.42, .27, .14)), .006); wd = wood((.5, .34, .2)); [box(-.5, 3.2, .0, .3, z - .025, z, wd) for z in (1.35, 1.75)]
        for z in (1.35, 1.75, .83):
            x = .05
            while x < 2.6: x += pick([W.mug, W.bowl, W.vase, W.plates, W.jar])(x + .07, .14, z) + R.uniform(.0, .14)
        tube([(1.35, -.3, 2.7), (1.35, -.3, 2.25)], .006, mat('wire', (.05, .05, .05))); lathe([(.02, .2), (.06, .17), (.17, .02), (.18, 0)], mat('enam', (.10, .22, .24), .3), (1.35, -.3, 2.05)); lathe([(0, .0), (.045, .03), (.03, .08)], mat('bulb', (1, .8, .5), emit=9), (1.35, -.3, 2.04)); lamp(1.35, -.3, 2.0, .2, .2, 7, (1, .78, .5))
    elif i == 2:   # a sitting room with a wall of books
        m = wood((.66, .62, .54)); [box(.1, 1.7, .0, .3, z - .024, z, m) for z in (.1, .45, .8, 1.15, 1.5, 1.85, 2.2)]; [box(x - .014, x + .014, .0, .3, 0, 2.2, m) for x in (.1, .9, 1.7)]
        for z in (.1, .45, .8, 1.15, 1.5, 1.85):
            for x in (.12, .92): W.books(x, .15, z, .75 - R.uniform(0, .25), .29)
        box(1.5, 2.9, -.5, .1, 0, .42, mat('sofa', (.30, .17, .12), .9, bump=.3, scale=60), .08); box(1.5, 2.9, -.1, .15, .3, .82, mat('sofa', (.30, .17, .12), .9, bump=.3, scale=60), .09); box(1.7, 2.1, -.28, -.1, .42, .78, mat('cush', (.60, .40, .10), .9), .08); W.frame(2.25, .26, 1.2, W.picture(5), .72, .54); tube([(1.95, -.1, .4), (1.95, -.1, 1.25)], .01, mat('brass', (.5, .36, .14), .3, .8)) if 0 else None; table_lamp(2.6, .2, .82, 1, 1.4)
    else:   # a stair hall: a door, a stair rail, coats
        box(.35, 1.2, .25, .29, 0, 2.05, tr, .006); [box(.45 + (k % 2) * .36, .74 + (k % 2) * .36, .235, .25, [.15, 1.05][k // 2], [.95, 1.92][k // 2], mat('doorp', (.60, .58, .53), .5), .012) for k in range(4)]; lathe([(0, 0), (.028, .01), (.02, .04)], mat('brass', (.5, .36, .14), .3, .8), (1.12, .2, 1.0)).rotation_euler = (math.pi / 2, 0, 0); m = wood((.34, .2, .11)); box(1.5, 2.6, .24, .28, 1.52, 1.62, m)
        for k in range(4): x = 1.62 + k * .27; c = pick([(.10, .14, .2), (.55, .42, .1), (.35, .1, .08), (.3, .32, .26)]); tube([(x, .2, 1.56), (x, .12, 1.56), (x, .11, 1.6)], .008, mat('brass', (.5, .36, .14), .3, .8)); cloth(lambda t, x=x: (x - .05 - .08 * smooth(t * 4), x + .05 + .08 * smooth(t * 4)), .75 - R.uniform(0, .15), 1.57, dress('coat%d' % k, c), .13, 3, .03, k)
        W.frame(2.05, .26, 1.85, W.picture(0), .5, .36)
    snap(f'r{i}', 2.7, 2.7, 768, False)
lamp = W.lamp; shell = W.shell; frame = W.frame
for n in ALL: (window if n[0] == 'd' else room)(int(n[1:])); print('done', n, flush=True)
