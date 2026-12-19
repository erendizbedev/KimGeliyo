import sys
src=open('/home/user/am/ciz2.py').read().split("out='/mnt")[0]
exec(src)
import cairosvg, io
from PIL import Image, ImageFilter, ImageChops
FW,FH=1080,1400
def layerW(body,w,h,defs=''):
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="{w*S}" height="{h*S}" viewBox="0 0 {w} {h}"><defs>{defs}</defs>{body}</svg>'
    return Image.open(io.BytesIO(cairosvg.svg2png(bytestring=svg.encode()))).convert('RGBA')

BELLA="M12 3.2a6.1 6.1 0 0 0-6.1 6.1v3.4l-1.7 2.8a1.1 1.1 0 0 0 .95 1.7h13.7a1.1 1.1 0 0 0 .95-1.7L18.1 12.7V9.3A6.1 6.1 0 0 0 12 3.2Z"
BELLB="M12 3.6C8.6 3.6 6.4 6.2 6.4 9.6V12.6C6.4 13.6 5.9 14.4 5.2 15.1C4.5 15.8 5 17 6 17H18C19 17 19.5 15.8 18.8 15.1C18.1 14.4 17.6 13.6 17.6 12.6V9.6C17.6 6.2 15.4 3.6 12 3.6Z"
SETS={
409:dict(sw=1.7,
 ev=('<path d="M4 10.4L10.7 4.9a2 2 0 0 1 2.6 0L20 10.4V18.5a2.5 2.5 0 0 1-2.5 2.5H6.5A2.5 2.5 0 0 1 4 18.5Z"/><path d="M9.6 21v-4a2.4 2.4 0 0 1 4.8 0v4"/>',
     '<path fill="{c}" d="M4 10.4L10.7 4.9a2 2 0 0 1 2.6 0L20 10.4V18.5a2.5 2.5 0 0 1-2.5 2.5H6.5A2.5 2.5 0 0 1 4 18.5Z"/><path stroke="none" fill="{k}" d="M9.7 22v-5a2.3 2.3 0 0 1 4.6 0v5Z"/>'),
 takvim=('<rect x="3.5" y="5" width="17" height="15.5" rx="3.5"/><path d="M3.5 9.8H20.5M8 3v3.6M16 3v3.6"/><circle cx="15.6" cy="15.6" r="1.2" fill="{c}" stroke="none"/>',
     '<rect x="3.5" y="5" width="17" height="15.5" rx="3.5" fill="{c}"/><path d="M8 3v3.6M16 3v3.6"/><path d="M3.5 9.8H20.5" stroke="{k}" stroke-width="1.2"/><g fill="{k}" stroke="none"><circle cx="8" cy="13.6" r="1.05"/><circle cx="12" cy="13.6" r="1.05"/><circle cx="16" cy="13.6" r="1.05"/><circle cx="8" cy="17.2" r="1.05"/><circle cx="12" cy="17.2" r="1.05"/><rect x="14.4" y="15.6" width="3.2" height="3.2" rx="1"/></g>'),
 arkadaslar=('<circle cx="9.2" cy="8.3" r="3.4"/><path d="M3 20.2C3 16.6 5.8 14.2 9.2 14.2S15.4 16.6 15.4 20.2Z"/><circle cx="16.6" cy="7.8" r="2.6"/><path d="M17.4 13.5C19.7 13.9 21.2 15.9 21.2 19.2"/>',
     '<g opacity="0.55" stroke="none" fill="{c}"><circle cx="16.6" cy="7.8" r="2.9"/><path d="M16.6 13.2C19.5 13.2 21.4 15.6 21.4 19.4a.8.8 0 0 1-.8.8H13V14.2C14 13.6 15.2 13.2 16.6 13.2Z"/></g><g stroke="{k}" stroke-width="3.4"><circle cx="9.2" cy="8.3" r="3.4"/><path d="M3 20.2C3 16.6 5.8 14.2 9.2 14.2S15.4 16.6 15.4 20.2Z"/></g><circle cx="9.2" cy="8.3" r="3.4" fill="{c}"/><path fill="{c}" d="M3 20.2C3 16.6 5.8 14.2 9.2 14.2S15.4 16.6 15.4 20.2Z"/>'),
 profil=('<circle cx="12" cy="8" r="4"/><path d="M4.5 20.4C4.5 16.4 7.8 13.8 12 13.8S19.5 16.4 19.5 20.4Z"/>',
     '<circle cx="12" cy="8" r="4" fill="{c}"/><path fill="{c}" d="M4.5 20.4C4.5 16.4 7.8 13.8 12 13.8S19.5 16.4 19.5 20.4Z"/>'),
 zil=(f'<path d="{BELLA}"/><path d="M9.7 19.6a2.4 2.4 0 0 0 4.6 0"/>',
     f'<path fill="{{c}}" d="{BELLA}"/><path d="M9.7 19.6a2.4 2.4 0 0 0 4.6 0"/><path d="M2.8 8.2a9.5 9.5 0 0 1 2.4-4.2M21.2 8.2a9.5 9.5 0 0 0-2.4-4.2"/>')),
410:dict(sw=2.1,
 ev=('<path d="M5 11.2C5 10.3 5.4 9.5 6.1 8.9L10.3 5.4C11.3 4.6 12.7 4.6 13.7 5.4L17.9 8.9C18.6 9.5 19 10.3 19 11.2V17.2C19 19 17.6 20.4 15.8 20.4H8.2C6.4 20.4 5 19 5 17.2Z"/><path d="M10.4 20.4v-2.6a1.6 1.6 0 0 1 3.2 0v2.6"/>',
     '<path fill="{c}" d="M5 11.2C5 10.3 5.4 9.5 6.1 8.9L10.3 5.4C11.3 4.6 12.7 4.6 13.7 5.4L17.9 8.9C18.6 9.5 19 10.3 19 11.2V17.2C19 19 17.6 20.4 15.8 20.4H8.2C6.4 20.4 5 19 5 17.2Z"/><rect x="10.3" y="14.6" width="3.4" height="5.2" rx="1.7" fill="{k}" stroke="none"/>'),
 takvim=('<rect x="4" y="5.4" width="16" height="15" rx="5"/><path d="M8.6 3.4v3.2M15.4 3.4v3.2M4.6 10.4H19.4"/><circle cx="15" cy="15.4" r="1.5" fill="{c}" stroke="none"/>',
     '<rect x="4" y="5.4" width="16" height="15" rx="5" fill="{c}"/><path d="M8.6 3.4v3.2M15.4 3.4v3.2"/><path d="M4.6 10.4H19.4" stroke="{k}" stroke-width="1.5"/><g fill="{k}" stroke="none"><circle cx="8.6" cy="14" r="1.25"/><circle cx="12" cy="14" r="1.25"/><circle cx="15.4" cy="14" r="1.25"/><circle cx="8.6" cy="17.3" r="1.25"/><circle cx="12" cy="17.3" r="1.25"/><circle cx="15.4" cy="17.3" r="1.25"/></g>'),
 arkadaslar=('<circle cx="9" cy="8.2" r="3.2"/><rect x="3.6" y="13.6" width="10.8" height="6.8" rx="3.4"/><circle cx="16.4" cy="8.6" r="2.5"/><path d="M16.8 13.8h.4a3.35 3.35 0 0 1 0 6.7h-.4"/>',
     '<g opacity="0.6" fill="{c}"><circle cx="16.4" cy="8.6" r="2.5"/><path d="M12 13.8h5.2a3.35 3.35 0 0 1 0 6.7H12Z"/></g><g stroke="{k}" stroke-width="3.4"><circle cx="9" cy="8.2" r="3.2"/><rect x="3.6" y="13.6" width="10.8" height="6.8" rx="3.4"/></g><circle cx="9" cy="8.2" r="3.2" fill="{c}"/><rect x="3.6" y="13.6" width="10.8" height="6.8" rx="3.4" fill="{c}"/>'),
 profil=('<circle cx="12" cy="8.2" r="3.7"/><rect x="5" y="13.8" width="14" height="6.8" rx="3.4"/>',
     '<circle cx="12" cy="8.2" r="3.7" fill="{c}"/><rect x="5" y="13.8" width="14" height="6.8" rx="3.4" fill="{c}"/><circle cx="10.6" cy="6.9" r="1" fill="{k}" stroke="none" opacity="0.7"/>'),
 zil=(f'<path d="{BELLB}"/><rect x="10" y="18.6" width="4" height="2.4" rx="1.2" fill="{{c}}" stroke="none"/>',
     f'<g transform="rotate(-12 12 3.6)"><path fill="{{c}}" d="{BELLB}"/><rect x="10" y="18.6" width="4" height="2.4" rx="1.2" fill="{{c}}" stroke="none"/></g>')),
411:dict(sw=2.0,
 ev=('<path d="M4 10L12 4L20 10V20H4Z"/><path d="M10 20V15H14V20"/>',
     '<path fill="{c}" d="M4 10L12 4L20 10V20H4Z"/><rect x="10" y="14.6" width="4" height="6.6" fill="{k}" stroke="none"/>'),
 takvim=('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10H20M8.5 3v4M15.5 3v4"/><rect x="13.5" y="13.5" width="3" height="3" fill="{c}" stroke="none"/>',
     '<rect x="4" y="5" width="16" height="15" rx="2" fill="{c}"/><path d="M8.5 3v4M15.5 3v4"/><path d="M4 10H20" stroke="{k}" stroke-width="1.3"/><g fill="{k}" stroke="none"><rect x="7.5" y="13.5" width="3" height="3"/><rect x="13.5" y="13.5" width="3" height="3"/></g>'),
 arkadaslar=('<circle cx="9" cy="8" r="3"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0Z"/><circle cx="16.5" cy="8" r="3"/><path d="M15.6 14.6A5.5 5.5 0 0 1 21.5 20H17.5"/>',
     '<g opacity="0.55" fill="{c}" stroke="none"><circle cx="16.5" cy="8" r="3.4"/><path d="M16 14a6 6 0 0 1 6.5 6.6H12V15A6 6 0 0 1 16 14Z"/></g><g stroke="{k}" stroke-width="3.4"><circle cx="9" cy="8" r="3"/><path d="M3.5 20a5.5 5.5 0 0 1 11 0Z"/></g><circle cx="9" cy="8" r="3" fill="{c}"/><path fill="{c}" d="M3.5 20a5.5 5.5 0 0 1 11 0Z"/>'),
 profil=('<circle cx="12" cy="8" r="3.6"/><path d="M5 20.5a7 7 0 0 1 14 0Z"/>',
     '<circle cx="12" cy="8" r="3.6" fill="{c}"/><path fill="{c}" d="M5 20.5a7 7 0 0 1 14 0Z"/>'),
 zil=('<path d="M6 16.5V10a6 6 0 0 1 12 0V16.5"/><path d="M4 16.5H20M10 20H14"/>',
     '<path fill="{c}" d="M6 16.5V10a6 6 0 0 1 12 0V16.5Z"/><path d="M4 16.5H20M10 20H14"/>')),
}
def IK(no,ad,akt,cx,cy,s,c,k=BG,op=1):
    sw=SETS[no]['sw']; t=SETS[no][ad][1 if akt else 0].format(c=c,k=k)
    return f'<g opacity="{op}" transform="translate({cx-s/2},{cy-s/2}) scale({s/24})" fill="none" stroke="{c}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round">{t}</g>'

# ---- dugmeler (zil) ----
ZD='''<radialGradient id="sp" cx="0.5" cy="0.5" r="0.5" fx="0.36" fy="0.28"><stop offset="0" stop-color="#FFE68C"/><stop offset="0.38" stop-color="#F9C51A"/><stop offset="0.78" stop-color="#E6A300"/><stop offset="1" stop-color="#A96F00"/></radialGradient>
<radialGradient id="spb" cx="0.5" cy="0.5" r="0.5" fx="0.5" fy="0.62"><stop offset="0" stop-color="#F7C21A"/><stop offset="0.7" stop-color="#DE9C00"/><stop offset="1" stop-color="#8F5E00"/></radialGradient>
<radialGradient id="hl" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fff" stop-opacity="0.75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="zq" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD02A"/><stop offset="0.55" stop-color="#F5AE0C"/><stop offset="1" stop-color="#EE8420"/></linearGradient>
<linearGradient id="zq2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F2BC12"/><stop offset="0.55" stop-color="#E69A06"/><stop offset="1" stop-color="#D9701A"/></linearGradient>
<radialGradient id="bz" cx="0.5" cy="0.5" r="0.5" fx="0.4" fy="0.3"><stop offset="0" stop-color="#FFD84A"/><stop offset="0.7" stop-color="#F2B705"/><stop offset="1" stop-color="#D99A00"/></radialGradient>'''
def zil409(im,cx,cy,R,bas,W_,H_):
    L=lambda b,d='':layerW(b,W_,H_,d)
    M=lambda b:L(b.replace('FILL','#fff')).getchannel('A')
    sh=lambda m,bl,c,a,dy=0: im.alpha_composite(tint(ImageChops.offset(m,0,int(dy*S)).filter(ImageFilter.GaussianBlur(bl*S)),c,a))
    sh(M(f'<circle cx="{cx}" cy="{cy+8}" r="{R+4}" fill="FILL"/>'),20,'#000',0.6 if not bas else 0.35,4 if bas else 0)
    sh(M(f'<circle cx="{cx}" cy="{cy}" r="{R*(1.25 if bas else 1)}" fill="FILL"/>'),34,'#F5B000',0.55 if bas else 0.30)
    r=R*(0.95 if bas else 1)
    s=f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#{"spb" if bas else "sp"})"/>'
    if not bas: s+=f'<ellipse cx="{cx-R*.26}" cy="{cy-R*.52}" rx="{R*.48}" ry="{R*.24}" fill="url(#hl)" transform="rotate(-22 {cx-R*.26} {cy-R*.52})"/>'
    else: s+=f'<circle cx="{cx}" cy="{cy}" r="{r-2}" fill="none" stroke="#7A4E00" stroke-opacity="0.5" stroke-width="3"/>'
    s+=IK(409,'zil',bas,cx,cy+1,R*(1.12 if bas else 1.02),'#1A1204')
    im.alpha_composite(L(s,ZD))
def zil410(im,cx,cy,q,bas,W_,H_):
    L=lambda b,d='':layerW(b,W_,H_,d)
    M=lambda b:L(b.replace('FILL','#fff')).getchannel('A')
    if bas: q=q*0.94
    m=M(f'<rect x="{cx-q/2}" y="{cy-q/2}" width="{q}" height="{q}" rx="{q*.33}" fill="FILL"/>')
    im.alpha_composite(tint(ImageChops.offset(m,0,int((3 if bas else 6)*S)).filter(ImageFilter.GaussianBlur((10 if bas else 18)*S)),'#F08A1C',0.5 if bas else 0.35))
    s=f'<rect x="{cx-q/2}" y="{cy-q/2}" width="{q}" height="{q}" rx="{q*.33}" fill="url(#{"zq2" if bas else "zq"})"/>'
    s+=IK(410,'zil',bas,cx-q*.04,cy+q*.05,q*.6,'#140D02')
    pr=q*(0.18 if bas else 0.135); px,py=cx+q*.26,cy-q*.25
    s+=f'<circle cx="{px}" cy="{py}" r="{pr}" fill="#140D02"/><path d="M{px-pr*.46} {py} H{px+pr*.46} M{px} {py-pr*.46} V{py+pr*.46}" stroke="#FFC21E" stroke-width="{pr*.22}" stroke-linecap="round"/>'
    im.alpha_composite(L(s,ZD))
def zil411(im,cx,cy,R,bas,W_,H_):
    L=lambda b,d='':layerW(b,W_,H_,d)
    M=lambda b:L(b.replace('FILL','#fff')).getchannel('A')
    im.alpha_composite(tint(M(f'<circle cx="{cx}" cy="{cy}" r="{R}" fill="FILL"/>').filter(ImageFilter.GaussianBlur(30*S)),'#F2B705',0.5 if bas else 0.33))
    s=''
    if bas:
        for rr,o in ((R*1.18,0.55),(R*1.38,0.3),(R*1.6,0.14)): s+=f'<circle cx="{cx}" cy="{cy}" r="{rr}" fill="none" stroke="{Y}" stroke-opacity="{o}" stroke-width="2"/>'
    else:
        s+=f'<circle cx="{cx}" cy="{cy}" r="{R*1.28}" fill="none" stroke="{Y}" stroke-opacity="0.42" stroke-width="2"/>'
    s+=f'<circle cx="{cx}" cy="{cy}" r="{R}" fill="url(#bz)"/>'
    s+=IK(411,'zil',bas,cx,cy+1,R*1.04,'#140D02')
    im.alpha_composite(L(s,ZD))

# ---- menuler ----
XS=[132,330,540,750,948]
def m409():
    im=icerik(); im=fade(im,1000,1062,0.75)
    x0,y0,x1,y1,r=28,914,1052,1046,50
    pm=mask(f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" rx="{r}" fill="FILL"/>')
    shadow(im,pm,26,'#000',0.75,dy=16)
    bl=im.filter(ImageFilter.GaussianBlur(22*S)); arr=np.asarray(bl).astype(float)
    g=arr[...,:3].mean(axis=2,keepdims=True); arr[...,:3]=g+(arr[...,:3]-g)*1.35
    arr[...,:3]=arr[...,:3]*0.42+np.array([18,16,14])*0.58*0.55
    bl=Image.fromarray(np.clip(arr,0,255).astype('uint8')); bl.putalpha(pm); im.alpha_composite(bl)
    gd='''<linearGradient id="gs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.30"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.08"/><stop offset="1" stop-color="#fff" stop-opacity="0.04"/></linearGradient>
<linearGradient id="gf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.07"/><stop offset="0.45" stop-color="#fff" stop-opacity="0"/></linearGradient>'''
    im=over(im,layer(f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" rx="{r}" fill="url(#gf)"/><rect x="{x0+0.75}" y="{y0+0.75}" width="{x1-x0-1.5}" height="{y1-y0-1.5}" rx="{r-0.75}" fill="none" stroke="url(#gs)" stroke-width="1.5"/>',gd))
    iy=964; ly=1020
    shadow(im,mask(IK(409,'ev',1,XS[0],iy,56,'FILL','FILL')),14,Y,0.55)
    s=IK(409,'ev',1,XS[0],iy,56,Y,'#2A2416')+T(XS[0],ly,'Ana sayfa',21,Y,600,anchor='middle')
    s+=f'<rect x="{XS[0]-16}" y="{y1-12}" width="32" height="4" rx="2" fill="{Y}" opacity="0.9"/>'
    for i,a,l in [(1,'takvim','Etkinlikler'),(3,'arkadaslar','Arkadaşlar'),(4,'profil','Profil')]:
        s+=IK(409,a,0,XS[i],iy,52,'#CFC7B8')+T(XS[i],ly,l,21,'#A9A194',500,anchor='middle')
    s+=T(540,ly,'Oluştur',21,'#A9A194',500,anchor='middle')
    im=over(im,layer(s))
    shadow(im,mask(f'<ellipse cx="540" cy="948" rx="58" ry="26" fill="FILL"/>'),14,'#000',0.9)
    im=over(im,layer(f'<circle cx="540" cy="904" r="69" fill="none" stroke="#0B0B0B" stroke-opacity="0.55" stroke-width="5"/>'))
    zil409(im,540,904,62,False,W,H); return im
def m410():
    im=icerik(); im=fade(im,830,960,1.0)
    x0,y0,x1,y1,r=24,936,1056,1050,40; bx,by,br=XS[0],922,64
    raw=mask(f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" rx="{r}" fill="FILL"/><circle cx="{bx}" cy="{by}" r="{br}" fill="FILL"/>')
    m=raw.filter(ImageFilter.GaussianBlur(16*S)).point(lambda v:255 if v>118 else 0).filter(ImageFilter.GaussianBlur(0.8))
    shadow(im,m,24,'#000',0.85,dy=14)
    fd='<linearGradient id="bf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#211E1A"/><stop offset="1" stop-color="#131110"/></linearGradient>'
    fill=layer(f'<rect x="0" y="{by-br-4}" width="{W}" height="{y1-by+br+4}" fill="url(#bf)"/>',fd)
    fl=fill.copy(); fl.putalpha(ImageChops.multiply(fill.getchannel('A'),m)); im.alpha_composite(fl)
    im.alpha_composite(tint(ImageChops.subtract(m,ImageChops.offset(m,0,2*S)),'#ffffff',0.16))
    shadow(im,mask(f'<circle cx="{bx}" cy="{by+6}" r="46" fill="FILL"/>'),16,'#F2B705',0.35)
    yd='<linearGradient id="yc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFCF2E"/><stop offset="1" stop-color="#E9AA00"/></linearGradient>'
    s=f'<circle cx="{bx}" cy="{by}" r="46" fill="url(#yc)"/><circle cx="{bx}" cy="{by}" r="45" fill="none" stroke="#FFE68A" stroke-opacity="0.6" stroke-width="1.5"/>'
    s+=IK(410,'ev',1,bx,by,52,'#0B0B0B','#F5BE14')+T(bx,1028,'Ana sayfa',21,Y,600,anchor='middle')
    iy=993
    for i,a in [(1,'takvim'),(3,'arkadaslar'),(4,'profil')]: s+=IK(410,a,0,XS[i],iy,52,'#A9A194')
    im=over(im,layer(s,yd)); zil410(im,540,iy,92,False,W,H); return im
def m411():
    im=icerik(); im=fade(im,850,975,1.0)
    cy=990; h=116; r=58; L_=(32,438); R_=(642,1048)
    cm=mask(''.join(f'<rect x="{a}" y="{cy-h/2}" width="{b-a}" height="{h}" rx="{r}" fill="FILL"/>' for a,b in (L_,R_)))
    shadow(im,cm,22,'#000',0.95,dy=14)
    gd='''<linearGradient id="cs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.16"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.05"/><stop offset="1" stop-color="#fff" stop-opacity="0.03"/></linearGradient>
<linearGradient id="cf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0E0D0C"/><stop offset="1" stop-color="#000"/></linearGradient>
<linearGradient id="pl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#F2B705" stop-opacity="0.22"/><stop offset="1" stop-color="#F2B705" stop-opacity="0.10"/></linearGradient>'''
    s=''
    for a,b in (L_,R_):
        s+=f'<rect x="{a}" y="{cy-h/2}" width="{b-a}" height="{h}" rx="{r}" fill="url(#cf)"/><rect x="{a+0.75}" y="{cy-h/2+0.75}" width="{b-a-1.5}" height="{h-1.5}" rx="{r-0.75}" fill="none" stroke="url(#cs)" stroke-width="1.5"/>'
    px0,px1=L_[0]+12,L_[0]+274; ph=h-24
    s+=f'<rect x="{px0}" y="{cy-ph/2}" width="{px1-px0}" height="{ph}" rx="{ph/2}" fill="url(#pl)" stroke="#F2B705" stroke-opacity="0.28" stroke-width="1.5"/>'
    s+=IK(411,'ev',1,px0+56,cy,48,Y,'#1E1A0E')+T(px0+96,cy+10,'Ana sayfa',29,Y,600)
    s+=IK(411,'takvim',0,(px1+L_[1])/2,cy,50,'#A9A194')
    s+=IK(411,'arkadaslar',0,R_[0]+101,cy,50,'#A9A194')+IK(411,'profil',0,R_[1]-101,cy,50,'#A9A194')
    im=over(im,layer(s,gd))
    shadow(im,mask(f'<circle cx="540" cy="{cy+10}" r="54" fill="FILL"/>'),14,'#000',0.7)
    zil411(im,540,cy,54,False,W,H); return im

# ---- tablo ----
ADLAR=[('ev','Ana sayfa'),('takvim','Etkinlikler'),('zil','Zil'),('arkadaslar','Arkadaşlar'),('profil','Profil')]
BASLIK={409:'Cam · ince zarif çizgi → sarı dolgu + yumuşak ışıma',410:'Sıvı baloncuk · dolgun yuvarlak → sarı dairede koyu dolgu',411:'Ada · geometrik net → sarı dolgu + yanında ad'}
NOT={409:['Normal: 1,7 kalınlık ince çizgi, krem-gri','Basılı: sarı dolguya geçer, %8 büyür, altında sarı ışıma + kısa çizgi','Detay: kapı, gün noktaları oyulur · Zil: küre içe basılır, dolu zil çalar'],
     410:['Normal: 2,1 kalınlık dolgun yuvarlak çizgi, gri-krem','Basılı: sarı daire baloncuk gibi gelir, ikon koyu dolgulu olur','Detay: kapı ve gün noktaları sarı oyulur · Zil: kare içe çöker, zil sallanır, + büyür'],
     411:['Normal: 2,0 kalınlık geometrik net çizgi, gri-krem','Basılı: sarı dolgu, kapsül açılır, adı ikonun yanında yazar','Detay: kare kapı, kare gün işaretleri oyulur · Zil: dolar, halkalar dalga gibi açılır']}
def sayfa(no):
    fr={409:m409,410:m410,411:m411}[no]()
    can=Image.new('RGBA',(FW*S,FH*S),BG)
    cr=fr.crop((0,790*S,W*S,1074*S)); can.alpha_composite(cr,(0,96*S))
    # ust bar
    s=f'<rect x="20" y="18" width="98" height="48" rx="14" fill="#1A1815" stroke="#3A352F" stroke-width="2"/>'+T(69,52,str(no),29,TXT,700,anchor='middle')+T(138,51,BASLIK[no],24,MUT,500)
    s+=f'<line x1="36" y1="404" x2="1044" y2="404" stroke="{LINE}" stroke-width="1.5"/>'
    tw,gap,th=188,16,196; rows=[('Normal',470,0),('Basılı',724,1)]
    for lab,ty,b in rows:
        s+=T(40,ty-16,lab.upper(),20,Y if b else MUT,600,ls=3)
        for i in range(5):
            x=36+i*(tw+gap)
            s+=f'<rect x="{x}" y="{ty}" width="{tw}" height="{th}" rx="34" fill="{SURF}" stroke="{"#3A3222" if b else LINE}" stroke-width="1.5"/>'
    for i,(a,l) in enumerate(ADLAR): s+=T(36+i*(tw+gap)+tw/2,960,l,22,MUT,500,anchor='middle')
    can.alpha_composite(layerW(s,FW,FH))
    for i,(a,l) in enumerate(ADLAR):
        cx=36+i*(tw+gap)+tw/2; c1=470+th/2; c2=724+th/2
        if a=='zil':
            {409:lambda y,b:zil409(can,cx,y,54,b,FW,FH),410:lambda y,b:zil410(can,cx,y,84,b,FW,FH),411:lambda y,b:zil411(can,cx,y,48,b,FW,FH)}[no](c1,False)
            {409:lambda y,b:zil409(can,cx,y,54,b,FW,FH),410:lambda y,b:zil410(can,cx,y,84,b,FW,FH),411:lambda y,b:zil411(can,cx,y,48,b,FW,FH)}[no](c2,True)
            continue
        can.alpha_composite(layerW(IK(no,a,0,cx,c1,92,'#C9C1B2'),FW,FH))
        if no==409:
            m=layerW(IK(409,a,1,cx,c2-6,100,'#fff','#fff'),FW,FH).getchannel('A').filter(ImageFilter.GaussianBlur(16*S))
            can.alpha_composite(tint(m,Y,0.6))
            can.alpha_composite(layerW(IK(409,a,1,cx,c2-6,100,Y,SURF)+f'<rect x="{cx-18}" y="{c2+66}" width="36" height="5" rx="2.5" fill="{Y}"/>',FW,FH))
        elif no==410:
            m=layerW(f'<circle cx="{cx}" cy="{c2+6}" r="66" fill="#fff"/>',FW,FH).getchannel('A').filter(ImageFilter.GaussianBlur(14*S))
            can.alpha_composite(tint(m,Y,0.35))
            yd='<linearGradient id="yc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFCF2E"/><stop offset="1" stop-color="#E9AA00"/></linearGradient>'
            can.alpha_composite(layerW(f'<circle cx="{cx}" cy="{c2}" r="68" fill="url(#yc)"/><circle cx="{cx}" cy="{c2}" r="67" fill="none" stroke="#FFE68A" stroke-opacity="0.6" stroke-width="1.5"/>'+IK(410,a,1,cx,c2,76,'#0B0B0B','#F5BE14'),FW,FH,yd))
        else:
            can.alpha_composite(layerW(f'<rect x="{cx-86}" y="{c2-38}" width="172" height="76" rx="38" fill="{Y}" fill-opacity="0.16" stroke="{Y}" stroke-opacity="0.35" stroke-width="1.5"/>'+IK(411,a,1,cx-56,c2,40,Y,'#2A2412')+T(cx-31,c2+6.5,l,18,Y,600),FW,FH))
    s=f'<rect x="36" y="1010" width="1008" height="330" rx="34" fill="{SURF}" stroke="{LINE}" stroke-width="1.5"/>'+T(68,1062,'BASINCA NE OLUR',20,Y,600,ls=3)
    for j,t in enumerate(NOT[no]):
        y=1130+j*76
        s+=f'<circle cx="76" cy="{y-8}" r="6" fill="{Y if j==1 else MUT}"/>'+T(98,y,t,25,TXT if j==1 else MUT,500)
    can.alpha_composite(layerW(s,FW,FH))
    o=can.convert('RGB').resize((FW,FH),Image.LANCZOS)
    o.save(f'/mnt/project-files/tasarim/alt-menu-400/{no}.png'); print('ok',no)
for a in sys.argv[1:]: sayfa(int(a))
