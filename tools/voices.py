#!/usr/bin/env python3
"""Lists the recorded lines of konusma/ for the game (js/voices.js). Run after adding or removing one, then tools/app.py."""
import glob, json, os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
L = sorted(os.path.basename(f)[:-4] for f in glob.glob('konusma/*.mp3'))
open('js/voices.js', 'w').write('// Made by tools/voices.py from the recordings in konusma/, do not edit.\nexport const VOICED = ' + json.dumps(L) + ';\n')
print(len(L), 'recordings')
