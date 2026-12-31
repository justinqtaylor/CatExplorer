# python edges.py <src/levels/town/data> : turns the painted picture of the ways into distances: how far it is to the edge of the road (red), the brick (green) and the other paving (blue), 2 m each way. So the edges stay sharp right in front of a cat.
import sys, numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, zoom
d = sys.argv[1]; a = np.asarray(Image.open(d + '/ways.png').convert('RGB'), np.float32) / 255; out = np.zeros(a.shape, np.uint8); K = 4
for c in range(3):
    m = a[..., c] if c != 1 else np.clip(a[..., 1] + a[..., 0], 0, 1) # the brick runs on under the road, so that there is no gap between them
    H, W = m.shape
    m = zoom(gaussian_filter(m, .7), K, order=1, grid_mode=True, mode='nearest') > .5; s = distance_transform_edt(m) - distance_transform_edt(~m); s = s.reshape(H, K, W, K).mean((1, 3)) * .5 / K; out[..., c] = np.clip(np.round(127.5 + s / 2 * 127.5), 0, 255)
Image.fromarray(out).save(d + '/edges.png', optimize=True)
