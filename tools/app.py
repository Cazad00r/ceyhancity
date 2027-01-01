#!/usr/bin/env python3
"""Writes the app files of the game: manifest.json, sw.js and the name in index.html.
Run before every commit that changes a file of the game, otherwise phones keep the old version."""
import glob, hashlib, json, os, re
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
NAME, SHORT, SUB = 'Müsait Bir Yerde', 'Müsait', 'Ceyhan Dolmuş Simülatörü'   # full name, name under the icon, line under the title
h = open('index.html').read()
h = re.sub(r'<title>.*?</title>', f'<title>{NAME}</title>', h)
h = re.sub(r'(<meta name="apple-mobile-web-app-title" content=")[^"]*', lambda m: m[1] + SHORT, h)
h = re.sub(r'(<h1 class="name">).*?(</h1>)', lambda m: m[1] + NAME + (f'<small>{SUB}</small>' if SUB else '') + m[2], h)
open('index.html', 'w').write(h)
json.dump({'id': './', 'name': NAME + (f': {SUB}' if SUB else ''), 'short_name': SHORT, 'lang': 'tr', 'start_url': './', 'scope': './',
  'description': "Gerçek Ceyhan haritasında dolmuş ve servis sürme oyunu.", 'display': 'fullscreen', 'display_override': ['fullscreen', 'standalone'],
  'orientation': 'any', 'background_color': '#15283a', 'theme_color': '#15283a', 'categories': ['games'],
  'icons': [{'src': 'icons/icon-192.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': 'icons/icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
            {'src': 'icons/mask-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}]}, open('manifest.json', 'w'), ensure_ascii=False, indent=1)
F = ['index.html', 'manifest.json'] + sorted(f for d in ('css', 'js', 'data', 'sound', 'konusma', 'vendor', 'icons') for f in glob.glob(d + '/*') if not f.endswith('.txt') and (not f.startswith('data/') or f == 'data/open.json') and not f.startswith(('sound/midibus', 'sound/servis')))   # the phone gets the open neighbourhoods and the dolmuş only
T = open('tools/sw.js').read(); d = hashlib.sha256(T.encode())
for f in F: d.update(f.encode() + open(f, 'rb').read())
open('sw.js', 'w').write(T.replace('__V__', 'oyun-' + d.hexdigest()[:10]).replace('__FILES__', json.dumps(['./'] + F[1:])))
print(NAME, len(F), 'files', sum(map(os.path.getsize, F)) // 1024, 'KB')
