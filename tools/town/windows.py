# What stands in the shop windows of Provincetown: models shelves, pottery, books, shirts, a bar and paintings, and takes one straight picture of the back wall (4 m wide, 2.8 m high) and one of the display in the window (4 m wide, 1.25 m high, cut out) for each kind of shop.
#   python windows.py <out folder> [names]      (Python with Blender as a module)
import bpy, math, sys, os, random, numpy as np
from mathutils import Vector, noise
OUT = sys.argv[1]; WANT = sys.argv[2].split(',') if len(sys.argv) > 2 else ['pots', 'shore', 'clothes', 'books', 'cafe', 'art']; os.makedirs(OUT, exist_ok=True); D = bpy.data; C = bpy.context
def start():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = C.scene; s.render.engine = 'CYCLES'; p = C.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    s.cycles.device = 'GPU'; s.cycles.samples = 300; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.cycles.max_bounces = 6; s.cycles.caustics_reflective = s.cycles.caustics_refractive = False; s.cycles.sample_clamp_indirect = 6; s.view_settings.view_transform = 'Standard'; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    w = D.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, .93, .84, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .32; MATS.clear(); R.seed(7)
R = random.Random(7); MATS = {}
DYE = [(.70,.60,.44),(.74,.72,.67),(.035,.055,.13),(.34,.055,.045),(.20,.26,.15),(.40,.31,.19),(.06,.06,.065),(.22,.38,.50),(.55,.34,.07),(.58,.21,.14),(.07,.24,.24),(.17,.09,.05)]
GLAZE = [(.50,.55,.52),(.10,.22,.30),(.62,.56,.45),(.16,.30,.27),(.45,.20,.10),(.72,.70,.64),(.06,.09,.16),(.38,.42,.30),(.30,.36,.42)]
def mat(key, c, rough=.6, metal=0, two=None, scale=8, glass=0, emit=0, img=None, bump=0, stretch=(1, 1, 1)):
    k = (key, tuple(c), rough, two, img)
    if k in MATS: return MATS[k]
    m = D.materials.new(key); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if glass: b.inputs['Transmission Weight'].default_value = glass; b.inputs['IOR'].default_value = 1.4
    if emit: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = emit
    if img: t = N.new('ShaderNodeTexImage'); t.image = D.images.load(img, check_existing=True); L.new(t.outputs[0], b.inputs['Base Color'])
    if two or bump:
        g = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 6; L.new(g.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], n.inputs['Vector'])
        if two: r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .36; r.color_ramp.elements[1].position = .64; r.color_ramp.elements[0].color = (*c, 1); r.color_ramp.elements[1].color = (*two, 1); L.new(n.outputs[0], r.inputs[0]); L.new(r.outputs[0], b.inputs['Base Color'])
        if bump: q = N.new('ShaderNodeBump'); q.inputs['Strength'].default_value = bump; q.inputs['Distance'].default_value = .004; L.new(n.outputs[0], q.inputs['Height']); L.new(q.outputs[0], b.inputs['Normal'])
    MATS[k] = m; return m
def obj(v, f, m, smooth=True, loc=(0, 0, 0), uv=None):
    me = D.meshes.new('m'); me.from_pydata(v, [], f); me.materials.append(m)
    if uv: l = me.uv_layers.new(); [setattr(l.data[i], 'uv', uv[me.loops[i].vertex_index]) for i in range(len(me.loops))]
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.update(); o = D.objects.new('o', me); o.location = loc; C.scene.collection.objects.link(o); return o
def box(x0, x1, y0, y1, z0, z1, m, bev=.004):
    o = obj([(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, False)
    if bev: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 3
    return o
def lathe(p, m, loc, n=36, wob=0):
    v = []; f = []; s = R.random() * 9
    for i, (r, z) in enumerate(p):
        for k in range(n): a = k / n * math.tau; q = 1 + wob * noise.noise(Vector((math.cos(a) * 1.3 + s, math.sin(a) * 1.3, z * 9))); v.append((math.cos(a) * r * q, math.sin(a) * r * q, z))
        if i: f += [((i - 1) * n + k, (i - 1) * n + (k + 1) % n, i * n + (k + 1) % n, i * n + k) for k in range(n)]
    return obj(v, f, m, True, loc)
def tube(p, r, m, n=8):
    v = []; f = []
    for i, a in enumerate(p):
        a = Vector(a); d = (Vector(p[min(i + 1, len(p) - 1)]) - Vector(p[max(0, i - 1)])).normalized(); u = d.cross(Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))).normalized(); w = d.cross(u); v += [tuple(a + (u * math.cos(k / n * math.tau) + w * math.sin(k / n * math.tau)) * r) for k in range(n)]
        if i: f += [((i - 1) * n + k, (i - 1) * n + (k + 1) % n, i * n + (k + 1) % n, i * n + k) for k in range(n)]
    return obj(v, f, m)
wood = lambda c=(.36, .22, .12): mat('wood', c, .55, two=tuple(q * .55 for q in c), scale=5, bump=.25, stretch=(1, 8, 12)); pick = R.choice
def glaze(): a = pick(GLAZE); b = pick(GLAZE); return mat('glaze', a, .18, two=tuple(x * .6 + y * .4 for x, y in zip(a, b)), scale=R.choice((9, 16, 24)), stretch=(.4, .4, 1))
# ---- things that stand on a shelf: each gives back how much room it takes
def mug(x, y, z): m = glaze(); r = R.uniform(.038, .046); h = R.uniform(.085, .10); lathe([(0, .004), (r * .9, 0), (r, .012), (r, h), (r * .93, h), (r * .9, .012), (0, .012)], m, (x, y, z)); a = R.choice((-1, 1)) * R.uniform(.1, .7); tube([(x + math.cos(a) * r * .95 * (1 if a > 0 else -1) + math.copysign(.03 * math.sin(t), a), y - .01, z + h * .5 + math.cos(t) * .03) for t in np.linspace(.15, 3, 8)], .005, m); return .125
def bowl(x, y, z): r = R.uniform(.07, .12); m = glaze(); n = R.randint(1, 4); [lathe([(0, .004), (r * .45, 0), (r * .5, .01), (r * .85, .045), (r, .08), (r * .96, .08), (r * .8, .05), (0, .018)], m, (x, y, z + i * .022)) for i in range(n)]; return r * 2 + .03
def vase(x, y, z): k = R.uniform(.7, 1.25); t = R.randrange(4); P = [[(.0, 0), (.045, 0), (.085, .06), (.095, .13), (.05, .21), (.03, .25), (.042, .29), (.036, .29), (.02, .25)], [(0, 0), (.06, 0), (.07, .02), (.055, .2), (.075, .3), (.068, .3), (.05, .2)], [(0, 0), (.05, 0), (.11, .09), (.105, .15), (.04, .2), (.045, .22), (.038, .22), (.03, .19)], [(0, 0), (.035, 0), (.045, .03), (.04, .22), (.02, .28), (.02, .36), (.027, .37), (.016, .37)]][t]; lathe([(a * k, b * k) for a, b in P], glaze(), (x, y, z)); return max(a for a, _ in P) * 2 * k + .04
def plates(x, y, z): r = .125; m = glaze(); o = lathe([(0, 0), (r * .6, .002), (r, .02), (r, .024), (r * .6, .008), (0, .007)], m, (x, y + .05, z + r)); o.rotation_euler = (math.radians(78), 0, R.uniform(-.2, .2)); return r * 2 + .03
def candle(x, y, z):
    n = R.randint(2, 4)
    for i in range(n): r = R.uniform(.028, .042); h = R.uniform(.07, .2); q = pick([(.78, .72, .58), (.68, .30, .22), (.28, .42, .46), (.50, .56, .40), (.70, .62, .70)]); lathe([(0, 0), (r, 0), (r, h), (r * .8, h + .003), (0, h - .004)], mat('wax', q, .45), (x + (i - (n - 1) / 2) * .09, y + R.uniform(-.03, .03), z)); tube([(x + (i - (n - 1) / 2) * .09, y, z + h), (x + (i - (n - 1) / 2) * .09, y, z + h + .014)], .0016, mat('wick', (.03, .03, .03)))
    return n * .09 + .03
def jar(x, y, z):
    r = .04; h = .11; c = pick([(.45, .05, .03), (.55, .28, .02), (.32, .02, .10), (.60, .45, .12), (.12, .20, .04)]); lathe([(0, 0), (r, 0), (r, h * .82), (r * .8, h * .92), (r * .8, h)], mat('jam', c, .12), (x, y, z)); lathe([(0, h * 1.13), (r * .86, h * 1.12), (r * .88, h * .98), (r * .8, h * .97)], mat('lid', pick([(.55, .45, .25), (.62, .62, .60), (.5, .06, .05)]), .35, .6), (x, y, z)); m = mat('label', (.72, .68, .56), .7); v = []; f = []
    for i in range(9): a = -math.pi / 2 + (i / 8 - .5) * 1.7; v += [(math.cos(a) * r * 1.02, math.sin(a) * r * 1.02, h * .2), (math.cos(a) * r * 1.02, math.sin(a) * r * 1.02, h * .66)]
    f = [(i * 2, i * 2 + 2, i * 2 + 3, i * 2 + 1) for i in range(8)]; obj(v, f, m, True, (x, y, z)); return .092
def light(x, y, z):   # a small lighthouse of wood
    h = R.uniform(.2, .34); r = h * .17; c = pick([(.48, .04, .03), (.03, .07, .20), (.05, .05, .05)]); n = 5
    for i in range(n): a = r * (1 - .09 * i); b = r * (1 - .09 * (i + 1)); lathe([(a, h * .7 * i / n), (b, h * .7 * (i + 1) / n)], mat('lh', (.74, .72, .66) if i % 2 == 0 else c, .5), (x, y, z))
    lathe([(0, h * .7), (r * .8, h * .7), (r * .8, h * .73), (r * .4, h * .73), (r * .4, h * .86), (r * .52, h * .86), (0, h)], mat('lt', c, .45), (x, y, z)); box(x - r * 1.3, x + r * 1.3, y - r * 1.3, y + r * 1.3, z - .0, z + .012, wood()); return r * 2 + .07
def boat(x, y, z):
    L = R.uniform(.2, .34); m = mat('hull', pick([(.05, .09, .2), (.45, .05, .04), (.7, .68, .6), (.05, .2, .18)]), .35); v = []; f = []; n = 14
    for i in range(n + 1): t = i / n * 2 - 1; w = .12 * L * (1 - abs(t) ** 2.4) + .001; v += [(t * L / 2, -w, .075 * L * (2.6 + t * t)), (t * L / 2 * .9, 0, .05 * L * (1 + t * t)), (t * L / 2, w, .075 * L * (2.6 + t * t))]
    for i in range(n): a = i * 3; f += [(a, a + 3, a + 4, a + 1), (a + 1, a + 4, a + 5, a + 2), (a, a + 2, a + 5, a + 3)]
    o = obj(v, f, m, True, (x, y, z)); tube([(x, y, z + .1 * L), (x, y, z + 1.35 * L)], .003, wood((.5, .34, .2))); s = mat('sail', (.74, .70, .60), .8); obj([(.012, 0, .32 * L), (-.44 * L, .01, .34 * L), (.008, .0, 1.3 * L)], [(0, 1, 2)], s, False, (x, y, z)); obj([(.02, 0, .34 * L), (.42 * L, .01, .32 * L), (.012, 0, 1.15 * L)], [(0, 1, 2)], s, False, (x, y, z)); box(x - .05, x + .05, y - .03, y + .03, z, z + .06 * L, wood()); return L + .04
def shell(x, y, z):
    n = 26; k = R.uniform(.05, .085); v = []; f = []; m = mat('shell', (.68, .50, .38), .35, two=(.74, .68, .58), scale=30); w = 9
    for i in range(n): a = i / n * math.tau * 2.6; g = .86 ** (i / 2.1); c = Vector((math.cos(a) * k * .55 * g, math.sin(a) * k * .55 * g, k * (1.35 - 1.5 * g) + k)); v += [tuple(c + Vector((math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b))) * k * .62 * g) for b in np.linspace(0, math.tau, w, False)]
    f = [(i * w + j, i * w + (j + 1) % w, (i + 1) * w + (j + 1) % w, (i + 1) * w + j) for i in range(n - 1) for j in range(w)]; o = obj(v, f, m, True, (x, y, z + k * .35)); o.rotation_euler = (R.uniform(.9, 1.6), R.uniform(-.4, .4), R.uniform(0, 6)); return k * 2.2 + .03
def basket(x, y, z): r = R.uniform(.09, .13); h = R.uniform(.1, .17); m = mat('reed', (.46, .31, .15), .7, two=(.25, .15, .07), scale=40, bump=.9, stretch=(1, 1, 5)); lathe([(0, 0), (r * .8, 0), (r, h), (r * 1.03, h + .006), (r * .95, h), (r * .76, .01)], m, (x, y, z), 40, .03); c = pick(DYE); [lathe([(0, 0), (.035, .02), (.045, .045), (.03, .075), (0, .085)], mat('soap', tuple(.25 + .6 * q for q in c), .6), (x + R.uniform(-.06, .06), y + R.uniform(-.05, .05), z + h * .72)) for _ in range(9)]; return r * 2 + .05
def frame(x, y, z, pic, w, h, m=None, mount=.0): m = m or wood(pick([(.30, .18, .10), (.62, .58, .50), (.05, .045, .04)])); t = .016; o = [box(x - w / 2 - t, x + w / 2 + t, y - .01, y + .012, z - t, z, m), box(x - w / 2 - t, x + w / 2 + t, y - .01, y + .012, z + h, z + h + t, m), box(x - w / 2 - t, x - w / 2, y - .01, y + .012, z, z + h, m), box(x + w / 2, x + w / 2 + t, y - .01, y + .012, z, z + h, m)]; obj([(x - w / 2, y, z), (x + w / 2, y, z), (x + w / 2, y, z + h), (x - w / 2, y, z + h)], [(0, 1, 2, 3)], mat('pic', (1, 1, 1), .5, img=pic), False, uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
def small(x, y, z): w = R.uniform(.11, .17); h = w * R.uniform(.75, 1.2); frame(x, y + .03, z + .018, picture(), w, h); return w + .07
def books(x, y, z, room, top, lean=True):
    while room > .05:
        w = R.uniform(.012, .042); h = min(top, R.uniform(.17, .27)); d = R.uniform(.12, .17); c = pick(DYE + [(.6, .55, .42), (.5, .1, .08), (.1, .2, .32)]); box(x, x + w - .0015, y - d / 2, y + d / 2, z, z + h, mat('book', tuple(q * R.uniform(.7, 1.15) for q in c), .5), .003)
        if R.random() < .7: box(x + w * .12, x + w * .88, y - d / 2 - .0008, y - d / 2 + .001, z + h * .62, z + h * R.uniform(.72, .9), mat('title', pick([(.72, .66, .5), (.6, .45, .12), (.08, .07, .06)]), .6), 0)
        if R.random() < .4: box(x + w * .1, x + w * .9, y - d / 2 - .0008, y - d / 2 + .001, z + h * .1, z + h * .16, mat('title', (.66, .6, .45), .6), 0)
        x += w; room -= w
        if R.random() < .05: x += .05; room -= .05
def picture(kind=None):   # small paintings of sea, sand, boats and houses
    from PIL import Image, ImageDraw, ImageFilter
    picture.n = getattr(picture, 'n', 0) + 1; f = f'{OUT}/pic{picture.n}.png'; W, H = 300, 240; im = Image.new('RGB', (W, H)); g = ImageDraw.Draw(im); k = kind if kind is not None else R.randrange(6); sky = pick([((120, 160, 190), (215, 215, 200)), ((214, 120, 80), (240, 200, 140)), ((70, 90, 120), (170, 175, 180)), ((160, 190, 200), (236, 226, 200)), ((230, 170, 160), (245, 225, 190))]); hz = int(H * R.uniform(.38, .62))
    for y in range(H):
        t = min(1, y / hz); c = [a + (b - a) * t for a, b in zip(*sky)]
        if y > hz: t = (y - hz) / (H - hz); a, b = ((60, 105, 125), (30, 70, 90)) if k != 3 else ((196, 170, 120), (222, 200, 150)); c = [p + (q - p) * t for p, q in zip(a, b)]
        g.line([(0, y), (W, y)], fill=tuple(int(q) for q in c))
    for _ in range(260): x = R.randrange(W); y = R.randrange(H); w = R.randint(8, 46); p = im.getpixel((x, y)); d = R.randint(-20, 20); g.line([(x, y), (min(W - 1, x + w), y + R.randint(-2, 2))], fill=tuple(max(0, min(255, q + d)) for q in p), width=R.randint(2, 6))
    if k in (0, 4):
        for _ in range(R.randint(1, 3)): x = R.randint(40, W - 60); s = R.randint(26, 60); y = hz + R.randint(0, 30); g.polygon([(x, y), (x + s * .5, y), (x + s * .1, y - s)], fill=(240, 236, 222)); g.polygon([(x - s * .4, y), (x - s * .04, y), (x + s * .04, y - s * .85)], fill=(226, 216, 196)); g.polygon([(x - s * .5, y + 2), (x + s * .6, y + 2), (x + s * .4, y + s * .16), (x - s * .3, y + s * .16)], fill=pick([(120, 40, 35), (40, 50, 70), (230, 226, 210)]))
    if k in (1, 3): x = R.randint(50, W - 110); g.rectangle([x, hz - 50, x + 62, hz + 12], fill=(226, 222, 208)); g.polygon([(x - 6, hz - 50), (x + 31, hz - 86), (x + 68, hz - 50)], fill=(96, 84, 80)); [g.rectangle([x + a, hz - 32, x + a + 12, hz - 14], fill=(50, 66, 82)) for a in (10, 38)]
    if k == 2: [g.ellipse([x - r, y - r, x + r, y + r], fill=c) for x, y, r, c in [(R.randint(60, W - 60), R.randint(50, H - 50), R.randint(16, 44), pick([(190, 60, 50), (232, 180, 70), (240, 236, 226), (40, 70, 110), (70, 120, 110)])) for _ in range(9)]]
    if k == 5: x = W * .55; g.polygon([(x - 13, hz + 10), (x + 13, hz + 10), (x + 8, hz - 80), (x - 8, hz - 80)], fill=(236, 232, 220)); [g.rectangle([x - 11 + i, hz - 20 - i * 24, x + 11 - i, hz - 8 - i * 24], fill=(170, 50, 44)) for i in range(3)]; g.rectangle([x - 7, hz - 96, x + 7, hz - 80], fill=(60, 50, 50))
    im = im.filter(ImageFilter.GaussianBlur(1.1)); a = np.asarray(im).astype(float); rg = np.random.default_rng(picture.n); n = np.asarray(Image.fromarray((rg.random((60, 75)) * 255).astype(np.uint8)).resize((W, H), 3)).astype(float) / 255 - .5; Image.fromarray(np.clip(a * (1 + n[..., None] * .07), 0, 255).astype(np.uint8)).save(f); return f
def shirtpic(i):
    from PIL import Image, ImageDraw, ImageFont
    f = f'{OUT}/tee{i}.png'; im = Image.new('RGB', (512, 640)); g = ImageDraw.Draw(im); base, ink, words, art = [((236, 234, 226), (34, 62, 92), ['CAPE', 'COD'], 'sun'), ((28, 42, 68), (236, 230, 214), ['LANDS', 'END'], 'bars'), ((196, 84, 62), (246, 236, 214), ['PTOWN'], 'whale'), ((120, 156, 160), (250, 246, 236), ['TIP OF', 'THE CAPE'], 'sun'), ((222, 190, 110), (60, 50, 40), ['LOW', 'TIDE'], 'bars'), ((70, 78, 74), (232, 220, 190), ['HARBOR', 'DAYS'], 'whale'), ((232, 176, 184), (80, 40, 70), ['SEA', 'LEGS'], 'sun')][i % 7]; im.paste(base, (0, 0, 512, 640)); ft = ImageFont.truetype('C:/Windows/Fonts/georgiab.ttf', 64)
    if art == 'sun': g.pieslice([176, 150, 336, 310], 180, 360, fill=ink); [g.rectangle([176 + k * 9, 236 + k * 13, 336 - k * 9, 241 + k * 13], fill=ink) for k in range(1, 5)]
    elif art == 'bars': [g.rectangle([156, 170 + k * 26, 356, 183 + k * 26], fill=ink) for k in range(4)]
    else: g.ellipse([170, 190, 320, 262], fill=ink); g.polygon([(306, 226), (350, 184), (372, 196), (344, 226), (376, 244), (346, 254)], fill=ink)
    for k, w in enumerate(words): g.text((256, 330 + k * 66), w, font=ft, fill=ink, anchor='mm')
    im.save(f); return f
def shirt(x, y, z, i, s=1, plain=None):   # seen from the front, on a hanger or a bust
    m = mat('tee', (1, 1, 1), .85, img=shirtpic(i), bump=.3, scale=60) if plain is None else mat('cloth', plain, .85, bump=.3, scale=60); nu, nv = 30, 40; v = []; uv = []; sd = R.random() * 50
    for j in range(nv + 1):
        t = j / nv; h = t * .68; w = (.235 + .012 * math.sin(t * 5)) * (1 if t < .84 else 1 - (t - .84) / .16 * .62) if t > .1 else .245
        for q in range(nu + 1): u = q / nu * 2 - 1; fold = .012 * noise.noise(Vector((u * 3.2 + sd, t * 1.1, sd))) + .007 * noise.noise(Vector((u * 8 + sd, t * 2.3, 3))); v.append((u * w, -.075 * math.sqrt(max(0, 1 - u * u * .96)) * (.75 + .25 * t) - fold * (1.3 - t), h + (-.03 * max(0, 1 - (u / .3) ** 2) if j == nv else 0))); uv.append((.5 + u * w / .5, t))
    f = [(j * (nu + 1) + q, j * (nu + 1) + q + 1, (j + 1) * (nu + 1) + q + 1, (j + 1) * (nu + 1) + q) for j in range(nv) for q in range(nu)]; o = obj(v, f, m, True, (x, y, z), uv); o.scale = (s, s, s)
    for e in (-1, 1):
        v = []; uv = []
        for j in range(9):
            t = j / 8
            for q in range(13): a = q / 12 * math.pi; c = Vector((e * (.185 + .125 * t), 0, .60 - .135 * t)); r = .078 - .008 * t; p = c + Vector((e * math.cos(a) * r * .62, -math.sin(a) * r * .62, math.cos(a) * r * .9)); p.y -= .006 * noise.noise(Vector((t * 5, a * 2, sd + e))); v.append(tuple(p)); uv.append((.06 + .1 * t, .9))
        o = obj(v, [(j * 13 + q, j * 13 + q + 1, (j + 1) * 13 + q + 1, (j + 1) * 13 + q) for j in range(8) for q in range(12)], m, True, (x, y, z), uv); o.scale = (s, s, s)
def hanging(x, y, z, c, l, w=.05):   # on a rail, seen from its side
    v = []; f = []; n = 18; h = 14; sd = R.random() * 99; d = .19
    for j in range(h + 1):
        t = j / h
        for k in range(n): a = k / n * math.tau; e = (.35 + .65 * min(1, t * 5)) * (1 + .25 * t); q = 1 + .5 * noise.noise(Vector((math.cos(a) * 2 + sd, math.sin(a) * 2, t * 2))); v.append((math.cos(a) * w * .5 * e * q + .01 * noise.noise(Vector((sd, t * 3, 0))), math.sin(a) * d * (.4 + .6 * min(1, t * 7)) * q, -t * l))
    f = [(j * n + k, (j + 1) * n + k, (j + 1) * n + (k + 1) % n, j * n + (k + 1) % n) for j in range(h) for k in range(n)]; obj(v, f, mat('cloth', c, .85, bump=.35, scale=40), True, (x, y, z)); tube([(x, y, z - .005), (x, y, z + .03), (x, y + .012, z + .045)], .002, mat('wire', (.5, .5, .5), .3, 1))
def folded(x, y, z, n=None, top=.3):
    c = pick(DYE); w = .24
    for i in range(n or R.randint(3, 8)):
        if R.random() < .35: c = pick(DYE)
        e = R.uniform(-.006, .006); h = R.uniform(.022, .03)
        if h + .002 > top: break
        box(x - w / 2 + e, x + w / 2 + e, y - .15 + e, y + .14, z, z + h, mat('cloth', tuple(q * R.uniform(.85, 1.1) for q in c), .88, bump=.3, scale=50), h * .46); z += h + .001; top -= h
    return w + .04
def hat(x, y, z): m = mat('straw', (.56, .42, .22), .75, two=(.40, .28, .13), scale=60, bump=.8, stretch=(1, 1, 6)); lathe([(.19, .012), (.165, 0), (.095, .012), (.088, .07), (.07, .11), (0, .118)], m, (x, y, z), 48, .05); lathe([(.0965, .016), (.0925, .045)], mat('band', pick([(.03, .04, .09), (.4, .05, .05), (.05, .05, .05)]), .6), (x, y, z), 48); return .4
def tote(x, y, z): w = .17; h = .36; c = pick([(.66, .60, .46), (.05, .09, .18), (.50, .12, .09)]); o = box(x - w, x + w, y - .035, y + .035, z, z + h, mat('canvas', c, .9, bump=.5, scale=90), .03); box(x - w * 1.005, x + w * 1.005, y - .037, y + .037, z, z + .09, mat('canvas', pick([(.05, .09, .18), (.5, .12, .09), (.3, .2, .1)]), .9, bump=.5, scale=90), .03); [tube([(x - .08, y - s * .03, z + h - .03)] + [(x - math.cos(t) * .08, y - s * .03, z + h + math.sin(t) * .13) for t in np.linspace(.1, 3.04, 10)] + [(x + .08, y - s * .03, z + h - .03)], .006, mat('strap', (.3, .2, .1), .7)) for s in (-1, 1)]; return w * 2 + .05
def bottle(x, y, z): c = pick([(.02, .07, .025), (.10, .03, .008), (.55, .55, .5), (.30, .12, .02), (.02, .05, .10)]); k = R.uniform(.9, 1.15); r = .036; lathe([(0, 0), (r, 0), (r, .17 * k), (r * .45, .22 * k), (r * .38, .29 * k), (r * .46, .292 * k), (r * .46, .302 * k), (0, .302 * k)], mat('btl', c, .08), (x, y, z)); lathe([(r * 1.015, .04 * k), (r * 1.015, .12 * k)], mat('lab', pick([(.7, .66, .52), (.5, .08, .05), (.05, .05, .05), (.6, .5, .2)]), .6), (x, y, z)); return .084
def glassy(x, y, z): r = .034; lathe([(0, .003), (r * .8, 0), (r, .1), (r * .94, .1), (r * .74, .006), (0, .008)], mat('gl', (.55, .6, .6), .05, glass=.6), (x, y, z), 24); return .08
def fill(x0, x1, y, z, top, kinds):
    x = x0 + .04
    while True:
        k = pick(kinds); n = R.randint(1, 3) if k in (vase, bowl, plates, boat, basket, light, hat, small, tote) else R.randint(3, 6)
        for _ in range(n):
            a = len(C.scene.collection.objects); w = k(0, 0, 0); new = list(C.scene.collection.objects)[a:]
            C.view_layer.update(); hi = max((o.matrix_world @ Vector(c)).z for o in new for c in o.bound_box)
            if x + w > x1 - .02 or hi > top - .03:
                [D.objects.remove(o) for o in new]
                if x + w > x1 - .02: fill.miss = getattr(fill, 'miss', 0) + 1
                break
            for o in new: o.location.x += x + w / 2; o.location.y += y + R.uniform(-.02, .02); o.location.z += z
            x += w * R.uniform(1.0, 1.12)
        x += R.uniform(.01, .05)
        if x > x1 - .12: break
def shelves(rows, kinds, c=(.36, .22, .12), back=(.42, .36, .27), bays=3, foot=.0):
    box(-4, 8, .33, .36, 0, 2.9, mat('back', back, .8, two=tuple(q * .86 for q in back), scale=3, bump=.2, stretch=(6, 1, .5)), 0); m = wood(c)
    for i in range(-bays, bays * 2 + 1): x = i * 4 / bays; box(x - .016, x + .016, 0, .33, 0, rows[-1] + .02, m)
    for z in rows: box(-4, 8, 0, .33, z - .024, z, m)
    for a, b in zip(rows, rows[1:]):
        for i in range(bays): fill(i * 4 / bays + .02, (i + 1) * 4 / bays - .02, .16, a, b - a, kinds)
def lamp(x, y, z, sx, sy, p, c=(1, .86, .68), rx=0): l = D.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = p; l.color = c; o = D.objects.new('a', l); o.location = (x, y, z); o.rotation_euler = (rx, 0, 0); C.scene.collection.objects.link(o)
def shoot(name, h, clear):
    c = D.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = 4; o = D.objects.new('c', c); o.location = (2, -6, h / 2); o.rotation_euler = (math.pi / 2, 0, 0); C.scene.collection.objects.link(o); s = C.scene; s.camera = o; s.render.resolution_x = 2048; s.render.resolution_y = round(2048 * h / 4); s.render.film_transparent = clear; s.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)
def light_wall(): [lamp(2, -1.1, 2.75, 11, .25, 105, rx=math.radians(30)), lamp(2, -3, 1.4, 11, 2.4, 60, (.92, .96, 1), rx=math.radians(90))]
def light_front(): [lamp(2, -.35, 1.9, 11, .3, 60, rx=math.radians(8)), lamp(2, -2.5, 1.3, 11, 2, 70, (.95, .98, 1), rx=math.radians(80))]
def floorboard(c=(.55, .48, .38)): box(-4, 8, -.2, .3, -.05, 0, wood(c), 0)
def bust(x, i, plain=None): m = mat('bust', (.62, .54, .42), .8, bump=.3, scale=70); lathe([(0, .76), (.045, .755), (.05, .69), (.07, .66)], m, (x, .0, .12), 30); tube([(x, 0, 0), (x, 0, .3)], .012, mat('steel', (.4, .4, .4), .3, 1)); lathe([(0, .012), (.12, .01), (.13, 0)], mat('steel', (.4, .4, .4), .3, 1), (x, 0, 0)); shirt(x, 0, .12, i, 1, plain)
def wall(name):
    start(); light_wall()
    if name == 'pots': shelves([.1, .5, .9, 1.28, 1.66, 2.06, 2.5], [mug, mug, bowl, vase, vase, plates, candle])
    elif name == 'shore': shelves([.1, .52, .96, 1.36, 1.74, 2.14, 2.6], [light, boat, shell, jar, jar, candle, basket, small, hat, tote, mug], (.60, .56, .48), (.34, .42, .44))
    elif name == 'books':
        box(-4, 8, .30, .33, 0, 2.9, wood((.16, .10, .06)), 0); rows = [.08, .40, .71, 1.01, 1.31, 1.61, 1.91, 2.21, 2.5]; m = wood((.22, .13, .07)); [box(-4, 8, .04, .30, z - .022, z, m) for z in rows]; [box(i * .8 - .014, i * .8 + .014, .03, .30, 0, 2.52, m) for i in range(-5, 11)]
        for a, b in zip(rows, rows[1:]):
            for i in range(5):
                if R.random() < .16: x = i * .8 + .05; n = 0; [(frame(x + .09 + k * .22, .17, a + .015, picture(), .15, .21, mat('cover', pick(DYE), .4))) for k in range(3)]
                else: books(i * .8 + .018, .17, a, .8 - .04 - (R.uniform(.05, .2) if R.random() < .3 else 0), b - a - .04)
    elif name == 'clothes':
        box(-4, 8, .30, .33, 0, 2.9, mat('plaster', (.56, .52, .44), .85, bump=.3, scale=8), 0); st = mat('steel', (.5, .5, .5), .3, 1); m = wood((.5, .38, .25)); [box(-4, 8, .0, .3, z - .025, z, m) for z in (.12, .48, 2.42)]
        for x in np.arange(.16, 3.9, .285): [folded(x, .15, z, top=t) for z, t in ((.12, .26),)]
        for x in np.arange(.16, 3.9, .285): folded(x, .15, .48, R.randint(2, 5), .2)
        for i, z in ((0, 1.62), (1, 1.62)):
            tube([(i * 2 + .1, .1, z + .045), (i * 2 + 1.02, .1, z + .045)], .012, st); x = i * 2 + .15; c = pick(DYE)
            while x < i * 2 + 1.0: c = pick(DYE) if R.random() < .3 else c; hanging(x, .1, z, tuple(q * R.uniform(.85, 1.1) for q in c), R.uniform(.62, .8)); x += R.uniform(.035, .055)
        for i, x in enumerate((1.33, 1.78, 3.33, 3.78)): shirt(x - .02, .25, .95, i, .82); shirt(x - .02, .25, 1.66, i + 3, .82)
        [hat(x, .15, 2.42) for x in (.3, .75, 1.3, 1.9, 2.4, 2.9, 3.5)]; [shirt(x, .25, 1.72, k + 5, .82, pick(DYE)) for k, x in enumerate((.33, .8, 2.33, 2.8))]
    elif name == 'cafe':
        box(-4, 8, .3, .33, 0, 2.9, wood((.20, .125, .075)), 0); m = wood((.30, .17, .09)); [box(-4, 8, .02, .3, z - .03, z, m) for z in (1.25, 1.66, 2.06)]; box(-4, 8, -.25, .1, 0, 1.0, wood((.26, .15, .08)), 0); box(-4, 8, -.3, .12, 1.0, 1.05, mat('bar', (.10, .07, .05), .2)); [box(i * .5 - .22, i * .5 + .22, -.262, -.24, .12, .9, wood((.30, .18, .10)), .008) for i in range(-8, 16)]
        for z, t, k in ((1.25, .4, [glassy, mug]), (1.66, .4, [bottle]), (2.06, .5, [bottle, vase])): fill(0.02, 1.35, .16, z, t, k); fill(2.62, 3.98, .16, z, t, k)
        box(1.45, 2.52, -.03, .01, 1.28, 2.46, mat('slate', (.022, .024, .024), .8), .006); from PIL import Image, ImageDraw, ImageFont; im = Image.new('RGB', (900, 960), (26, 27, 27)); g = ImageDraw.Draw(im); ft = ImageFont.truetype('C:/Windows/Fonts/segoepr.ttf', 62); fs = ImageFont.truetype('C:/Windows/Fonts/segoepr.ttf', 44); g.text((450, 90), 'today', font=ft, fill=(232, 214, 160), anchor='mm')
        for i, t in enumerate(['chowder', 'lobster roll', 'fish and chips', 'oysters, half dozen', 'kale soup', 'blueberry pie', 'iced coffee']): g.text((70, 200 + i * 98), t, font=fs, fill=(222, 220, 210), anchor='lm'); g.text((830, 200 + i * 98), str([9, 28, 21, 19, 8, 7, 4][i]), font=fs, fill=(222, 220, 210), anchor='rm')
        im.save(f'{OUT}/menu.png'); obj([(1.48, -.033, 1.31), (2.49, -.033, 1.31), (2.49, -.033, 2.43), (1.48, -.033, 2.43)], [(0, 1, 2, 3)], mat('menu', (1, 1, 1), .8, img=f'{OUT}/menu.png'), False, uv=[(0, 0), (1, 0), (1, 1), (0, 1)]); st = mat('steel', (.5, .5, .48), .25, 1); box(1.5, 2.1, -.2, .08, 1.05, 1.22, st, .02); [tube([(1.65 + k * .3, -.21, 1.17), (1.65 + k * .3, -.3, 1.15)], .014, mat('grip', (.03, .02, .02), .4)) for k in range(2)]
    elif name == 'art':
        box(-4, 8, .3, .33, 0, 2.9, mat('plaster', (.72, .70, .65), .9, bump=.2, scale=8), 0); box(-4, 8, .28, .31, 0, .14, mat('base', (.6, .58, .52), .6)); x = .12
        for w, h, k in ((.95, .72, 1), (.5, .62, 2), (.62, .46, 0), (1.05, .78, 5)): frame(x + w / 2, .27, 1.52 - h / 2, picture(k), w, h); box(x + w + .03, x + w + .11, .285, .296, 1.3, 1.35, mat('card', (.75, .74, .7), .8), 0); x += w + .17
    shoot(name + '_wall', 2.8, False)
def front(name):
    start(); light_front()
    if name == 'pots': floorboard(); fill(.0, 3.98, .02, 0, .9, [vase, vase, bowl, plates, candle, mug])
    elif name == 'shore': floorboard((.66, .62, .54)); fill(.0, 3.98, .02, 0, .9, [boat, light, basket, shell, hat, tote, jar, small])
    elif name == 'books':
        floorboard((.3, .2, .12)); x = .05
        while x < 3.8:
            if R.random() < .6: w = R.uniform(.15, .2); frame(x + w / 2, .05, .02, picture(), w, w * 1.38, mat('cover', pick(DYE), .4)); x += w + .07
            else: n = R.randint(3, 7); w = .2; z = 0; [(box(x + R.uniform(-.01, .01), x + w + R.uniform(-.01, .02), -.06, .09, (q := z), (z := z + R.uniform(.018, .04)) - .001, mat('book', pick(DYE), .5), .003)) for _ in range(n)]; x += w + .07
    elif name == 'clothes': floorboard((.62, .58, .5)); [bust(.42 + i * .8, i + 1, None if i % 2 == 0 else pick(DYE)) for i in range(5)]; [folded(.82 + i * .8, -.02, 0, R.randint(3, 6)) for i in range(4)]
    elif name == 'cafe':
        m = wood((.34, .21, .12)); st = mat('iron', (.04, .04, .04), .5)
        for i in range(2):
            x = .55 + i * 2; box(x - .36, x + .36, -.3, .3, .72, .75, m); tube([(x, 0, 0), (x, 0, .72)], .03, st); lathe([(0, .02), (.2, .015), (.21, 0)], st, (x, 0, 0)); mug(x - .17, -.1, .75); mug(x + .12, .05, .75); jar(x - .02, .12, .75); lathe([(0, 0), (.03, 0), (.035, .05), (.018, .1), (.02, .12)], glaze(), (x + .0, -.12, .75)); [(tube([(x, -.12, .86), (x + math.sin(q) * .06, -.12 + math.cos(q) * .03, .86 + .16)], .002, mat('stem', (.05, .16, .04))), lathe([(0, 0), (.02, .008), (.014, .02), (0, .024)], mat('petal', pick([(.7, .5, .05), (.6, .1, .2), (.72, .7, .65)]), .6), (x + math.sin(q) * .06, -.12 + math.cos(q) * .03, 1.01))) for q in np.linspace(0, 6, 7)]
            for e in (-1, 1): c = x + e * .68; box(c - .19, c + .19, -.19, .19, .43, .46, m, .01); [tube([(c + a * .16, b * .16, 0), (c + a * .15, b * .15, .43)], .013, m) for a in (-1, 1) for b in (-1, 1)]; [tube([(c + e * .17, b, .45), (c + e * .21, b, .9)], .011, m) for b in (-.15, -.05, .05, .15)]; box(c + e * .2 - .012, c + e * .2 + .012, -.18, .18, .86, .94, m, .006)
    elif name == 'art': floorboard((.7, .68, .62)); [(box(x - .15, x + .15, -.12, .14, 0, h, mat('plinth', (.72, .7, .65), .7)), vase(x, 0, h)) for x, h in ((.5, .3), (3.0, .42))]; frame(1.55, .1, .03, picture(0), .74, .56); frame(2.3, .06, .03, picture(2), .34, .44)
    shoot(name + '_front', 1.25, True)
if WANT != ['']: [(wall(n), front(n), print('done', n, flush=True)) for n in WANT]
