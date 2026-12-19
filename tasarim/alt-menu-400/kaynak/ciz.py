import cairosvg, io
from PIL import Image
Y='#F2B705'; BG='#0B0B0B'; MUT='#B3AB9B'; LINE='#34302B'
W,H=1080,460; SYS=362
ICON={
'ev':'<path d="M3.5 10.5 12 4l8.5 6.5V19.5a1.5 1.5 0 0 1-1.5 1.5h-4.5v-6h-5v6H5a1.5 1.5 0 0 1-1.5-1.5z"/>',
'takvim':'<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><line x1="3.5" y1="10" x2="20.5" y2="10"/><line x1="8" y1="3" x2="8" y2="7"/><line x1="16" y1="3" x2="16" y2="7"/>',
'arkadaslar':'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6z"/><circle cx="17" cy="9" r="2.5"/><path d="M17.5 14c2.4.3 4 2.2 4 5.5"/>',
'profil':'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z"/>'}
def ikon(ad,cx,cy,renk,s=62):
    k=s/24
    return f'<g transform="translate({cx-s/2},{cy-s/2}) scale({k})" fill="none" stroke="{renk}" stroke-width="2.25" stroke-linecap="square" stroke-linejoin="miter">{ICON[ad]}</g>'
def zil(cx,cy,renk,s=50,w=2.2):
    k=s/24
    return f'<g transform="translate({cx-s/2},{cy-s/2}) scale({k})" fill="none" stroke="{renk}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 8 2 8H4s2-2 2-8"/><path d="M10 21a2 2 0 0 0 4 0"/></g>'
XS=[120,330,540,750,960]
def ortak(no,not_):
    # ust icerik (soluk kart) + sistem cubugu + numara + aciklama
    s=f'<rect width="{W}" height="{H}" fill="{BG}"/>'
    s+=f'<rect x="40" y="-40" width="1000" height="150" rx="28" fill="#161412"/>'
    s+=f'<text x="64" y="150" font-family="Inter" font-weight="500" font-size="22" fill="#8A8278">{not_}</text>'
    s+=f'<rect x="0" y="{SYS}" width="{W}" height="{H-SYS}" fill="#000"/>'
    cy=SYS+(H-SYS)/2
    s+=f'<g fill="none" stroke="#9A958C" stroke-width="4"><rect x="250" y="{cy-20}" width="40" height="40" rx="6"/><circle cx="540" cy="{cy}" r="23"/><path d="M828 {cy-21} L792 {cy} L828 {cy+21}Z" stroke-linejoin="round"/></g>'
    s+=f'<rect x="18" y="16" width="96" height="46" rx="12" fill="#0B0B0B" stroke="{LINE}" stroke-width="2"/><text x="66" y="48" text-anchor="middle" font-family="Inter" font-weight="700" font-size="28" fill="#EDE6D6">{no}</text>'
    return s
def defs():
    return f'''<defs>
<linearGradient id="gy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F7C62A"/><stop offset="1" stop-color="#E2A904"/></linearGradient>
<linearGradient id="bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#171513"/><stop offset="1" stop-color="#100F0D"/></linearGradient>
<linearGradient id="kart" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#211E1A"/><stop offset="1" stop-color="#181613"/></linearGradient>
<radialGradient id="hale" cx="0.5" cy="0.5" r="0.5"><stop offset="0.6" stop-color="{Y}" stop-opacity="0.16"/><stop offset="1" stop-color="{Y}" stop-opacity="0"/></radialGradient>
<filter id="gol" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="14"/></filter>
<filter id="gol2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
</defs>'''
def d403():
    top=212; bot=SYS
    # centik: zil cevresinde yumusak oyuk
    r=60; cx=540
    p=(f'M0 {top} H{cx-r-26} C{cx-r-8} {top} {cx-r} {top+4} {cx-r+2} {top+14} '
       f'A{r-2} {r-2} 0 0 0 {cx+r-2} {top+14} C{cx+r} {top+4} {cx+r+8} {top} {cx+r+26} {top} H{W} V{bot} H0Z')
    s=ortak(403,'Zil: basınca üç hızlı seçenek yay şeklinde yukarı açılır')
    s+=f'<path d="{p}" fill="url(#bar)"/>'
    s+=f'<path d="M0 {top} H{cx-r-26} C{cx-r-8} {top} {cx-r} {top+4} {cx-r+2} {top+14} A{r-2} {r-2} 0 0 0 {cx+r-2} {top+14} C{cx+r} {top+4} {cx+r+8} {top} {cx+r+26} {top} H{W}" fill="none" stroke="#2C2824" stroke-width="2"/>'
    my=(top+bot)/2+4
    s+=f'<rect x="{XS[0]-58}" y="{my-38}" width="116" height="76" rx="26" fill="{Y}" fill-opacity="0.11" stroke="{Y}" stroke-opacity="0.22" stroke-width="1.5"/>'
    s+=ikon('ev',XS[0],my,Y)
    for i,a in [(1,'takvim'),(3,'arkadaslar'),(4,'profil')]: s+=ikon(a,XS[i],my,MUT)
    zy=top+6
    s+=f'<circle cx="{cx}" cy="{zy+10}" r="50" fill="#000" opacity="0.55" filter="url(#gol2)"/>'
    s+=f'<circle cx="{cx}" cy="{zy}" r="48" fill="url(#gy)"/>'
    s+=f'<circle cx="{cx}" cy="{zy}" r="46.5" fill="none" stroke="#FFE07A" stroke-opacity="0.45" stroke-width="1.5"/>'
    s+=zil(cx,zy,'#0B0B0B',48)
    return s
def d404():
    s=ortak(404,'Zil: basınca kart yukarı doğru büyüyüp oluşturma panelini açar')
    x0,x1,y0,y1=30,1050,208,334
    s+=f'<rect x="{x0+10}" y="{y0+26}" width="{x1-x0-20}" height="{y1-y0-10}" rx="40" fill="#000" opacity="0.7" filter="url(#gol)"/>'
    s+=f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" rx="40" fill="url(#kart)"/>'
    s+=f'<rect x="{x0+1}" y="{y0+1}" width="{x1-x0-2}" height="{y1-y0-2}" rx="39" fill="none" stroke="#3A352F" stroke-width="2"/>'
    my=(y0+y1)/2
    xs=[150,345,540,735,930]
    s+=f'<rect x="{xs[0]-50}" y="{my-40}" width="100" height="80" rx="24" fill="#2B2620"/>'
    s+=f'<rect x="{xs[0]-50}" y="{my-40}" width="100" height="80" rx="24" fill="none" stroke="#3E3830" stroke-width="1.5"/>'
    s+=ikon('ev',xs[0],my,Y,58)
    for i,a in [(1,'takvim'),(3,'arkadaslar'),(4,'profil')]: s+=ikon(a,xs[i],my,MUT,58)
    q=88; r=28
    s+=f'<rect x="{540-q/2-7}" y="{my-q/2-7}" width="{q+14}" height="{q+14}" rx="{r+6}" fill="none" stroke="{Y}" stroke-opacity="0.55" stroke-width="2"/>'
    s+=f'<rect x="{540-q/2}" y="{my-q/2}" width="{q}" height="{q}" rx="{r}" fill="url(#gy)"/>'
    s+=zil(540,my,'#0B0B0B',46)
    return s
def d405():
    s=ortak(405,'Zil: basınca ışık halkası bir kez dalgalanır, zil sallanır, oluştur açılır')
    top=226
    s+=f'<rect x="0" y="{top}" width="{W}" height="{SYS-top}" fill="url(#bar)"/>'
    s+=f'<rect x="0" y="{top}" width="{W}" height="1.5" fill="#2E2A25"/>'
    my=(top+SYS)/2+2
    s+=ikon('ev',XS[0],my-4,Y)
    s+=f'<rect x="{XS[0]-14}" y="{my+34}" width="28" height="6" rx="3" fill="{Y}"/>'
    for i,a in [(1,'takvim'),(3,'arkadaslar'),(4,'profil')]: s+=ikon(a,XS[i],my-4,MUT)
    cx=540; cy=top+12
    s+=f'<circle cx="{cx}" cy="{cy}" r="86" fill="url(#hale)"/>'
    s+=f'<circle cx="{cx}" cy="{cy}" r="56" fill="#121110"/>'
    s+=f'<circle cx="{cx}" cy="{cy}" r="56" fill="none" stroke="{Y}" stroke-opacity="0.45" stroke-width="2"/>'
    s+=f'<circle cx="{cx}" cy="{cy}" r="44" fill="url(#gy)"/>'
    s+=zil(cx,cy,'#0B0B0B',44)
    return s
def render(svg,yol,w=W,h=H):
    full=f'<svg xmlns="http://www.w3.org/2000/svg" width="{w*2}" height="{h*2}" viewBox="0 0 {w} {h}">{defs()}{svg}</svg>'
    im=Image.open(io.BytesIO(cairosvg.svg2png(bytestring=full.encode()))).convert('RGB')
    im=im.resize((w,h),Image.LANCZOS); im.save(yol); return im
out='/mnt/project-files/tasarim/alt-menu-400/'
ref=Image.open('/mnt/user-data/uploads/560959da-alt-menu-1.0.png').convert('RGB')
from PIL import ImageDraw, ImageFont
f=ImageFont.truetype('/home/user/kg/assets/fonts/Inter-SemiBold.ttf',30)
for no,fn in [(403,d403),(404,d404),(405,d405)]:
    im=render(fn(),f'{out}{no}.png')
    c=Image.new('RGB',(W*2+40,H+60),'#0B0B0B'); d=ImageDraw.Draw(c)
    rr=ref.resize((W,int(ref.height*W/ref.width)),Image.LANCZOS)
    c.paste(rr,(0,60+(H-rr.height)//2)); c.paste(im,(W+40,60))
    d.text((20,14),'Şu an (1.0)',font=f,fill='#B3AB9B'); d.text((W+60,14),f'{no} · yeni',font=f,fill='#F2B705')
    c.save(f'{out}{no}-kiyas.png')
