#!/usr/bin/env python3
"""Cuts the town, weather and cash sounds out of the original recordings (sound/KAYNAKLAR.md) into sound/ortak-*.mp3, and the music and the
long street sounds into muzik/. Needs ffmpeg and numpy. Usage: python3 tools/loops.py FOLDER_WITH_ORIGINALS"""
import glob, os, subprocess, sys, numpy as np
S, IN, OUT = 48000, sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
def read(n, a=0, l=None):
    f = glob.glob(f'{IN}/{n}.*')[0]
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(a), *(['-t', str(l)] if l else []), '-i', f, '-f', 'f32le', '-ac', '1', '-ar', str(S), '-'], capture_output=True, check=True).stdout, np.float32).copy()
def band(x, lo=0, hi=S):
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / S); F *= 1 / (1 + (lo / np.maximum(f, 1)) ** 6) * 1 / (1 + (f / hi) ** 6); return np.fft.irfft(F, len(x)).astype(np.float32)
def write(n, x, peak=.8, q='64k'):
    """n: 'silecek' goes to sound/ortak-silecek.mp3, '@dolmus-hand' to sound/dolmus-hand.mp3, '+dolmus-hand-b' to the choices on the sound page"""
    f = f'{OUT}/yapitlar/ses/secenek/{n[1:]}.mp3' if n[0] == '+' else f'{OUT}/sound/{n[1:]}.mp3' if n[0] == '@' else f'{OUT}/sound/ortak-{n}.mp3'; os.makedirs(os.path.dirname(f), exist_ok=True)
    x = x * (peak / np.abs(x).max()); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(S), '-i', '-', '-b:a', q, f], input=x.astype(np.float32).tobytes(), check=True); print(n, round(len(x) / S, 2), 's', os.path.getsize(f) // 1024, 'KB')
def shot(n, src, a, l, lo=60, hi=15000, peak=.8):
    """from just before the first loud moment of the piece, with soft ends"""
    x = band(read(src, a, l), lo, hi); i = max(0, int(np.argmax(np.abs(x) > .12 * np.abs(x).max())) - 240); x = x[i:]; f = min(len(x) // 3, int(.12 * S)); x[:120] *= np.linspace(0, 1, 120); x[-f:] *= np.linspace(1, 0, f) ** 2; write(n, x, peak)
def loop(n, src, a, l, lo=60, hi=15000, peak=.5):
    """a loop of l seconds: one second of the end is blended into the beginning, and the file goes on .1 s before and .4 s after, because mp3 blurs the ends"""
    x = band(read(src, a, l + 1), lo, hi); L = int(l * S); w = np.linspace(0, np.pi / 2, S); y = x[:L].copy(); y[:S] = x[:S] * np.sin(w) + x[L:L + S] * np.cos(w); write(n, np.concatenate([y[-int(.1 * S):], y, y[:int(.4 * S)]]), peak)
def song(n, src, a=0, l=None, ch=1, q='64k', lufs=-16, fade=1.5, af=''):
    f = glob.glob(f'{IN}/{src}.*')[0]; d = l or float(subprocess.run(['ffprobe', '-v', 'quiet', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout) - a
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(a), '-t', str(d), '-i', f, '-map', '0:a', '-map_metadata', '-1', '-af', f'{af}loudnorm=I={lufs}:TP=-1.5:LRA=9,afade=t=in:d=0.05,afade=t=out:st={d - fade}:d={fade}', '-ac', str(ch), '-ar', '44100', '-b:a', q, f'{OUT}/muzik/{n}.mp3'], check=True); print(n, round(d), 's', os.path.getsize(f'{OUT}/muzik/{n}.mp3') // 1024, 'KB')
def horn(n, src, a, l, steady, hold=.6, lo=150, hi=12000, peak=.8):
    """a horn that can be held: its own start, then the steady part (steady: from, length, in seconds after a) laid on itself wave on wave. The game repeats .5 to .5+hold"""
    x = band(read(src, a, l), lo, hi); i, m = int(steady[0] * S), int(steady[1] * S); b = x[i:i + m]; f = int(.05 * S); k = np.arange(m // 2, m - f); w = b[:f]
    c = [np.dot(b[j:j + f], w) / (np.linalg.norm(b[j:j + f]) + 1e-9) for j in k]; p = int(k[int(np.argmax(c))]); r = b[:p].copy(); u = np.linspace(0, 1, f); r[:f] = b[p:p + f] * (1 - u) + b[:f] * u   # one turn of p samples that ends where it begins
    L = int(hold * S); t = np.arange(int(1.5 * S)) * (round(L / p) * p / L); body = np.interp(t % p, np.arange(p + 1), np.append(r, r[0])).astype(np.float32); y = np.concatenate([x[:i], body]); y[:200] *= np.linspace(0, 1, 200); y[-int(.08 * S):] *= np.linspace(1, 0, int(.08 * S)); write(n, y, peak)
def engine(n, src, a, l, lo=35, hi=9000, peak=.6):
    """an engine loop of l seconds: it closes where the wave fits itself best, so the note runs on without a beat. In the game it repeats .12 to .12+l"""
    z = band(read(src, a, l + .4), lo, hi); L, f = int(l * S), int(.1 * S); c = [np.dot(z[q:q + f], z[:f]) / np.linalg.norm(z[q:q + f]) for q in range(L - 2000, L + 2000)]; p = L - 2000 + int(np.argmax(c)); y = z[:p].copy(); u = np.linspace(0, 1, f); y[:f] = z[p:p + f] * (1 - u) + z[:f] * u
    y = np.interp(np.arange(L) * p / L, np.arange(p + 1), np.append(y, y[0])).astype(np.float32); write(n, np.concatenate([y[-int(.12 * S):], y, y[:int(.38 * S)]]), peak)
def higher(n, file, at, l, k, lo=35, hi=9000, peak=.6):
    """a faster loop out of a finished engine loop (starts at `at`, l seconds): the same engine k times as fast"""
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{OUT}/sound/{file}.mp3', '-f', 'f32le', '-ac', '1', '-ar', str(S), '-'], capture_output=True, check=True).stdout, np.float32); p = int(l * S); r = x[int(at * S):int(at * S) + p]; m = int(l / k * S)
    y = np.interp((np.arange(m * 3)) * (p / m) % p, np.arange(p + 1), np.append(r, r[0])).astype(np.float32); y = band(np.tile(y, 2), lo, hi)[2 * m:5 * m]; write(n, np.concatenate([y[-int(.12 * S):], y[:2 * m], y[:int(.3 * S)]]), peak)
def pair(n, a, b, gap=.36, peak=.7):
    """the blinker as it runs, only for listening on the sound page"""
    g = lambda f: np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{OUT}/{f}', '-f', 'f32le', '-ac', '1', '-ar', str(S), '-'], capture_output=True, check=True).stdout, np.float32); m = int(gap * S); y = np.zeros(8 * m, np.float32)
    for i in range(8): x = g(b if i % 2 else a)[:m]; y[i * m:i * m + len(x)] += x
    write(n, y, peak)
os.makedirs(f'{OUT}/muzik', exist_ok=True)
only = sys.argv[2:]
def do(n, f, *a, **k):
    if not only or n in only: f(n, *a, **k)
do('avuc', shot, 'fs-coin5', .5, .8, 300); do('kagit', shot, 'fs-note1', 0, .55, 200); do('lastik', shot, 'fs-skid1', 0, 1.5, 200, 9000, .7); do('sehir', loop, 'fs-park', 1, 30, 120)
# second round, after Patron's marks of 2 January 2027. '+' are the other choices, heard only on the sound page (yapitlar/ses)
do('@dolmus-hand', shot, 'fs-574251', .45, .55, 90); do('+dolmus-hand-b', shot, 'fs-439251', 9.9, .9, 90); do('+dolmus-hand-c', shot, 'fs-636520', 10.9, .9, 90)
do('@dolmus-brake', shot, 'fs-803190', 3.84, 1.1, 250, 7000); do('+dolmus-brake-b', shot, 'fs-706273', 9.9, 1.95, 250); do('+dolmus-brake-c', shot, 'fs-715711', 3.2, 2.2, 120)
do('@dolmus-tick', shot, 'fs-830200', 1.40, .2, 150); do('@dolmus-tock', shot, 'fs-830200', 1.74, .2, 150); do('+dolmus-tick-b', shot, 'fs-195994', 1.34, .2, 150); do('+dolmus-tock-b', shot, 'fs-195994', 1.68, .2, 150)
do('+dolmus-tick-c', shot, 'fs-446322', .76, .2, 150); do('+dolmus-tock-c', shot, 'fs-446322', 1.11, .2, 150)
do('+dolmus-sinyal', pair, 'sound/dolmus-tick.mp3', 'sound/dolmus-tock.mp3'); do('+dolmus-sinyal-b', pair, 'yapitlar/ses/secenek/dolmus-tick-b.mp3', 'yapitlar/ses/secenek/dolmus-tock-b.mp3'); do('+dolmus-sinyal-c', pair, 'yapitlar/ses/secenek/dolmus-tick-c.mp3', 'yapitlar/ses/secenek/dolmus-tock-c.mp3')
do('@dolmus-horn', horn, 'fs-379034', 1.28, .7, (.15, .42)); do('+dolmus-horn-b', shot, 'fs-457425', 1.05, .55, 150); do('+dolmus-horn-c', shot, 'fs-719428', 1.95, .45, 150)
do('@dolmus-2', engine, 'fs-448217', 83.3, 2, peak=.85); do('+dolmus-2-b', higher, 'dolmus-1', .12, 2, 4 / 3)
do('bozuk', shot, 'fs-419469', 2.8, 1.2, 120); do('+ortak-bozuk-b', shot, 'fs-563264', 3.15, .9, 300)
do('korna', shot, 'fs-436589', 0, .65, 150); do('+ortak-korna-b', shot, 'fs-719428', .98, .35, 150); do('korna2', shot, 'fs-457425', 4.28, .5, 150); do('+ortak-korna2-b', shot, 'fs-349922', 1.38, .9, 150)
do('carpma', shot, 'fs-237375', .38, 2.6, 40); do('+ortak-carpma-b', shot, 'fs-592388', 0, 2, 40); do('+ortak-carpma-c', shot, 'fs-862565', .6, 2.6, 40)
do('silecek', shot, 'fs-797982', 4.66, .66, 120, 6000, .6); do('+ortak-silecek-b', shot, 'fs-863187', 2.15, 1.75, 120, 8000, .6); do('+ortak-silecek-c', shot, 'fs-573586', .9, 1.2, 120, 8000, .6)
do('yagmur', loop, 'fs-46525', 0, 8.5, 80); do('+ortak-yagmur-b', loop, 'fs-829349', 50, 12, 80); do('+ortak-yagmur-c', loop, 'fs-698500', 6, 12, 80)
do('gece', loop, 'fs-402734', 0, 18, 700); do('+ortak-gece-b', loop, 'fs-746366', 0, 20, 150); do('+ortak-gece-c', loop, 'fs-495396', 10, 20, 400)
do('cicek', loop, 'fs-320113', .5, 9, 700); do('+ortak-cicek-b', loop, 'fs-272169', .3, 9, 700)
for n, s in [('sut-ictim', 'sut'), ('uskudar', 'uskudar'), ('rampi', 'rampi'), ('saza-niye', 'saza')]: do(n, song, 'tk-' + s)
do('menu', song, 'fs-115227', .2, 79, lufs=-18); do('ud', song, 'fs-126098', .2, 87.5, fade=3)
do('ezan', song, 'aporee_73529_85933', q='48k', lufs=-20, fade=3, af='highpass=f=150,'); do('karpuz', song, 'aporee_37486_42923', 0, 44, q='48k', lufs=-20, fade=5, af='highpass=f=150,'); do('davul', song, 'aporee_64324_74220', 20, 50, q='48k', lufs=-20, fade=8, af='highpass=f=70,')
