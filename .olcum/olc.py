import subprocess,re,time,json,statistics as st,sys,os,urllib.request
P='com.kimgeliyo.app'
IZ=[]
def sh(c,t=90): return subprocess.run(c,shell=True,capture_output=True,text=True,timeout=t).stdout
def adb(c,t=90): return sh('adb shell '+json.dumps(c),t)
def srv(p): return json.load(urllib.request.urlopen('http://127.0.0.1:8787'+p))
os.makedirs('sonuc',exist_ok=True)
def dur(): adb(f'am force-stop {P}'); time.sleep(1.2)
def ac(isaret,bekle):
    dur(); sh('adb logcat -b all -c'); srv('/__sayac'); o=adb(f'am start -W -n {P}/.MainActivity')
    tt=int((re.search(r'TotalTime: (\d+)',o) or [0,'0'])[1]); son=time.time()+bekle; an=None
    while time.time()<son:
        L=sh('adb logcat -d -v epoch -b main,events,system')
        a=re.search(r'(\d{9,}\.\d+)\s.*am_proc_start:.*'+P,L); b=re.search(r'(\d{9,}\.\d+)\s.*OLCUM '+isaret,L)
        if a and b: an=round((float(b[1])-float(a[1]))*1000); break
        time.sleep(.25)
    iz={}
    for m in re.finditer(r'(\d{9,}\.\d+)\s.*OLCUM ([a-z]+-[a-z]+)',L): iz.setdefault(m[2],round((float(m[1])-float(a[1]))*1000) if a else None)
    IZ.append(iz); return tt,an,L
def dugum():
    adb('uiautomator dump /sdcard/d.xml'); x=adb('cat /sdcard/d.xml'); r={}
    for m in re.finditer(r'resource-id="([^"]+)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',x): r[m[1].split('/')[-1]]=((int(m[2])+int(m[4]))//2,(int(m[3])+int(m[5]))//2)
    return r
def token():
    d='/data/data/'+P+'/files/SQLite'; sh('rm -rf db; mkdir db; adb root'); time.sleep(3); sh('adb wait-for-device')
    sh(f'adb pull {d}/. db/'); print(os.listdir('db')); f='db/ExpoSQLiteStorage'
    print(sh(f"sqlite3 {f} \".schema\" \"INSERT OR REPLACE INTO storage(key,value) VALUES('kimgeliyo.remote.token','olcum-anahtari-0123456789abcdef'),('kimgeliyo.bildirim-karti.kapali','1');\" 'PRAGMA wal_checkpoint(TRUNCATE);' 'select key from storage' 2>&1"))
    u=adb(f'stat -c %u:%g {d}').strip(); adb(f'rm -f {d}/ExpoSQLiteStorage*'); sh(f'adb push {f} {d}/ExpoSQLiteStorage'); adb(f'chown {u} {d}/ExpoSQLiteStorage; chmod 600 {d}/ExpoSQLiteStorage; restorecon -R {d}')
def olcek(v): [adb(f'settings put global {k} {v}') for k in ('window_animation_scale','transition_animation_scale','animator_duration_scale')]
def cek(ad): sh(f'adb exec-out screencap -p > sonuc/{ad}.png')
def gfx():
    o=adb(f'dumpsys gfxinfo {P}'); g=lambda k:(re.search(k+r': ([\d.]+)',o) or [0,'-1'])[1]
    return dict(kare=int(g('Total frames rendered')),takilan=int(g('Janky frames')),p50=int(g('50th percentile')),p90=int(g('90th percentile')),p95=int(g('95th percentile')),p99=int(g('99th percentile')))
def tur(ad,apk,n,ilk,R):
    IZ.clear()
    adb(f'pm uninstall {P}'); print(sh(f'adb install -r {apk}',180)); olcek(0); srv('/__ayar?ms=400')
    ac('karsilama',40); time.sleep(3)
    if ilk: cek(ad+'-karsilama')
    if ilk:
        for g in (0.3,0.7): dur(); subprocess.Popen(['adb','shell',f'am start -n {P}/.MainActivity'],stdout=subprocess.DEVNULL); time.sleep(g); cek(f'{ad}-acilis-{g}')
    k=[ac('karsilama',30)[:2] for _ in range(n)]; R['cikis_ilk_kare']=[a for a,_ in k]; R['cikis_ekran']=[b for _,b in k]
    dur(); token()
    for ms,m in ((400,n),(2500,3)):
        srv(f'/__ayar?ms={ms}'); ac('ana-ready',40)
        k=[ac('ana-ready',40) for _ in range(m)]; R[f'giris{ms}_ilk_kare']=[a for a,_,_ in k]; R[f'giris{ms}_liste']=[b for _,b,_ in k]
        time.sleep(4); s=srv('/__sayac'); R[f'istek{ms}']=s
        if ilk and ms==2500: dur(); adb(f'am start -n {P}/.MainActivity'); time.sleep(1.8); cek(ad+'-beklerken')
    srv('/__ayar?ms=400'); _,_,L=ac('ana-ready',40); time.sleep(5); open(f'sonuc/{ad}-logcat.txt','w').write(sh('adb logcat -d'))
    if ilk: cek(ad+'-ana')
    d={}
    for _ in range(4):
        d=dugum()
        if 'alt-menu-profil' in d: break
        time.sleep(2)
    else: print('dump yok'); d={'alt-menu-index':(131,2211),'alt-menu-etkinlikler':(335,2211),'alt-menu-etkinlik-olustur':(540,2211),'alt-menu-arkadaslar':(744,2211),'alt-menu-profil':(949,2211)}
    print({k:v for k,v in d.items() if 'alt-menu' in k}); w,h=map(int,re.search(r'(\d+)x(\d+)',adb('wm size')).groups())
    R['iz']=list(IZ)
    olcek(1); time.sleep(1); S=('alt-menu-etkinlikler','alt-menu-arkadaslar','alt-menu-profil','alt-menu-index')
    for s in S:
        adb('input tap %d %d'%d[s]); time.sleep(3)
        if ilk: cek(ad+'-'+s[9:])
    adb(f'dumpsys gfxinfo {P} reset')
    for _ in range(3):
        for s in S: adb('input tap %d %d'%d[s]); time.sleep(1.2)
    R['sekme_gecisi']=gfx(); adb(f'dumpsys gfxinfo {P} reset')
    for s in S[:2]:
        adb('input tap %d %d'%d[s]); time.sleep(1.5)
        for _ in range(4): adb(f'input swipe {w//2} {h*3//4} {w//2} {h//4} 180'); time.sleep(.7)
        for _ in range(4): adb(f'input swipe {w//2} {h//4} {w//2} {h*3//4} 180'); time.sleep(.5)
    R['kaydirma']=gfx(); adb('input tap %d %d'%d[S[3]]); time.sleep(1.5); sh('adb logcat -c')
    for _ in range(5): adb('input tap %d %d'%d['alt-menu-etkinlik-olustur']); time.sleep(2.2); adb('input keyevent 4'); time.sleep(1.5)
    L=sh('adb logcat -d -v epoch -s ReactNativeJS'); open(f'sonuc/{ad}-ses.txt','a').write(L); g=[];is_=None
    for m in re.finditer(r'\s([\d.]+)\s.*OLCUM (ses-\S+)(.*)',L):
        if m[2]=='ses-iste': is_=float(m[1])
        elif m[2]=='ses-durum' and ' true' in m[3] and is_: g.append(round((float(m[1])-is_)*1000)); is_=None
    R['ses_gecikme']=g
    o=adb(f'dumpsys meminfo {P}'); R['bellek_mb']=round(int((re.search(r'TOTAL PSS:\s+(\d+)',o) or re.search(r'TOTAL\s+(\d+)',o))[1])/1024)
    R['cokme']=len(re.findall(r'FATAL EXCEPTION|E ReactNativeJS',sh('adb logcat -d')))
    print(ad,json.dumps(R)); return R
T={}
time.sleep(40)
for i,ad in enumerate(('isinma','once','sonra','satir','once','sonra','satir')):
    R={}; T.setdefault(ad,[]).append(R)
    try: tur(ad,f"apk/{'once' if ad=='isinma' else ad}.apk",2 if i==0 else 5,i in (1,2),R)
    except Exception as e: import traceback; traceback.print_exc(); R['hata']=repr(e)
    json.dump(T,open('sonuc/olcum.json','w'),indent=1); print('ARA',ad,json.dumps(R),flush=True)
L=open('sonuc/sonra-logcat.txt').read(); pid=(re.search(r'\s(\d+)\s+\d+ I ReactNativeJS',L) or [0,'x'])[1]; print('\n'.join([l for l in L.split('\n') if f' {pid} ' in l][:160]))

print('SONUC '+json.dumps(T))
import base64,io,glob
from PIL import Image
for f in sorted(glob.glob('sonuc/*.png')):
    try:
        g=Image.open(f).convert('RGB'); g=g.resize((720,g.height*720//g.width),Image.LANCZOS); b=io.BytesIO(); g.save(b,'WEBP',quality=88); print('RESIM '+f[6:-4]+' '+base64.b64encode(b.getvalue()).decode())
    except Exception as e: print('resim yok',f,e)
for f in glob.glob('sonuc/*-ses.txt'): print(open(f).read()[-6000:])
