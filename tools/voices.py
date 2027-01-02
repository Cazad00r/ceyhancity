#!/usr/bin/env python3
"""Puts the recorded lines into the game: one file per person (konusma/<voice>.mp3, all lines one after the other) and js/voices.js, which tells where each begins.
  python3 tools/voices.py FOLDER     takes FOLDER/<voice>-<line>.mp3; a line that is not in FOLDER stays as it is in the game, one that lines.js no longer has is dropped
  python3 tools/voices.py --out FOLDER     writes the lines of the game back into single files
Then run tools/app.py."""
import json, os, re, subprocess, sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
T = open('js/voices.js').read(); P = json.loads(re.search(r'PACK = (\{.*?\});\n', T).group(1)) if 'PACK' in T else {}
have = {f'{v}-{k}': (v, a, n) for v, q in P.items() for k, (a, n) in q.items()}; raw = {v: open(f'konusma/{v}.mp3', 'rb').read() for v in P}; get = lambda f: raw[have[f][0]][have[f][1]:have[f][1] + have[f][2]]
if sys.argv[1] == '--out':
    os.makedirs(sys.argv[2], exist_ok=True); [open(f'{sys.argv[2]}/{f}.mp3', 'wb').write(get(f)) for f in have]; print(len(have), 'lines'); sys.exit()
A = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', "import { ALL } from './js/talk.js'; console.log(JSON.stringify(ALL))"])); out = {}; gone = []
os.makedirs('konusma', exist_ok=True); D = {}
for l in A:
    f, v, p = l['file'], l['who'], f"{sys.argv[1]}/{l['file']}.mp3"; b = open(p, 'rb').read() if os.path.exists(p) else get(f) if f in have else None
    if b is None: gone.append(f); continue
    d = D.setdefault(v, bytearray()); out.setdefault(v, {})[f[len(v) + 1:]] = [len(d), len(b)]; d += b
for v, d in D.items(): open(f'konusma/{v}.mp3', 'wb').write(d)
open('js/voices.js', 'w').write('// Made by tools/voices.py, do not edit. Person -> line -> [where it begins in konusma/<person>.mp3, how long it is], in bytes.\nexport const PACK = ' + json.dumps(out, separators=(',', ':')) + ";\nexport const VOICED = Object.entries(PACK).flatMap(([v, q]) => Object.keys(q).map(k => `${v}-${k}`));\n")
print(sum(map(len, out.values())), 'lines,', sum(map(len, D.values())) // 1024, 'KB; without recording:', len(gone), *gone[:12])
