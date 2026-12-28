"""python -I -B surfaces.py <folder of the downloads>: reef_c, reef_n (relief in red and green, height in blue), crust_c, crust_n, sand_c, sand_n and plants_c of src/levels/beach/dive/data.
The reef is seen straight from above, from the scans of make.py, and made to repeat. The sand and the plants, that is sea fans, sea plumes and algae, are drawn here."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../things')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pack; from pack import *
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from PIL import ImageDraw
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.abspath(HERE + '/../../src/levels/beach/dive/data') + '/'
def put(a, name, q): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT + name, quality=q, speed=3, subsampling='4:4:4' if '_n' in name else '4:2:0'); print(name, os.path.getsize(OUT + name) // 1024, 'KB')
def reef(size=1024):
    fresh(); s = bpy.context.scene; o = load(sys.argv[1] + '/14302a1d/m.glb'); R = 1500; X, Y, W = .10, .64, 1.94
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = W; C = bpy.data.objects.new('c', cam); s.collection.objects.link(C); s.camera = C; C.location = (X, Y, 6); cam.clip_end = 20; s.render.resolution_x = s.render.resolution_y = R; s.cycles.samples = 16; s.view_settings.view_transform = 'Raw'; s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '32'
    nt = o.data.materials[0].node_tree; out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); tex = next(n for n in nt.nodes if n.type == 'TEX_IMAGE'); e = nt.nodes.new('ShaderNodeEmission'); g = nt.nodes.new('ShaderNodeNewGeometry'); nt.links.new(e.outputs[0], out.inputs[0]); o.data.shade_smooth(); res = {}
    for k, sock in (('c', tex.outputs[0]), ('n', g.outputs['Normal']), ('p', g.outputs['Position'])):
        nt.links.new(sock, e.inputs[0]); f = os.path.join(bpy.app.tempdir, k + '.exr'); s.render.filepath = f; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(f); im.colorspace_settings.name = 'Non-Color'; res[k] = grab(im)[..., :3].copy()
    c, n, h = res['c'], res['n'], res['p'][..., 2]; hole = np.abs(res['n']).sum(-1) < .2; print('holes', hole.mean(), 'height', h[~hole].min(), h[~hole].max(), 'color', c[~hole].mean(0)); ix = nd.distance_transform_edt(hole, return_indices=True)[1]; c, n, h = c[ix[0], ix[1]], n[ix[0], ix[1]], h[ix[0], ix[1]]
    # Big differences in height and brightness would show where it repeats
    h = h - nd.gaussian_filter(h, R / 9); l = c.mean(-1); c = c / (nd.gaussian_filter(l, R / 7) / l.mean())[..., None]; m = c.reshape(-1, 3).mean(0); c = c * (np.array([.20, .165, .11]) / m) ** .92
    M = R // 5; T = R - M; w = np.clip(np.arange(R) / M, 0, 1); w = w * w * (3 - 2 * w)
    def wrap(a):
        for ax in (0, 1): a = np.moveaxis(a, ax, 0); k = w[:M].reshape((M,) + (1,) * (a.ndim - 1)); b = a[:T].copy(); b[:M] = a[:M] * k + a[T:T + M] * (1 - k); a = np.moveaxis(b, 0, ax)
        return a
    c, n, h = wrap(c), wrap(n), wrap(h); c, n, h = fit(c, size), fit(n, size), fit(h, size); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-6; lo, hi = np.percentile(h, [2, 98]); h = np.clip((h - lo) / (hi - lo), 0, 1); c = c * (.45 + .75 * h)[..., None]
    put(srgb(c), 'reef_c.avif', 60); put(np.stack([n[..., 0] * .5 + .5, -n[..., 1] * .5 + .5, h], -1), 'reef_n.avif', 58); Image.fromarray((srgb(np.tile(np.clip(c, 0, 1), (2, 2, 1))) * 255).astype(np.uint8)).resize((900, 900)).save(sys.argv[1] + '/../reef.jpg')
def crust(S=1024):
    """What grows on every bit of old reef: knobs, pits, pink and orange crusts, small polyps, a felt of algae, sand in the hollows. 90 centimeters of it, and it repeats. The color is a factor on the rock below it: .5 changes nothing."""
    r = np.random.default_rng(12); f = np.fft.fftfreq(S) * S; ky, kx = np.meshgrid(f, f, indexing='ij'); k = np.hypot(kx, ky) + 1e-6; norm = lambda a: (a - a.mean()) / a.std(); white = lambda: np.fft.fft2(r.standard_normal((S, S)))
    fbm = lambda p, lo=0, hi=1e9: norm(np.fft.ifft2(white() * np.where((k >= lo) & (k <= hi), 1 / k ** p, 0)).real); step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
    def bumps(n, lo, hi, flat=1.): # round knobs, each over whatever is below it; also which one it is
        q = r.random((n, 2)) * S; rad = lo + (hi - lo) * r.random(n) ** 2; H = np.zeros((S, S)); I = np.zeros((S, S), np.int32)
        for i in range(n):
            R = int(rad[i]) + 2; y, x = np.mgrid[-R:R + 1, -R:R + 1]; a = r.random() * 3.14; e = .65 + .35 * r.random(); u, v = x * np.cos(a) + y * np.sin(a), (y * np.cos(a) - x * np.sin(a)) / e; d = (u * u + v * v) / rad[i] ** 2; c = np.sqrt(np.clip(1 - d, 0, 1)) * rad[i] * flat; iy, ix = (int(q[i, 0]) + y) % S, (int(q[i, 1]) + x) % S; m = c > H[iy, ix]; H[iy[m], ix[m]] = c[m]; I[iy[m], ix[m]] = i + 1
        return H, I
    big, bi = bumps(260, 18, 62, .8); mid, mi = bumps(900, 7, 20, .9); small, si = bumps(5200, 2.5, 7); rough = fbm(1.6, 3); fine = fbm(.9, 40, 330)
    where = fbm(1.9, 2, 40); polyp = step(.55, .8, where) * (big > 0); h = big * 1. + mid * (.5 + .5 * step(-.4, .5, fbm(2, 2, 14))) + small * (.35 + polyp * .8) + rough * 7 + fine * 1.5
    q = r.random((34, 2)) * S; pit = np.zeros((S, S)); yy, xx = np.mgrid[0:S, 0:S]
    for y, x in q: R = r.uniform(5, 15); d = np.hypot((yy - y + S / 2) % S - S / 2, ((xx - x + S / 2) % S - S / 2) * r.uniform(.7, 1.3)) / R; pit = np.maximum(pit, 1 - step(.6, 1.05, d))
    h -= pit * 26; blur = lambda a, s: nd.gaussian_filter(a, s, mode='wrap'); h = blur(h, .8); low = blur(h, 26); cav = step(-20, 16, h - blur(h, 11)); gy, gx = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2, (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2
    c = np.ones((S, S, 3)) * [.50, .50, .50] * (1 + .12 * rough + .10 * fine)[..., None]; tint = r.uniform(-1, 1, (6000, 1)) * [.10, .02, -.10] + r.uniform(.75, 1.25, (6000, 1)); c *= tint[bi][..., None, :].reshape(S, S, 3); c *= (tint[mi] * .5 + .5)
    def lay(m, col): nonlocal c; c = c * (1 - m[..., None]) + np.array(col) * (1 + .22 * fine + .1 * rough)[..., None] * m[..., None]
    lay(step(.7, 1.1, fbm(1.8, 3, 60) + .25 * fine) * .85, (.80, .53, .56)); lay(step(1.0, 1.25, fbm(1.8, 3, 40)) * .8 * step(-.2, .6, h * 0 + fbm(1.5, 8, 90)), (.55, .66, .34)); lay(polyp * .8, (.80, .68, .30)); lay(polyp * step(2.2, 4, small) * .6, (.45, .56, .24)); lay(step(1.75, 1.9, fbm(1.9, 4, 60) + .08 * fine) * .95, (1.02, .47, .24)); lay(step(1.9, 2.05, fbm(1.9, 4, 50) + .06 * fine) * .9, (.56, .42, .74))
    felt = step(.3, .9, fbm(1.5, 4, 80)) * (.5 + .5 * step(-.5, .8, fbm(.2, 60, 300))); lay(felt * .75 * (1 - polyp), (.36, .42, .20)); lay(step(.35, .05, cav) * step(.0, .7, fbm(1.7, 3, 30)) * .7, (1.05, 1.02, .92)); c *= (.38 + .85 * cav)[..., None] * (1 - pit * .7)[..., None]; c = np.clip(c / c.mean() * .47, 0, 1.6)
    l = np.sqrt(gx * gx + gy * gy + 1.2); n = np.stack([-gx / l * .5 + .5, -gy / l * .5 + .5, step(-34, 44, h - low * .6)], -1); put(np.clip(c * .62, 0, 1), 'crust_c.avif', 62); put(n, 'crust_n.avif', 60); Image.fromarray((np.clip(np.tile(c * .62, (2, 2, 1)), 0, 1) * 255).astype(np.uint8)).resize((900, 900)).save(sys.argv[1] + '/../crust.jpg'); print('mean', (c * .62).mean((0, 1)))
def sand(S=1024):
    """Coral sand: white grains, and the ripples that the swell makes, about ten centimeters apart, which fork and end as real ones do. Two meters of it, and it repeats."""
    r = np.random.default_rng(9); f = np.fft.fftfreq(S) * S; ky, kx = np.meshgrid(f, f, indexing='ij'); k = np.hypot(kx, ky) + 1e-6; w = np.fft.fft2(r.standard_normal((S, S))); norm = lambda a: (a - a.mean()) / a.std()
    # A narrow band of waves of about one length and one direction. What is left of it when all are made equally high is a pattern of ripples
    t = np.arctan2(ky, kx); one = np.exp(-((k - 19) / 3.2) ** 2 - ((t - np.pi / 2) / .24) ** 2); q = np.fft.ifft2(w * one); ph = np.angle(q); high = np.clip(np.abs(q) / np.abs(q).mean(), .25, 1.3); rip = ((np.cos(ph + .35 * np.sin(ph)) * .5 + .5) ** 1.5) * high
    soft = norm(np.fft.ifft2(w * np.exp(-(k / 26) ** 2) / (k ** .8 + 1)).real); grain = norm(np.fft.ifft2(np.fft.fft2(r.standard_normal((S, S))) * np.exp(-((k - 230) / 160) ** 2)).real); fine = norm(np.fft.ifft2(np.fft.fft2(r.standard_normal((S, S))) * np.exp(-(k / 95) ** 2)).real)
    h = rip * 11 + soft * 1.1 + fine * .55 + grain * .22; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5; l = np.sqrt(gx ** 2 + gy ** 2 + 1); put(np.stack([-gx / l * .5 + .5, gy / l * .5 + .5, np.clip(rip * .7, 0, 1)], -1), 'sand_n.avif', 58)
    # Dark bits lie in the troughs, light ones of shell and coral everywhere
    dark = np.clip(1 - rip * 1.3, 0, 1) * np.clip(.55 + .3 * fine, 0, 1); bits = np.clip(norm(nd.gaussian_filter(r.standard_normal((S, S)), .9, mode='wrap')) - 2.5, 0, 1); spots = np.clip(norm(nd.gaussian_filter(r.standard_normal((S, S)), 1.1, mode='wrap')) - 2.8, 0, 1)
    c = np.array([.66, .615, .52]) * (1 + .055 * grain[..., None] + .045 * soft[..., None]) * (1 - .20 * dark[..., None]); c = c * (1 - .7 * spots[..., None]) + bits[..., None] * .35; put(srgb(np.clip(c, 0, 1)), 'sand_c.avif', 58)
    Image.fromarray((srgb(np.clip(c * (.6 + (gy / l)[..., None] * .8 + .4), 0, 1)) * 255).astype(np.uint8)).save(os.path.join(os.path.abspath(sys.argv[1]), '../sand.jpg'))
def plants(S=1024):
    """Four pictures on one sheet: a sea fan, a sea plume, a leafy tuft of algae, a branch of a sea rod."""
    A = np.zeros((S * 2, S * 2, 4), np.float32); r = np.random.default_rng(4); y, x = np.mgrid[0:S, 0:S].astype(np.float32) / S
    # The fan: a net that is drawn out along its veins. Polar places round the foot
    X, Y = x - .5, 1.0 - y; R = np.hypot(X, Y) + 1e-5; T = np.arctan2(X, Y); u = T * 1.0 / 1.05; wob = nd.gaussian_filter(r.standard_normal((S, S)), 26); wob /= wob.std(); lobes = .82 + .10 * np.sin(u * 5.3 + 1) + .05 * np.sin(u * 13 + 2) + .025 * np.sin(u * 31); inside = np.clip((lobes * np.sqrt(np.clip(1 - (u / 1.02) ** 4, 0, 1)) - R) * 90, 0, 1)
    P = np.stack([(T + wob * .012) * 62 * np.clip(R, .10, 1) ** .8, np.log(R + .16) * 58 + wob * .3], -1); lo, hi = P.reshape(-1, 2).min(0) - 1, P.reshape(-1, 2).max(0) + 1; n = int((hi[0] - lo[0]) * (hi[1] - lo[1]) * 1.6); pts = r.uniform(lo, hi, (n, 2)); d = cKDTree(pts).query(P.reshape(-1, 2), 2, workers=4)[0].reshape(S, S, 2); net = np.clip(1.18 - (d[..., 1] - d[..., 0]) * 6.4, 0, 1)
    im = Image.new('L', (S * 2, S * 2)); D = ImageDraw.Draw(im)
    def vein(px, py, a, w, l, k):
        for i in range(int(l)):
            qx, qy = px + math.sin(a) * 14, py - math.cos(a) * 14; D.line([px, py, qx, qy], fill=255, width=max(2, int(w))); D.ellipse([qx - w / 2, qy - w / 2, qx + w / 2, qy + w / 2], fill=255); px, py = qx, qy; w *= .972; a += r.normal(0, .035) - (a - k) * .02
            if w > 3 and r.random() < .10: b = r.choice([-1, 1]) * r.uniform(.25, .6); vein(px, py, a + b, w * .62, l - i, k + b * .8)
    for k in np.linspace(-.95, .95, 9): vein(S, S * 2, k * .5, 26 * (1 - abs(k) * .35), 88, k)
    V = np.asarray(im.resize((S, S), Image.LANCZOS), np.float32) / 255; a = np.clip(np.maximum(net, V) * inside, 0, 1); a = np.maximum(a, V * (R < .16)); tone = .78 + .22 * nd.gaussian_filter(r.standard_normal((S, S)), 3) / .1 * .1 - .20 * V; A[:S, :S, :3] = (tone * (.8 + .35 * R))[..., None]; A[:S, :S, 3] = a
    # The plume: a stem with fine twigs on both sides, close together, that bend up
    im = Image.new('L', (S * 2, S * 2)); D = ImageDraw.Draw(im); cx = lambda t: S + math.sin(t * 2.2) * 46 * t
    for i in range(2000 // 11):
        t = i / (2000 / 11); Y0 = S * 2 - 6 - t * (S * 2 - 160)
        for s in (-1, 1):
            l = 560 * math.sin(math.pi * min(1, .16 + t * .86)) ** .65 * r.uniform(.82, 1.08); px, py, a = cx(t), Y0 + r.normal(0, 2), s * r.uniform(1.02, 1.18); m = int(l / 14)
            for j in range(m): qx, qy = px + math.sin(a) * 14, py - math.cos(a) * 14; D.line([px, py, qx, qy], fill=int(255 - 40 * j / m), width=6 if j < m * .7 else 4); px, py = qx, qy; a -= s * .016
    for i in range(400): t = i / 400; D.ellipse([cx(t) - 9 + 5 * t, S * 2 - 6 - t * (S * 2 - 160) - 8, cx(t) + 9 - 5 * t, S * 2 - 6 - t * (S * 2 - 160) + 8], fill=255)
    a = np.asarray(im.resize((S, S), Image.LANCZOS), np.float32) / 255; A[:S, S:, 3] = np.clip(a * 1.25, 0, 1); A[:S, S:, :3] = (.72 + .3 * (1 - y) + .10 * nd.gaussian_filter(r.standard_normal((S, S)), 1.5) / .19 * .5)[..., None]
    # The tuft: many little forked leaves
    im = Image.new('RGBA', (S * 2, S * 2)); D = ImageDraw.Draw(im)
    def leaf(px, py, a, w, k, v):
        for _ in range(5): qx, qy = px + math.sin(a) * w * .75, py - math.cos(a) * w * .75; D.line([px, py, qx, qy], fill=(v, v, v, 255), width=int(w)); D.ellipse([qx - w / 2, qy - w / 2, qx + w / 2, qy + w / 2], fill=(v, v, v, 255)); px, py = qx, qy; a += r.normal(0, .06)
        if k: leaf(px, py, a - r.uniform(.3, .5), w * .86, k - 1, min(255, v + 12)); leaf(px, py, a + r.uniform(.3, .5), w * .86, k - 1, min(255, v + 12))
    for i in range(46): k = r.uniform(-1, 1); leaf(S + k * S * .42, S * 2 - r.uniform(0, 90), k * .75 + r.normal(0, .16), r.uniform(34, 50), 3 if r.random() < .7 else 4, int(80 + i * 2.6))
    q = np.asarray(im.resize((S, S), Image.LANCZOS), np.float32) / 255; A[S:, :S] = q
    # The skin of a sea rod: brown with the fuzz of its open polyps
    f = nd.gaussian_filter(r.standard_normal((S, S)), 2.2, mode='wrap'); f /= f.std(); f2 = nd.gaussian_filter(r.standard_normal((S, S)), 30, mode='wrap'); f2 /= f2.std(); A[S:, S:, :3] = np.clip(.6 + f * .17 + f2 * .07, .1, 1)[..., None]; A[S:, S:, 3] = 1
    solid = A[..., 3] > .5; ix = nd.distance_transform_edt(~solid, return_indices=True)[1]; A[..., :3] = np.where(solid[..., None], A[..., :3], A[..., :3][ix[0], ix[1]]); im = Image.fromarray((np.clip(A, 0, 1) * 255).astype(np.uint8), 'RGBA'); im.save(OUT + 'plants_c.avif', quality=55, speed=3); print('plants', os.path.getsize(OUT + 'plants_c.avif') // 1024, 'KB'); b = Image.new('RGBA', im.size, (20, 80, 110, 255)); b.alpha_composite(im); b.convert('RGB').resize((1000, 1000)).save(sys.argv[1] + '/../plants.jpg')
for f in sys.argv[2:] or ['sand', 'plants', 'reef', 'crust']: globals()[f]()
