#!/usr/bin/env python3
"""Writes the app files of the game: manifest.json, sw.js and the name in index.html.
Run before every commit that changes a file of the game, otherwise phones keep the old version."""
import glob, hashlib, json, os, re
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
NAME, SHORT, SUB = 'Müsait Bir Yerde', 'Müsait', 'Ceyhan Dolmuş Simülatörü'   # full name, name under the icon, line under the title
h = open('index.html').read()
# The worker that counts traffic (js/trafficwork.js) is put together from the very files the game uses: a worker knows no import map, and a mix of two versions must not happen
def scope(name, f, names, before=''):
    t = re.sub(r'^import .*$', '', open(f).read(), flags=re.M); t = re.sub(r'^export (?=const|let|function|async|class)', '', t, flags=re.M); assert not re.search(r'^(import|export)\b', t, flags=re.M), f; return f'const {name} = (() => {{\n{before}{t}\nreturn {{ {names} }};\n}})();\n'
WN = 'W, load, hillAt, groundAt, collide, push, buildingAt, nearAt, inRing, asphaltAt, lightAhead, lightOf, hyp'; step = re.search(r'export const STEP = ([\d.]+)', open('js/boarding.js').read())[1]
open('js/trafficwork.js', 'w').write('// Written by tools/app.py, do not change it here: js/world.js + js/traffic.js + tools/trafficwork.js\n' + scope('WORLD', 'js/world.js', WN).replace('fetch(FILE', "fetch('../' + FILE") + scope('TRAFFIC', 'js/traffic.js', 'Traffic, prepareTraffic', f'const STEP = {step}, {{ {WN} }} = WORLD;\n') + open('tools/trafficwork.js').read())
# Every file is asked for by its content (?v=...): a browser or a server in between can then never mix files of two versions (2 Jan 2027: a phone ran an old main.js with a new speed.js)
H = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
import subprocess, sys   # a slip of the pen in one file stops the whole game: every file is read through once before it goes out
bad = subprocess.run(['node', '--input-type=module', '-e', "import vm from 'vm'; import fs from 'fs'; let n = 0; for (const f of fs.readdirSync('js')) if (f.endsWith('.js')) try { new vm.SourceTextModule(fs.readFileSync('js/' + f, 'utf8'), { identifier: f }); } catch (e) { n++; console.log('BROKEN', f, e.message, e.stack.split('\\n')[0]); } process.exit(n ? 1 : 0)"], env={**os.environ, 'NODE_OPTIONS': '--experimental-vm-modules --no-warnings'}, capture_output=True, text=True)
if bad.returncode: sys.exit(bad.stdout + bad.stderr)
M = sorted(glob.glob('js/*.js') + glob.glob('vendor/*.js')); stamp = lambda f: f'{f}?v={H(f)[:10]}'
MEND = '''addEventListener('error',e=>{if(window.game||!navigator.onLine||!(e.target?.tagName==='SCRIPT'||/import|export|module/i.test(e.message||'')))return;try{if(sessionStorage.mend)return;sessionStorage.mend=1}catch{return}(async()=>{try{for(const k of await caches.keys())if(k.startsWith('oyun-'))await caches.delete(k);for(const r of await navigator.serviceWorker.getRegistrations())await r.unregister()}catch{}location.reload()})()},true)'''
h = re.sub(r'<!--stamp-->.*?<!--/stamp-->', lambda m: '<!--stamp--><script type="importmap">' + json.dumps({'imports': {'./' + f: './' + stamp(f) for f in M}}, separators=(',', ':')) + '</script><script>window.STAMP=' + json.dumps({f: '?v=' + H(f)[:10] for f in ('data/open.json', 'js/fieldwork.js', 'js/squeezework.js', 'js/trafficwork.js')}, separators=(',', ':')) + ';' + MEND + '</script><!--/stamp-->', h, flags=re.S)
h = re.sub(r'(<(?:link|script)[^>]* (?:href|src)=")((?:css|js|vendor|data)/[^"?]+)(?:\?v=\w+)?"', lambda m: m[1] + (m[2] if m[2].endswith('.woff2') else stamp(m[2])) + '"', h)
h = re.sub(r'<title>.*?</title>', f'<title>{NAME}</title>', h)
h = re.sub(r'(<meta name="apple-mobile-web-app-title" content=")[^"]*', lambda m: m[1] + SHORT, h)
h = re.sub(r'(<h1 class="name">).*?(</h1>)', lambda m: m[1] + NAME + (f'<small>{SUB}</small>' if SUB else '') + m[2], h)
open('index.html', 'w').write(h)
json.dump({'id': './', 'name': NAME + (f': {SUB}' if SUB else ''), 'short_name': SHORT, 'lang': 'tr', 'start_url': './', 'scope': './',
  'description': "Gerçek Ceyhan haritasında dolmuş ve servis sürme oyunu.", 'display': 'fullscreen', 'display_override': ['fullscreen', 'standalone'],
  'orientation': 'any', 'background_color': '#0b0a0c', 'theme_color': '#0b0a0c', 'categories': ['games'],
  'icons': [{'src': 'icons/icon-192.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': 'icons/icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
            {'src': 'icons/mask-512.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'}]}, open('manifest.json', 'w'), ensure_ascii=False, indent=1)
F = ['index.html', 'manifest.json'] + sorted(f for d in ('css', 'js', 'data', 'sound', 'konusma', 'vendor', 'icons') for f in glob.glob(d + '/*') if not f.endswith('.txt') and (not f.startswith('data/') or f == 'data/open.json') and not f.startswith(('sound/midibus', 'sound/servis')))   # the phone gets the open neighbourhoods and the dolmuş only
T = open('tools/sw.js').read(); d = hashlib.sha256(T.encode())
for f in F: d.update(f.encode() + open(f, 'rb').read())
L = {f: H(f) for f in F}; L['./'] = L.pop('index.html')
open('sw.js', 'w').write(T.replace('__V__', 'oyun-' + d.hexdigest()[:10]).replace('__FILES__', json.dumps(L, separators=(',', ':'))))
print(NAME, len(F), 'files', sum(map(os.path.getsize, F)) // 1024, 'KB')
