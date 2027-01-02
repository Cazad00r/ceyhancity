#!/usr/bin/env python3
"""The passengers' lines for the sound page (yapitlar/ses): sozler.json there, and the recordings OUT/konusma/<voice>.json (line -> mp3 in base64), which are
only on the page. Run after tools/voices.py: python3 tools/voicepage.py OUT"""
import base64, json, os, re, subprocess, sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); out = sys.argv[1]; os.makedirs(out + '/konusma', exist_ok=True)
A, C = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', "import { ALL, CAST } from './js/talk.js'; console.log(JSON.stringify([ALL, CAST]))"])); P = json.loads(re.search(r'PACK = (\{.*?\});\n', open('js/voices.js').read()).group(1))
AN = dict(ask='İnmek isterken', on='Binerken', pupil='Öğrenci ücreti', right='Para üstü doğruysa', off='İnerken', thanks='İstediği yerde inince', grumble='İndirilmeyince', rough='Sert sürüşte', chat='Sohbet', late='Para üstü unutulunca', short='Para üstü eksikse', pay='Para uzatırken', tip='Bahşiş bırakırken', crash='Çarpınca', missed='Durak kaçınca', dawdle='Durakta bekleyince', back='Para üstü fazlaysa', rain='Yağmurda',
  torun='torun', telefon='telefon', anne='anne', sinav='sınav', karne='karne', pazar='pazar', dugun='düğün', hastane='hastane', ziyaret='ziyaret', karpuz='karpuz', sicak='sıcak', cam='cam', radyo='radyo', sarki='şarkı', yer='yer verme', memur='memur', tavla='tavla', vardiya='vardiya', hoca='öğretmen', kedi='kedi', anahtar='anahtar', gorucu='görücü', borek='börek', bebek='bebek', futbol='futbol', kayip='kayıp eşya', uzat='para uzatma', gecyol='yol verme', yagmur='yağmur', meslek='meslek', cicek='çiçek')
AN['is'] = 'iş'; n = {}; KIM = {}
for v, c in C.items(): n[c['name']] = n.get(c['name'], 0) + 1; KIM[v] = (c['name'], n[c['name']])
KIM = {v: 'Şoför (sen)' if v == 's' else f'{a} {i}' if n[a] > 1 else a for v, (a, i) in KIM.items()}; rows = []
for l in A:
    f, v = l['file'], l['who']
    if f[len(v) + 1:] not in P.get(v, {}): continue
    k = re.match(r'[a-z]+', re.sub(r'^[a-z]\d-(?=[a-z])', '', f[len(v) + 1:])).group(); t = AN.get(k, k); rows.append(dict(id=f, kim=KIM[v], an=t if t[0].isupper() or t[0] == 'İ' else 'Olay: ' + t, soz=l['text']))
json.dump(rows, open('yapitlar/ses/sozler.json', 'w'), ensure_ascii=False, indent=1)
for v, q in P.items(): raw = open(f'konusma/{v}.mp3', 'rb').read(); json.dump({f'{v}-{k}': base64.b64encode(raw[a:a + m]).decode() for k, (a, m) in q.items()}, open(f'{out}/konusma/{v}.json', 'w'))
print(len(rows), 'lines,', len(set(r['kim'] for r in rows)), 'people', sorted({r['an'] for r in rows if r['an'].startswith('Olay')})[:40])
