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
    x = x * (peak / np.abs(x).max()); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(S), '-i', '-', '-b:a', q, f'{OUT}/sound/ortak-{n}.mp3'], input=x.astype(np.float32).tobytes(), check=True); print(n, round(len(x) / S, 2), 's', os.path.getsize(f'{OUT}/sound/ortak-{n}.mp3') // 1024, 'KB')
def shot(n, src, a, l, lo=60, hi=15000, peak=.8):
    """from just before the first loud moment of the piece, with soft ends"""
    x = band(read(src, a, l), lo, hi); i = max(0, int(np.argmax(np.abs(x) > .12 * np.abs(x).max())) - 240); x = x[i:]; f = min(len(x) // 3, int(.12 * S)); x[:120] *= np.linspace(0, 1, 120); x[-f:] *= np.linspace(1, 0, f) ** 2; write(n, x, peak)
def loop(n, src, a, l, lo=60, hi=15000, peak=.5):
    """a loop of l seconds: one second of the end is blended into the beginning, and the file goes on .1 s before and .4 s after, because mp3 blurs the ends"""
    x = band(read(src, a, l + 1), lo, hi); L = int(l * S); w = np.linspace(0, np.pi / 2, S); y = x[:L].copy(); y[:S] = x[:S] * np.sin(w) + x[L:L + S] * np.cos(w); write(n, np.concatenate([y[-int(.1 * S):], y, y[:int(.4 * S)]]), peak)
def song(n, src, a=0, l=None, ch=1, q='64k', lufs=-16, fade=1.5, af=''):
    f = glob.glob(f'{IN}/{src}.*')[0]; d = l or float(subprocess.run(['ffprobe', '-v', 'quiet', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], capture_output=True, text=True).stdout) - a
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', str(a), '-t', str(d), '-i', f, '-map', '0:a', '-map_metadata', '-1', '-af', f'{af}loudnorm=I={lufs}:TP=-1.5:LRA=9,afade=t=in:d=0.05,afade=t=out:st={d - fade}:d={fade}', '-ac', str(ch), '-ar', '44100', '-b:a', q, f'{OUT}/muzik/{n}.mp3'], check=True); print(n, round(d), 's', os.path.getsize(f'{OUT}/muzik/{n}.mp3') // 1024, 'KB')
os.makedirs(f'{OUT}/muzik', exist_ok=True)
only = sys.argv[2:]
def do(n, f, *a, **k):
    if not only or n in only: f(n, *a, **k)
do('bozuk', shot, 'fs-coin6', 0, 1.2, 300); do('avuc', shot, 'fs-coin5', .5, .8, 300); do('kagit', shot, 'fs-note1', 0, .55, 200)
do('korna', shot, 'fs-honk1', 0, .5); do('korna2', shot, 'fs-honk2', .1, .55); do('carpma', shot, 'fs-crash1', 3.4, 2.2, 40)
do('lastik', shot, 'fs-skid1', 0, 1.5, 200, 9000, .7); do('silecek', shot, 'fs-wipe2', 0, 1, 90, 6000, .6); do('yagmur', loop, 'fs-rain5', 24, 12, 350)
do('sehir', loop, 'fs-park', 1, 30, 120); do('gece', loop, 'aporee_37508_42950', 40, 20, 400); do('cicek', loop, 'aporee_37507_42951', 8, 20, 900)
for n, s in [('fidayda', 'fidayda'), ('sut-ictim', 'sut'), ('uskudar', 'uskudar'), ('agri-dagi', 'agri'), ('rampi', 'rampi'), ('misket', 'misket'), ('saza-niye', 'saza'), ('aman-avci', 'avci'), ('atas-ver', 'atas'), ('macka', 'macka')]: do(n, song, 'tk-' + s)
do('menu', song, 'tk-harmandali', ch=2, q='112k', lufs=-18)
do('ezan', song, 'aporee_73529_85933', q='48k', lufs=-20, fade=3, af='highpass=f=150,'); do('karpuz', song, 'aporee_37486_42923', 0, 44, q='48k', lufs=-20, fade=5, af='highpass=f=150,'); do('davul', song, 'aporee_64324_74220', 20, 50, q='48k', lufs=-20, fade=8, af='highpass=f=70,')
