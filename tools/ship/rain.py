# python -I rain.py <panorama.jpg> <game>/src/levels/ship/data : the picture that the big window can show (rain.js), cut out of a panorama. "Gray Pier" by Sergey Rudavin, polyhaven.com, CC0
import sys, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None; im = Image.open(sys.argv[1]).convert('RGB'); w, h = im.size; k = w / 360; AT, WIDE, LOW, HIGH = 189.4, 150., -14., 56.
im = im.crop((round((AT - WIDE / 2) * k), round((90 - HIGH) * k), round((AT + WIDE / 2) * k), round((90 - LOW) * k))).resize((2048, 956), Image.LANCZOS); im.save(sys.argv[2] + '/pond.avif', quality=62, speed=4)
a = (np.asarray(im, np.float32) / 255) ** 2.2; print(im.size, 'average', a.mean((0, 1)).round(3), 'sky', a[:500].mean((0, 1)).round(3))
