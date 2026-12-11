import numpy as np, wave, sys, os
SR=44100
def env(n,a=0.005,d=1.0):
    t=np.arange(n)/SR
    e=np.exp(-t/d); att=int(a*SR)
    e[:att]*=np.linspace(0,1,att); return e
def bell(f,dur,d=0.6,partials=((1,1),(2.0,.35),(3.01,.15),(4.2,.08))):
    n=int(dur*SR); t=np.arange(n)/SR; s=np.zeros(n)
    for m,a in partials: s+=a*np.sin(2*np.pi*f*m*t)*np.exp(-t/(d/(m**0.5)))
    return s*env(n,0.003,10)
def place(buf,s,at):
    i=int(at*SR); buf[i:i+len(s)]+=s[:len(buf)-i]
def out(name,buf):
    buf=buf/np.max(np.abs(buf))*0.89
    # short reverb-ish tail
    d=int(0.045*SR); r=buf.copy()
    for k,g in ((1,.25),(2,.12),(3,.06)): r[k*d:]+=g*buf[:-k*d]
    r=r/np.max(np.abs(r))*0.89
    with wave.open(name,'w') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(SR)
        w.writeframes((r*32767).astype(np.int16).tobytes())
o=sys.argv[1]
# zil-1: klasik ding-dong (E5 -> C5)
b=np.zeros(int(2.6*SR)); place(b,bell(659.25,1.4,0.7),0); place(b,bell(523.25,2.0,0.9),0.55); out(f'{o}/zil-1.wav',b)
# zil-2: Westminster 4 nota (E5 C5 D5 G4)
b=np.zeros(int(3.0*SR))
for i,f in enumerate([659.25,523.25,587.33,392.0]): place(b,bell(f,1.6,0.6),i*0.42)
out(f'{o}/zil-2.wav',b)
# zil-3: modern elektronik iki ton (yumuşak sinüs, G5 -> D5)
def soft(f,dur,d):
    n=int(dur*SR);t=np.arange(n)/SR
    return (np.sin(2*np.pi*f*t)+.2*np.sin(2*np.pi*2*f*t))*np.exp(-t/d)*env(n,0.02,10)
b=np.zeros(int(1.8*SR)); place(b,soft(783.99,0.9,0.25),0); place(b,soft(587.33,1.2,0.35),0.35); out(f'{o}/zil-3.wav',b)
# zil-4: modern üç nota yükselen çan (C6 E6 G6, parlak)
b=np.zeros(int(2.0*SR))
for i,f in enumerate([1046.5,1318.5,1568.0]): place(b,bell(f,1.4,0.45,((1,1),(2.76,.3),(5.4,.1))),i*0.16)
out(f'{o}/zil-4.wav',b)
# zil-5: mekanik çift vuruşlu ding-ding (metalik, A5 iki kez)
b=np.zeros(int(1.6*SR))
for at in (0,0.28): place(b,bell(880,1.2,0.35,((1,1),(2.32,.5),(4.25,.3),(6.8,.12))),at)
out(f'{o}/zil-5.wav',b)
