#!/usr/bin/env python3
"""Makes the passengers' and the driver's lines (js/talk.js) with Supertonic 3 (sherpa-onnx, MIT code, model on GitHub releases of k2-fsa/sherpa-onnx).
Every take is heard by Whisper small and the clearest of three stays. These are computer voices: nothing goes into konusma/ before Patron has approved it on
the sound page (yapitlar/ses, konusma/<voice>.json there). Needs: pip install sherpa-onnx soundfile numpy, ffmpeg, a working folder with m/ (Supertonic), w/ (Whisper
small) and lines.json [[file, voice, text], ...] out of LINES of js/talk.js. Run there: python3 say.py PART PARTS"""
import sherpa_onnx as s, sys, json, os, re, difflib, subprocess, numpy as np
d='m/'
def make(threads=2):
    c=s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(supertonic=s.OfflineTtsSupertonicModelConfig(duration_predictor=d+'duration_predictor.int8.onnx',text_encoder=d+'text_encoder.int8.onnx',vector_estimator=d+'vector_estimator.int8.onnx',vocoder=d+'vocoder.int8.onnx',tts_json=d+'tts.json',unicode_indexer=d+'unicode_indexer.bin',voice_style=d+'voice.bin'),num_threads=threads))
    return s.OfflineTts(c)
def say(t,text,sid,speed=1.0,steps=16):
    g=s.GenerationConfig(); g.sid=sid; g.speed=speed; g.num_steps=steps; g.extra={'lang':'tr'}
    a=t.generate(text,g); return np.array(a.samples,dtype=np.float32),a.sample_rate
k,K=int(sys.argv[1]),int(sys.argv[2]); os.makedirs('out',exist_ok=True)
C=dict(g1=(5,1.08,1.03),g2=(1,1.08,1.0),e1=(7,1.02,1.0),e2=(9,1.06,.97),a1=(6,.9,.97),a2=(9,.94,1.03),k1=(3,1.02,1.0),k2=(0,1.08,1.0),t1=(4,.88,.96),t2=(2,.96,.98),s=(8,1.04,1.0))  # voice, speed, pitch
t=make(1); R=sherpa=s.OfflineRecognizer.from_whisper(encoder='w/small-encoder.int8.onnx',decoder='w/small-decoder.int8.onnx',tokens='w/small-tokens.txt',language='tr',task='transcribe',num_threads=1)
L=json.load(open('lines.json')); n=lambda x:re.sub(r'[^a-zçğıöşüâ0-9 ]','',x.replace('İ','i').replace('I','ı').lower()).split()
def hear(x,r):
    S=R.create_stream(); S.accept_waveform(r,np.concatenate([np.zeros(r//4,np.float32),x,np.zeros(r//4,np.float32)])); R.decode_stream(S); return S.result.text
rep=open(f'rep{k}.txt','a')
for i,(f,who,text) in enumerate(L):
    if i%K!=k or os.path.exists(f'out/{f}.mp3'): continue
    sid,sp,pi=C[who]; best=None
    for a in range(3):
        x,r=say(t,text,sid,sp,steps=[16,24,32][a]); h=hear(x,r); q=difflib.SequenceMatcher(None,''.join(n(text)),''.join(n(h))).ratio()
        if best is None or q>best[0]: best=(q,x,h)
        if q>.97: break
    q,x,h=best; e=np.abs(x)>.012; i0,i1=np.argmax(e),len(x)-np.argmax(e[::-1]); x=x[max(0,i0-int(.04*r)):i1+int(.1*r)]
    af=f'asetrate={int(r*pi)},aresample=48000,atempo={1/pi:.4f},' if pi!=1 else ''
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ac','1','-ar',str(r),'-i','-','-af',af+'highpass=f=90,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120:makeup=2,loudnorm=I=-17:TP=-2:LRA=7,afade=t=in:d=0.02','-ar','44100','-b:a','64k',f'out/{f}.mp3'],input=x.tobytes(),check=True)
    rep.write(f'{q:.2f}\t{f}\t{text}\t{h}\n'); rep.flush()
