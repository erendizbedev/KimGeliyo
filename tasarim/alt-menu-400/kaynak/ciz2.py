import cairosvg, io, sys
import numpy as np
from PIL import Image, ImageFilter, ImageDraw, ImageFont, ImageChops
S=2; W,H=1080,1200; SYS=1078
Y='#F2B705'; BG='#0B0B0B'; TXT='#EDE6D6'; MUT='#B3AB9B'; DIM='#8E877B'; LINE='#2C2824'; SURF='#161412'
ICON={
'ev':'<path d="M3.5 10.5 12 4l8.5 6.5V19.5a1.5 1.5 0 0 1-1.5 1.5h-4.5v-6h-5v6H5a1.5 1.5 0 0 1-1.5-1.5z"/>',
'takvim':'<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><line x1="3.5" y1="10" x2="20.5" y2="10"/><line x1="8" y1="3" x2="8" y2="7"/><line x1="16" y1="3" x2="16" y2="7"/>',
'arkadaslar':'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6z"/><circle cx="17" cy="9" r="2.5"/><path d="M17.5 14c2.4.3 4 2.2 4 5.5"/>',
'profil':'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z"/>'}
def ikon(ad,cx,cy,renk,s=54,w=2.25):
    k=s/24
    return f'<g transform="translate({cx-s/2},{cy-s/2}) scale({k})" fill="none" stroke="{renk}" stroke-width="{w}" stroke-linecap="square" stroke-linejoin="miter">{ICON[ad]}</g>'
def zil(cx,cy,renk,s=50,w=2.3,op=1):
    k=s/24
    return f'<g opacity="{op}" transform="translate({cx-s/2},{cy-s/2}) scale({k})" fill="none" stroke="{renk}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 8 2 8H4s2-2 2-8"/><path d="M10 21a2 2 0 0 0 4 0"/></g>'
def T(x,y,t,size,fill,w=500,fam='Inter',anchor='start',ls=0,op=1):
    return f'<text x="{x}" y="{y}" font-family="{fam}" font-weight="{w}" font-size="{size}" fill="{fill}" text-anchor="{anchor}" letter-spacing="{ls}" opacity="{op}">{t}</text>'
def layer(body,defs=''):
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="{W*S}" height="{H*S}" viewBox="0 0 {W} {H}"><defs>{defs}</defs>{body}</svg>'
    return Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode()))).convert('RGBA')
def mask(body): return layer(body.replace('FILL','#fff')).getchannel('A')
def tint(m,color,alpha):
    c=Image.new('RGBA',m.size,color); a=m.point(lambda v:int(v*alpha)); c.putalpha(a); return c
def shadow(base,m,blur,color,alpha,dy=0,dx=0):
    m2=ImageChops.offset(m,dx*S,dy*S).filter(ImageFilter.GaussianBlur(blur*S))
    base.alpha_composite(tint(m2,color,alpha)); return base
def over(base,top): base.alpha_composite(top); return base

def icerik():
    d='''<linearGradient id="ban" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF8A3D"/><stop offset="0.45" stop-color="#D2386E"/><stop offset="1" stop-color="#4B33B8"/></linearGradient>
<radialGradient id="b1" cx="0.8" cy="0.2" r="0.6"><stop offset="0" stop-color="#FFD27A" stop-opacity="0.85"/><stop offset="1" stop-color="#FFD27A" stop-opacity="0"/></radialGradient>
<radialGradient id="b2" cx="0.15" cy="1" r="0.7"><stop offset="0" stop-color="#14B8A6" stop-opacity="0.75"/><stop offset="1" stop-color="#14B8A6" stop-opacity="0"/></radialGradient>
<linearGradient id="dk" x1="0" y1="0" x2="0" y2="1"><stop offset="0.35" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.55"/></linearGradient>
<clipPath id="bc"><path d="M36 340 a40 40 0 0 1 40 -40 H1004 a40 40 0 0 1 40 40 V500 H36Z"/></clipPath>'''
    AV=[('#F59E0B','#B45309','E'),('#22C55E','#15803D','A'),('#60A5FA','#1D4ED8','M'),('#F472B6','#BE185D','Z')]
    for i,(a,b,_) in enumerate(AV): d+=f'<linearGradient id="a{i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient>'
    AR=[('#FB923C','#9A3412','Ece'),('#A78BFA','#5B21B6','Mert'),('#34D399','#047857','Can'),('#F87171','#991B1B','Su'),('#38BDF8','#0369A1','Deniz'),('#FACC15','#A16207','Ali')]
    for i,(a,b,_) in enumerate(AR): d+=f'<radialGradient id="r{i}" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></radialGradient>'
    s=f'<rect width="{W}" height="{H}" fill="{BG}"/>'
    s+=T(40,118,'Bu hafta',25,MUT,500)
    gun=[('Pzt',15),('Sal',16),('Çar',17),('Per',18),('Cum',19),('Cmt',20),('Paz',21)]
    for i,(g,n) in enumerate(gun):
        x=36+i*(132+11); sel=(i==4)
        s+=f'<rect x="{x}" y="132" width="132" height="106" rx="26" fill="{"#2A2414" if sel else SURF}" stroke="{"#6E5612" if sel else LINE}" stroke-width="1.5"/>'
        s+=T(x+66,173,g,24,Y if sel else DIM,500,anchor='middle')
        s+=T(x+66,218,str(n),33,Y if sel else TXT,600,anchor='middle')
        if sel: s+=f'<circle cx="{x+66}" cy="228" r="3.5" fill="{Y}"/>'
    s+=T(40,282,'EN YAKIN BULUŞMA',22,Y,600,ls=3)
    s+=f'<rect x="36" y="300" width="1008" height="340" rx="40" fill="{SURF}" stroke="{LINE}" stroke-width="1.5"/>'
    s+=f'<g clip-path="url(#bc)"><rect x="36" y="300" width="1008" height="200" fill="url(#ban)"/><rect x="36" y="300" width="1008" height="200" fill="url(#b1)"/><rect x="36" y="300" width="1008" height="200" fill="url(#b2)"/>'
    s+='<circle cx="900" cy="330" r="130" fill="#fff" opacity="0.07"/><circle cx="980" cy="470" r="90" fill="#fff" opacity="0.05"/>'
    s+=f'<rect x="36" y="300" width="1008" height="200" fill="url(#dk)"/></g>'
    s+=f'<rect x="68" y="330" width="150" height="44" rx="22" fill="#000" fill-opacity="0.32"/>'+T(143,360,'2 gün kaldı',21,'#fff',600,anchor='middle')
    s+=T(68,440,'Cuma akşamı mangal',46,'#FFF6E6',600,fam='Bricolage Grotesque')
    s+=T(68,478,'Cum 19 Ara · 20:00 · Moda sahili',25,'#FFF6E6',500,op=0.9)
    for i,(a,b,c) in enumerate(AV):
        x=92+i*46
        s+=f'<circle cx="{x}" cy="570" r="28" fill="url(#a{i})" stroke="{SURF}" stroke-width="4"/>'+T(x,579,c,24,'#fff',600,anchor='middle')
    s+=T(290,563,'4 kişi geliyor',27,TXT,600)+T(290,596,'Sen de katıl mı?',22,DIM,500)
    s+=f'<rect x="806" y="540" width="206" height="62" rx="31" fill="none" stroke="{Y}" stroke-width="2"/>'+T(909,580,'Geliyorum',25,Y,600,anchor='middle')
    s+=f'<rect x="36" y="664" width="1008" height="118" rx="34" fill="{SURF}" stroke="{LINE}" stroke-width="1.5"/>'
    s+=f'<rect x="60" y="686" width="74" height="74" rx="22" fill="#221F1B"/>'+ikon('takvim',97,723,Y,40)
    s+=T(158,716,'Tüm etkinlikler',29,TXT,600)+T(158,750,'Tüm buluşmaların burada',22,DIM,500)
    s+=f'<path d="M1000 708 l14 15 l-14 15" fill="none" stroke="{DIM}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
    s+=T(40,830,'Arkadaşların',25,MUT,500)
    for i,(a,b,n) in enumerate(AR):
        x=110+i*172
        s+=f'<circle cx="{x}" cy="920" r="62" fill="url(#r{i})"/>'
        s+=f'<circle cx="{x}" cy="903" r="20" fill="#fff" opacity="0.28"/><path d="M{x-36} 968 a36 30 0 0 1 72 0" fill="#fff" opacity="0.22"/>'
        s+=T(x,1018,n,23,MUT,500,anchor='middle')
    return layer(s,d)

def ust_ve_sistem(im,no,not_):
    s=f'<rect x="0" y="0" width="{W}" height="82" fill="{BG}"/>'
    s+=f'<rect x="20" y="18" width="98" height="48" rx="14" fill="#1A1815" stroke="#3A352F" stroke-width="2"/>'+T(69,52,str(no),29,TXT,700,anchor='middle')
    s+=T(138,51,not_,24,MUT,500)
    s+=f'<rect x="0" y="{SYS}" width="{W}" height="{H-SYS}" fill="#000"/>'
    cy=SYS+(H-SYS)/2
    s+=f'<g fill="none" stroke="#A39D93" stroke-width="3.5"><rect x="252" y="{cy-19}" width="38" height="38" rx="6"/><circle cx="540" cy="{cy}" r="22"/><path d="M826 {cy-20} L792 {cy} L826 {cy+20}Z" stroke-linejoin="round"/></g>'
    return over(im,layer(s))

def fade(im,y0,y1,alpha=0.92):
    g=f'<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{BG}" stop-opacity="0"/><stop offset="1" stop-color="{BG}" stop-opacity="{alpha}"/></linearGradient>'
    return over(im,layer(f'<rect x="0" y="{y0}" width="{W}" height="{y1-y0}" fill="url(#f)"/><rect x="0" y="{y1}" width="{W}" height="{H-y1}" fill="{BG}" fill-opacity="{alpha}"/>',g))

def bitir(im,yol):
    o=im.convert('RGB').resize((W,H),Image.LANCZOS); o.save(yol); return o

# ---------- 406 CAM ----------
def d406():
    im=icerik()
    im=fade(im,1000,1062,0.75)
    x0,y0,x1,y1,r=28,914,1052,1046,50
    pm=mask(f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" rx="{r}" fill="FILL"/>')
    shadow(im,pm,26,'#000',0.75,dy=16)
    bl=im.filter(ImageFilter.GaussianBlur(22*S))
    arr=np.asarray(bl).astype(float)
    # biraz canlandir + koyulastir
    g=arr[...,:3].mean(axis=2,keepdims=True); arr[...,:3]=g+(arr[...,:3]-g)*1.35
    arr[...,:3]=arr[...,:3]*0.42+np.array([18,16,14])*0.58*0.55
    bl=Image.fromarray(np.clip(arr,0,255).astype('uint8'))
    bl.putalpha(pm); im.alpha_composite(bl)
    gd='''<linearGradient id="gs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.30"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.08"/><stop offset="1" stop-color="#fff" stop-opacity="0.04"/></linearGradient>
<linearGradient id="gf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.07"/><stop offset="0.45" stop-color="#fff" stop-opacity="0"/></linearGradient>'''
    im=over(im,layer(f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" rx="{r}" fill="url(#gf)"/><rect x="{x0+0.75}" y="{y0+0.75}" width="{x1-x0-1.5}" height="{y1-y0-1.5}" rx="{r-0.75}" fill="none" stroke="url(#gs)" stroke-width="1.5"/>',gd))
    XS=[132,330,540,750,948]; iy=964; ly=1020
    # secili isima
    gm=mask(f'<ellipse cx="{XS[0]}" cy="{iy+2}" rx="62" ry="44" fill="FILL"/>')
    shadow(im,gm,22,Y,0.42)
    s=ikon('ev',XS[0],iy,Y,52)+T(XS[0],ly,'Ana sayfa',21,Y,600,anchor='middle')
    s+=f'<rect x="{XS[0]-16}" y="{y1-12}" width="32" height="4" rx="2" fill="{Y}" opacity="0.9"/>'
    for i,a,l in [(1,'takvim','Etkinlikler'),(3,'arkadaslar','Arkadaşlar'),(4,'profil','Profil')]:
        s+=ikon(a,XS[i],iy,'#CFC7B8',52)+T(XS[i],ly,l,21,'#A9A194',500,anchor='middle')
    s+=T(540,ly,'Oluştur',21,'#A9A194',500,anchor='middle')
    im=over(im,layer(s))
    # zil kuresi
    cx,cy,R=540,904,62
    shadow(im,mask(f'<ellipse cx="{cx}" cy="{cy+44}" rx="58" ry="26" fill="FILL"/>'),14,'#000',0.9)
    shadow(im,mask(f'<circle cx="{cx}" cy="{cy+8}" r="{R+4}" fill="FILL"/>'),20,'#000',0.6)
    shadow(im,mask(f'<circle cx="{cx}" cy="{cy}" r="{R}" fill="FILL"/>'),34,'#F5B000',0.30)
    zd='''<radialGradient id="sp" cx="0.5" cy="0.5" r="0.5" fx="0.36" fy="0.28"><stop offset="0" stop-color="#FFE68C"/><stop offset="0.38" stop-color="#F9C51A"/><stop offset="0.78" stop-color="#E6A300"/><stop offset="1" stop-color="#A96F00"/></radialGradient>
<radialGradient id="hl" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff" stop-opacity="0.75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF1B8" stop-opacity="0.9"/><stop offset="0.5" stop-color="#FFF1B8" stop-opacity="0"/><stop offset="0.85" stop-color="#FFD24A" stop-opacity="0"/><stop offset="1" stop-color="#FFD24A" stop-opacity="0.7"/></linearGradient>'''
    s=f'<circle cx="{cx}" cy="{cy}" r="{R+7}" fill="none" stroke="#0B0B0B" stroke-opacity="0.55" stroke-width="5"/>'
    s+=f'<circle cx="{cx}" cy="{cy}" r="{R}" fill="url(#sp)"/>'
    s+=f'<circle cx="{cx}" cy="{cy}" r="{R-1}" fill="none" stroke="url(#rim)" stroke-width="2"/>'
    s+=f'<ellipse cx="{cx-16}" cy="{cy-32}" rx="30" ry="15" fill="url(#hl)" transform="rotate(-22 {cx-16} {cy-32})"/>'
    s+=zil(cx,cy+2.5,'#FFE9A0',56,2.5,0.55)+zil(cx,cy+1,'#1A1204',56,2.5)
    im=over(im,layer(s,zd))
    return ust_ve_sistem(im,406,'Basınca: zil küresi içe basılıp parlar, yeni etkinlik camın altından yukarı açılır')

# ---------- 407 SIVI ----------
def d407():
    im=icerik(); im=fade(im,830,960,1.0)
    XS=[132,330,540,750,948]
    x0,y0,x1,y1,r=24,936,1056,1050,40
    bx,by,br=XS[0],922,64
    raw=mask(f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" rx="{r}" fill="FILL"/><circle cx="{bx}" cy="{by}" r="{br}" fill="FILL"/>')
    b=raw.filter(ImageFilter.GaussianBlur(16*S))
    m=b.point(lambda v:255 if v>118 else 0).filter(ImageFilter.GaussianBlur(0.8))
    shadow(im,m,24,'#000',0.85,dy=14)
    fd='<linearGradient id="bf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#211E1A"/><stop offset="1" stop-color="#131110"/></linearGradient>'
    fill=layer(f'<rect width="{W}" height="{H}" fill="url(#bf)" transform="translate(0 {y0-120}) scale(1 0.15)"/>',fd)
    fill=layer(f'<rect x="0" y="{by-br-4}" width="{W}" height="{y1-by+br+4}" fill="url(#bf)"/>',fd)
    fl=fill.copy(); fl.putalpha(ImageChops.multiply(fill.getchannel('A'),m)); im.alpha_composite(fl)
    rim=ImageChops.subtract(m,ImageChops.offset(m,0,2*S))
    im.alpha_composite(tint(rim,'#ffffff',0.16))
    # sari daire
    shadow(im,mask(f'<circle cx="{bx}" cy="{by+6}" r="46" fill="FILL"/>'),16,'#F2B705',0.35)
    yd='<linearGradient id="yc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFCF2E"/><stop offset="1" stop-color="#E9AA00"/></linearGradient>'
    s=f'<circle cx="{bx}" cy="{by}" r="46" fill="url(#yc)"/><circle cx="{bx}" cy="{by}" r="45" fill="none" stroke="#FFE68A" stroke-opacity="0.6" stroke-width="1.5"/>'
    s+=ikon('ev',bx,by,'#0B0B0B',44,2.4)+T(bx,1028,'Ana sayfa',21,Y,600,anchor='middle')
    iy=993
    for i,a in [(1,'takvim'),(3,'arkadaslar'),(4,'profil')]: s+=ikon(a,XS[i],iy,'#A9A194',50)
    im=over(im,layer(s,yd))
    # zil kare
    q=92; cx,cy=540,iy
    shadow(im,mask(f'<rect x="{cx-q/2}" y="{cy-q/2}" width="{q}" height="{q}" rx="30" fill="FILL"/>'),18,'#F08A1C',0.35,dy=6)
    zd='''<linearGradient id="zq" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD02A"/><stop offset="0.55" stop-color="#F5AE0C"/><stop offset="1" stop-color="#EE8420"/></linearGradient>
<linearGradient id="zr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF0B0" stop-opacity="0.8"/><stop offset="0.4" stop-color="#FFF0B0" stop-opacity="0"/></linearGradient>'''
    s=f'<rect x="{cx-q/2}" y="{cy-q/2}" width="{q}" height="{q}" rx="30" fill="url(#zq)"/>'
    s+=f'<rect x="{cx-q/2+0.75}" y="{cy-q/2+0.75}" width="{q-1.5}" height="{q-1.5}" rx="29" fill="none" stroke="url(#zr)" stroke-width="1.5"/>'
    s+=zil(cx-3,cy+3,'#140D02',46,2.4)
    px,py=cx+20,cy-19
    s+=f'<circle cx="{px}" cy="{py}" r="13" fill="#140D02"/><path d="M{px-6} {py} H{px+6} M{px} {py-6} V{py+6}" stroke="#FFC21E" stroke-width="3" stroke-linecap="round"/>'
    im=over(im,layer(s,zd))
    return ust_ve_sistem(im,407,'Basınca: sarı baloncuk sıvı gibi yeni sekmeye kayar · zil+ yeni etkinlik açar')

# ---------- 408 ADA ----------
def d408():
    im=icerik(); im=fade(im,850,975,1.0)
    cy=990; h=116; r=58
    L=(32,438); R=(642,1048)
    cm=mask(''.join(f'<rect x="{a}" y="{cy-h/2}" width="{b-a}" height="{h}" rx="{r}" fill="FILL"/>' for a,b in (L,R)))
    shadow(im,cm,22,'#000',0.95,dy=14)
    gd='''<linearGradient id="cs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.16"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.05"/><stop offset="1" stop-color="#fff" stop-opacity="0.03"/></linearGradient>
<linearGradient id="cf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0E0D0C"/><stop offset="1" stop-color="#000"/></linearGradient>
<linearGradient id="pl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#F2B705" stop-opacity="0.22"/><stop offset="1" stop-color="#F2B705" stop-opacity="0.10"/></linearGradient>
<radialGradient id="bz" cx="0.5" cy="0.5" r="0.5" fx="0.4" fy="0.3"><stop offset="0" stop-color="#FFD84A"/><stop offset="0.7" stop-color="#F2B705"/><stop offset="1" stop-color="#D99A00"/></radialGradient>'''
    s=''
    for a,b in (L,R):
        s+=f'<rect x="{a}" y="{cy-h/2}" width="{b-a}" height="{h}" rx="{r}" fill="url(#cf)"/>'
        s+=f'<rect x="{a+0.75}" y="{cy-h/2+0.75}" width="{b-a-1.5}" height="{h-1.5}" rx="{r-0.75}" fill="none" stroke="url(#cs)" stroke-width="1.5"/>'
    px0,px1=L[0]+12,L[0]+274; ph=h-24
    s+=f'<rect x="{px0}" y="{cy-ph/2}" width="{px1-px0}" height="{ph}" rx="{ph/2}" fill="url(#pl)" stroke="#F2B705" stroke-opacity="0.28" stroke-width="1.5"/>'
    s+=ikon('ev',px0+56,cy,Y,46)+T(px0+96,cy+10,'Ana sayfa',29,Y,600)
    s+=ikon('takvim',(px1+L[1])/2,cy,'#A9A194',48)
    s+=ikon('arkadaslar',R[0]+101,cy,'#A9A194',48)+ikon('profil',R[1]-101,cy,'#A9A194',48)
    im=over(im,layer(s,gd))
    cx=540
    shadow(im,mask(f'<circle cx="{cx}" cy="{cy}" r="56" fill="FILL"/>'),30,'#F2B705',0.33)
    shadow(im,mask(f'<circle cx="{cx}" cy="{cy+10}" r="54" fill="FILL"/>'),14,'#000',0.7)
    s=f'<circle cx="{cx}" cy="{cy}" r="82" fill="none" stroke="{Y}" stroke-opacity="0.14" stroke-width="1.5"/>'
    s+=f'<circle cx="{cx}" cy="{cy}" r="69" fill="none" stroke="{Y}" stroke-opacity="0.42" stroke-width="2"/>'
    s+=f'<circle cx="{cx}" cy="{cy}" r="54" fill="url(#bz)"/><circle cx="{cx}" cy="{cy}" r="53" fill="none" stroke="#FFEB9C" stroke-opacity="0.55" stroke-width="1.5"/>'
    s+=zil(cx,cy+1,'#140D02',48,2.4)
    im=over(im,layer(s,gd))
    return ust_ve_sistem(im,408,'Basınca: ada açılır, sekme adı belirir · zil nabız atar, yeni etkinlik açılır')

out='/mnt/project-files/tasarim/alt-menu-400/'
ref=Image.open('/mnt/user-data/uploads/560959da-alt-menu-1.0.png').convert('RGB')
f=ImageFont.truetype('/home/user/kg/assets/fonts/Inter-SemiBold.ttf',30)
for no in [int(a) for a in sys.argv[1:]]:
    fn={406:d406,407:d407,408:d408}[no]
    o=bitir(fn(),f'{out}{no}.png')
    cr=o.crop((0,800,W,H))
    rr=ref.resize((W,int(ref.height*W/ref.width)),Image.LANCZOS)
    ch=cr.height
    c=Image.new('RGB',(W*2+40,ch+70),'#0B0B0B'); d=ImageDraw.Draw(c)
    c.paste(rr,(0,70+ch-rr.height-0)); c.paste(cr,(W+40,70))
    d.text((20,18),'Şu an (1.0)',font=f,fill='#B3AB9B'); d.text((W+60,18),f'{no} · yeni',font=f,fill='#F2B705')
    c.save(f'{out}{no}-kiyas.png')
    print('ok',no)
