import numpy as np, wave, sys
SR=48000; rng=np.random.default_rng(7)
def chime(f, dur, decay=2.5, bright=1.0, hard=0.002):
    # tubular/bar chime: inharmonic partials, each a detuned pair (beating), mallet click
    n=int(dur*SR); t=np.arange(n)/SR; s=np.zeros(n)
    parts=[(1.0,1.0,1.0),(2.756,0.45*bright,0.55),(5.404,0.22*bright,0.32),(8.933,0.08*bright,0.2),(0.5,0.12,1.3)]
    for m,a,dk in parts:
        fr=f*m
        if fr>16000: continue
        for det,ph in ((1.0,0),(1.0+0.0009*m,rng.uniform(0,6.28))):
            s+=0.5*a*np.sin(2*np.pi*fr*det*t+ph)*np.exp(-t/(decay*dk))
    att=int(hard*SR); s[:att]*=np.linspace(0,1,att)**2
    # felt-mallet thump
    k=int(0.012*SR); thump=rng.normal(0,1,k)*np.exp(-np.arange(k)/(0.003*SR))
    thump=np.convolve(thump,np.ones(24)/24,'same')*0.25
    s[:k]+=thump
    return s
def reverb(x, rt=2.2, wet=0.32):
    # stereo synthetic room IR (exponentially decaying filtered noise + early reflections)
    n=int(rt*SR); t=np.arange(n)/SR; out=[]
    for ch in range(2):
        ir=rng.normal(0,1,n)*np.exp(-6.9*t/rt)
        ir=np.convolve(ir,np.ones(6)/6,'same')  # darken
        for d,g in ((0.011,0.5),(0.019,0.35),(0.027+0.004*ch,0.3),(0.041,0.2)): ir[int(d*SR)]+=g*8
        ir[:int(0.008*SR)]=0
        L=len(x)+n; N=1<<(L-1).bit_length()
        y=np.fft.irfft(np.fft.rfft(x,N)*np.fft.rfft(ir,N),N)[:L]
        y/=np.max(np.abs(y))
        dry=np.concatenate([x/np.max(np.abs(x)),np.zeros(n)])
        out.append((1-wet)*dry+wet*y)
    return np.stack(out,1)
def place(buf,s,at,pan=0.0):
    i=int(at*SR); m=min(len(s),len(buf)-i); buf[i:i+m]+=s[:m]
def save(name,st,length):
    st=st[:int(length*SR)]
    fo=int(0.4*SR); st[-fo:]*=np.linspace(1,0,fo)[:,None]
    st=st/np.max(np.abs(st))*0.89
    with wave.open(name,'w') as w:
        w.setnchannels(2);w.setsampwidth(2);w.setframerate(SR)
        w.writeframes((st*32767).astype(np.int16).tobytes())
o=sys.argv[1]
# lux-1: luxury two-tone tubular chime ding-dong (G5 -> Eb5), long natural tail
b=np.zeros(int(3.2*SR))
place(b,chime(783.99,3.2,2.2,0.9),0.0)
place(b,0.95*chime(622.25,3.0,2.6,0.9),0.62)
save(f'{o}/zil-lux-1.wav',reverb(b,2.4,0.30),3.4)
# lux-2: modern premium 3-note chime, soft mallet on metal bars (C6 G5 E5 descending... then gentle)
b=np.zeros(int(3.2*SR))
for i,(f,a) in enumerate([(1046.5,0.8),(783.99,0.9),(1318.5,0.75)]):
    place(b,a*chime(f,3.0,1.6,0.6,0.004),i*0.30)
save(f'{o}/zil-lux-2.wav',reverb(b,2.8,0.38),3.2)
