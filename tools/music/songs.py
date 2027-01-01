"""Songs for a level: python songs.py <folder with the recordings> <folder for the mp3s> name=file ... Writes an mp3 for each and prints the line for songs.js: how loud it is, where one begins and stops to hear it, and the beats on which it can go on."""
import sys, os, re, subprocess, numpy as np
from concurrent.futures import ThreadPoolExecutor
from scipy.ndimage import gaussian_filter1d
src, out, *names = sys.argv[1:]
def one(a):
    name, file = a.split('=', 1); i = os.path.join(src, file); o = os.path.join(out, name + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', i, '-c:a', 'libmp3lame', '-q:a', '2', '-map_metadata', '-1', o], check=True)
    e = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', o, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf8', errors='replace').stderr; lufs = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', e)[-1])
    R = 11025; x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', o, '-ac', '1', '-ar', str(R), '-f', 's16le', '-'], capture_output=True).stdout, np.int16).astype(np.float32) / 32768; h = 110; n = len(x) // h; r = np.sqrt((x[:n * h].reshape(n, h) ** 2).mean(1)); loud = np.percentile(r, 90); on = np.where(gaussian_filter1d(r, 2) > loud * .02)[0]; start, end = max(0, on[0] * h / R - .06), min(len(x) / R - .05, on[-1] * h / R + .25)
    F = np.abs(np.fft.rfft(np.stack([x[k * h:k * h + 512] * np.hanning(512) for k in range(n - 5)]), axis=1)); d = np.maximum(np.diff(np.log1p(F * 30), axis=0), 0).sum(1); d = gaussian_filter1d(d, 1.2); d -= gaussian_filter1d(d, 60); marks, t = [], start + 3.5
    while t < end - 15: a, b = int((t) * R / h), int((t + 4.5) * R / h); k = a + int(np.argmax(d[a:b])); marks.append(round(k * h / R - .03, 2)); t = marks[-1] + 3.2
    return name, f"lufs: {lufs}, start: {start:.2f}, end: {end:.2f}, marks: {marks}", os.path.getsize(o) / 1e6
with ThreadPoolExecutor(8) as p:
    for n, l, mb in p.map(one, names): print(f'{n}: {{ file, {l} }} // {mb:.1f} MB')
