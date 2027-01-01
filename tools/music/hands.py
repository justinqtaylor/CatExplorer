"""What the hands of the player do: python hands.py <out.json> <mp3> ... For each song the moments at which strings are struck (one letter each: 2 hundredths of a second since the last, from '#' on; '~' is a pause of 1.8 s without one)
the same for the thumb on the low strings, which is where the foot taps; and where the left hand goes: [seconds, 0 to 11], the lowest loud note whenever the chord changes."""
import sys, os, json, subprocess, numpy as np
from scipy.ndimage import gaussian_filter1d, maximum_filter1d
R = 22050; H = 220; out = {}
for f in sys.argv[2:]:
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '1', '-ar', str(R), '-f', 's16le', '-'], capture_output=True).stdout, np.int16).astype(np.float32) / 32768; n = (len(x) - 1024) // H; F = np.abs(np.fft.rfft(np.stack([x[k * H:k * H + 1024] * np.hanning(1024) for k in range(n)]), axis=1)); d = np.maximum(np.diff(np.log1p(F * 40), axis=0), 0).mean(1); d = gaussian_filter1d(d, 1.); base = gaussian_filter1d(d, 50); pk = (d == maximum_filter1d(d, 11)) & (d > base * 1.35 + .012); t = np.where(pk)[0] * H / R + .01
    def text(t):
        s, last = '', 0.
        for q in t:
            while q - last > 1.8: s += '~'; last += 1.8
            k = int(round((q - last) * 50)); s += chr(35 + min(k, 89)); last += k / 50
        return s
    w = F[:, 3:10]; e = np.maximum(np.diff(np.log1p(w * 20), axis=0), 0).mean(1); e = gaussian_filter1d(e, 1.5); bt = np.where((e == maximum_filter1d(e, 33)) & (e > gaussian_filter1d(e, 60) * 1.5 + .02))[0] * H / R + .01
    N = 8192; h = R // 4; m = (len(x) - N) // h; B = np.abs(np.fft.rfft(np.stack([x[k * h:k * h + N] * np.hanning(N) for k in range(m)]), axis=1)); fr = np.fft.rfftfreq(N, 1 / R); C = np.zeros((m, 12)); L = np.zeros((m, 12)); i = np.where((fr > 75) & (fr < 1300))[0]; pc = np.round(12 * np.log2(fr[i] / 82.41)).astype(int) % 12; np.add.at(C.T, pc, B[:, i].T ** .7); j = np.where((fr > 75) & (fr < 230))[0]; np.add.at(L.T, np.round(12 * np.log2(fr[j] / 82.41)).astype(int) % 12, B[:, j].T); C = gaussian_filter1d(C, 1.2, axis=0); C /= np.linalg.norm(C, axis=1, keepdims=True) + 1e-6; nov = np.r_[np.zeros(4), [1 - C[k - 3] @ C[k + 2] for k in range(4, m - 3)], np.zeros(3)]; p = np.where((nov == maximum_filter1d(nov, 7)) & (nov > np.percentile(nov, 55)))[0]; go = [[round(k / 4 + .1, 1), int(L[k:k + 5].sum(0).argmax())] for k in p]
    name = os.path.basename(f)[:-4]; out[name] = [text(t), text(bt), go]; print(name, len(t), 'plucks,', round(len(t) / (len(x) / R), 1), 'a second,', len(go), 'moves, taps', round(len(bt) / (len(x) / R), 2))
json.dump(out, open(sys.argv[1], 'w'), separators=(',', ':')); print(os.path.getsize(sys.argv[1]))
