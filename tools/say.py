#!/usr/bin/env python3
"""Records what the passengers and the driver say (js/lines.js) with VoxCPM2 (OpenBMB, Apache-2.0, huggingface.co/openbmb/VoxCPM2), on the processor.
Every person has a designed voice: tools/say.json holds the description, the sentence and the seed it was made with, yapitlar/ses/kisiler/<person>.mp3 is how it
sounds and is given to the model as the example, so new lines get the same voice. No real person was copied. tools/say.json also says how a moment ("an") or a
single line ("soz") is spoken; stories carry their own mood in js/lines.js.
Needs 16 GB of memory: pip install voxcpm soundfile librosa sherpa-onnx; for the measuring Whisper turbo and the CED tagger of k2-fsa/sherpa-onnx (GitHub releases).
  python3 tools/say.py make DIR TAKE [only.json]       DIR/<take>/<line>.wav, what is there already is left alone; about 15 s of work for each line
  python3 tools/say.py judge DIR TAKE WHISPER CED [PART PARTS]      DIR/<take>.<part>.json: is every word there (q), melody, pace, pitch, how much it sounds like a machine (bot)
  python3 tools/say.py pick DIR                        the best take of every line, finished, as DIR/out/<line>.mp3; lists what should be said again (DIR/again.json)
Then: python3 tools/voices.py DIR/out, tools/app.py, node tools/talk.mjs"""
import difflib, glob, json, os, re, subprocess, sys
import numpy as np
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); S = json.load(open(f'{ROOT}/tools/say.json'))
lines = lambda: json.loads(subprocess.check_output(['node', '--input-type=module', '-e', "import { ALL } from './js/talk.js'; console.log(JSON.stringify(ALL))"], cwd=ROOT))
def mood(l):
    m = re.match(r'(\w+)-([a-z]+)(\d+)$', l['file']); return l.get('mood') or (S['soz'].get(l['file'] + '-1') or S['an'][m[2]] if m else 'friendly, warm, natural answer')

def work(m, jobs, q):
    import soundfile as sf, torch
    while (i := q.get()) is not None:
        f, l, seed = jobs[i]; torch.manual_seed(seed)
        # the longest it may get: without a limit a short line sometimes goes on talking
        w = m.generate(text=f"({mood(l)}){l['text']}", reference_wav_path=f"{ROOT}/yapitlar/ses/kisiler/{l['who']}.mp3", cfg_value=2.0, inference_timesteps=10, max_len=max(14, int(len(l['text']) / 9 * 6.25)), retry_badcase=False); sf.write(f, w, m.tts_model.sample_rate); print(f, flush=True)
def make(d, take, only=None, procs=4):
    import gc, multiprocessing as mp, torch, torch.ao.quantization as Q, torch.ao.nn.quantized.dynamic as D
    from voxcpm import VoxCPM
    torch.set_num_threads(1); os.makedirs(f'{d}/{take}', exist_ok=True); only = only and set(json.load(open(only))); jobs = [(f"{d}/{take}/{l['file']}.wav", l, int(take) * 100 + 7) for l in lines() if not only or l['file'] in only]; jobs = [j for j in jobs if not os.path.exists(j[0])]
    def small(p):   # 8 bits for the two language parts: a third of the memory, twice the speed
        for n, c in p.named_children():
            if type(c) is torch.nn.Linear: c.float(); c.qconfig = Q.default_dynamic_qconfig; setattr(p, n, D.Linear.from_float(c))
            else: small(c)
    m = VoxCPM.from_pretrained('openbmb/VoxCPM2', load_denoiser=False, optimize=False, device='cpu'); T = m.tts_model
    for n in ('base_lm', 'residual_lm'): small(getattr(T, n)); gc.collect()
    T.float(); T.config.dtype = 'float32'; T.base_lm.setup_cache(1, 1500, 'cpu', torch.float32); T.residual_lm.setup_cache(1, 1500, 'cpu', torch.float32); gc.collect()
    C = mp.get_context('fork'); q = C.Queue(); [q.put(i) for i in range(len(jobs))]; [q.put(None) for _ in range(procs)]   # the workers share the model
    P = [C.Process(target=work, args=(m, jobs, q)) for _ in range(procs)]; [p.start() for p in P]; [p.join() for p in P]
    left = [j for j in jobs if not os.path.exists(j[0])]; print(len(left), 'left (out of memory? start it again)' if left else 'left')

plain = lambda x: ''.join(re.sub(r'[^a-zçğıöşü0-9 ]', '', x.replace('İ', 'i').replace('I', 'ı').lower().replace('â', 'a').replace('î', 'i').replace('û', 'u')).split())
def judge(d, take, whisper, ced, k=0, K=1):
    import librosa, sherpa_onnx as s
    R = s.OfflineRecognizer.from_whisper(encoder=whisper + '/turbo-encoder.int8.onnx', decoder=whisper + '/turbo-decoder.int8.onnx', tokens=whisper + '/turbo-tokens.txt', language='tr', task='transcribe', num_threads=1)
    T = s.AudioTagging(s.AudioTaggingConfig(model=s.AudioTaggingModelConfig(ced=ced + '/model.int8.onnx', num_threads=1), labels=ced + '/class_labels_indices.csv', top_k=527)); p = f'{d}/{take}.{k}.json'; out = json.load(open(p)) if os.path.exists(p) else {}
    for n, l in enumerate(lines()):
        if n % int(K) != int(k): continue
        f = f"{d}/{take}/{l['file']}.wav"
        if l['file'] in out or not os.path.exists(f): continue
        x, _ = librosa.load(f, sr=16000); z = np.zeros(4000, np.float32); S = R.create_stream(); S.accept_waveform(16000, np.concatenate([z, x, z])); R.decode_stream(S); h = S.result.text
        f0, v, pr = librosa.pyin(x, fmin=65, fmax=520, sr=16000, frame_length=1024, hop_length=320); g = f0[v]; g = g if len(g) else np.array([100.]); st = 12 * np.log2(g / np.median(g))
        e = np.abs(x) > .02; i = int(np.argmax(e)); j = len(x) - int(np.argmax(e[::-1])); q = T.create_stream(); q.accept_waveform(16000, x if len(x) > 16000 else np.pad(x, (0, 16000 - len(x)))); t = {k.name: k.prob for k in T.compute(q)}
        out[l['file']] = dict(q=round(difflib.SequenceMatcher(None, plain(l['text']), plain(h)).ratio(), 2), f0=round(float(np.median(g))), mel=round(float(np.percentile(st, 95) - np.percentile(st, 5)), 1), rate=round(len(plain(l['text'])) / max(.2, (j - i) / 16000), 1), end=round(float(np.abs(x[-800:]).max()), 3), bot=round(t.get('Speech synthesizer', 0), 2), h=h)
        if len(out) % 10 == 0: json.dump(out, open(p, 'w'), ensure_ascii=False)
    json.dump(out, open(p, 'w'), ensure_ascii=False); print(len(out), 'judged')
def faults(r, f0):   # what is wrong with a take, 0: nothing
    return max(0, .9 - r['q']) * 3 + max(0, r['bot'] - .15) * 1.5 + max(0, r['rate'] - 19) * .1 + max(0, 6 - r['rate']) * .2 + max(0, abs(np.log2(r['f0'] / f0)) - .42) * 2 + (r['end'] > .12) * .3 + max(0, 3 - r['mel']) * .05
def pick(d):
    J = {}; [J.setdefault(os.path.basename(p).split('.')[0], {}).update(json.load(open(p))) for p in glob.glob(f'{d}/[0-9]*.json')]; L = lines(); who = {l['file']: l['who'] for l in L}; os.makedirs(f'{d}/out', exist_ok=True); again = []
    mid = {w: np.median([r['f0'] for j in J.values() for f, r in j.items() if who.get(f) == w]) for w in S['sesler']}
    for l in L:
        f = l['file']; c = sorted((faults(j[f], mid[l['who']]), t) for t, j in J.items() if f in j)
        if not c: again.append(f); continue
        if c[0][0] > .25: again.append(f); print(round(float(c[0][0]), 2), f, l['text'], '|', J[c[0][1]][f])
        finish(f'{d}/{c[0][1]}/{f}.wav', f'{d}/out/{f}.mp3')
    json.dump(again, open(f'{d}/again.json', 'w')); print(len(L), 'lines,', len(again), 'to say again')
def finish(a, b):   # silence off both ends, the same loudness for all
    import soundfile as sf
    x, r = sf.read(a, dtype='float32'); e = np.abs(x) > .012; x = x[max(0, int(np.argmax(e)) - int(.04 * r)):len(x) - int(np.argmax(e[::-1])) + int(.1 * r)]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(r), '-i', '-', '-af', 'highpass=f=90,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120:makeup=2,loudnorm=I=-17:TP=-2:LRA=7,afade=t=in:d=0.02', '-ar', '32000', '-b:a', '40k', '-write_xing', '0', b], input=x.tobytes(), check=True)
if __name__ == '__main__': {'make': make, 'judge': judge, 'pick': pick}[sys.argv[1]](*sys.argv[2:])
