import pathlib
OUT = pathlib.Path("/mnt/project-files/tasarim/buton-v2")

BASE_CSS = """
@font-face{font-family:Anton;src:url(fonts/Anton.ttf)}
@font-face{font-family:I;src:url(fonts/Inter-Regular.otf);font-weight:400}
@font-face{font-family:I;src:url(fonts/Inter-Medium.otf);font-weight:500}
@font-face{font-family:I;src:url(fonts/Inter-SemiBold.otf);font-weight:600}
:root{--y:#F2B705;--k:#0B0B0B;--w:#F4EEDF;--m:#A9A293;--d1:#171717;--d2:#222}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:390px;height:844px;overflow:hidden;background:var(--k);font-family:I,sans-serif;color:var(--w)}
.s{position:relative;width:390px;height:844px;overflow:hidden}
.top{display:flex;align-items:center;height:64px;padding:0 20px;gap:22px}
.logo{font-family:Anton;font-size:30px;letter-spacing:.2px}.logo b{color:var(--y);font-weight:400}
.bell{margin-left:auto}
h1{font-family:Anton;font-weight:400;font-size:40px;line-height:1.12;padding:10px 22px 0}
h1 em{font-style:normal;color:var(--y)}
.card{margin:22px 22px 0;border:1.5px solid #2a2a2a;border-radius:24px;background:#151515;padding:18px}
.row{display:flex;gap:14px;align-items:center}
.ic{width:52px;height:52px;border-radius:16px;background:#3a2f0a;display:flex;align-items:center;justify-content:center}
.k{font-size:12px;letter-spacing:2px;color:var(--y);font-weight:600}
.t{font-size:18px;font-weight:500;margin-top:4px}
.d{color:var(--m);font-size:14px;margin:14px 0 10px}
.cd{display:flex;gap:10px}.cd div{flex:1;background:#0c0c0c;border-radius:16px;text-align:center;padding:12px 0 8px}
.cd b{display:block;font-family:Anton;font-weight:400;font-size:32px;color:var(--y)}.cd span{font-size:12px;color:var(--m)}
.av{display:flex;align-items:center;margin-top:14px;font-size:14px;color:var(--w)}
.av i{width:30px;height:30px;border-radius:50%;margin-right:-6px;border:2px solid #151515;display:inline-block}
h2{font-family:Anton;font-weight:400;font-size:24px;padding:26px 22px 8px}
.inv{display:flex;gap:14px;padding:8px 22px;align-items:center}
.inv .ic{width:46px;height:46px}
.inv p{font-size:16px}.inv small{color:var(--m);font-size:13px}
"""

HOME = """
<div class="top">
 <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#F4EEDF" stroke-width="2.4" stroke-linecap="round"><path d="M3 6h18M3 12h18M3 18h12"/></svg>
 <div class="logo">KimGeliyo<b>?</b></div>
 <svg class="bell" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#F4EEDF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/></svg>
</div>
<h1>Merhaba Fambo, <em>kim<br>geliyor bakalım.</em></h1>
<div class="card">
 <div class="row"><div class="ic"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#F2B705" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18M3.5 9c4 1 9 0 13-4M4 16c5-2 10-1 15 2"/></svg></div>
 <div><div class="k">YAKLAŞAN BULUŞMA</div><div class="t">Cumartesi halı saha</div></div></div>
 <div class="d">13 Aralık Cumartesi · 20:00</div>
 <div class="cd"><div><b>02</b><span>gün</span></div><div><b>22</b><span>saat</span></div><div><b>11</b><span>dakika</span></div></div>
 <div class="av"><i style="background:#F2B705"></i><i style="background:#2E6E9E"></i><i style="background:#C9553C"></i><i style="background:#3E8E5E"></i><i style="background:#8A63B8"></i><span style="margin-left:16px">7 geliyor · 0 gelmiyor</span></div>
</div>
<h2>Davetlerin</h2>
<div class="inv"><div class="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#F2B705" stroke-width="2"><path d="M4 14c0-5 4-9 9-9 3 0 6 2 7 5l-9 9c-4 0-7-2-7-5z"/></svg></div><div><p>Pazar kahvaltısı</p><small>Mert · 8 kişi davetli</small></div></div>
"""

VARIANTS = {}

# 1) Aralık kapı: dark door slab, yellow light leaks from the right edge
VARIANTS["1-aralik-kapi"] = ("""
.dock{position:absolute;left:0;right:0;bottom:0;height:150px;background:linear-gradient(#0b0b0b00,#0b0b0b 30%)}
.door{position:absolute;left:22px;right:22px;bottom:28px;height:74px;border-radius:18px;background:var(--y);overflow:visible}
.slab{position:absolute;left:0;top:0;bottom:0;right:44px;background:#1b1b1b;border-radius:18px 6px 6px 18px;
 box-shadow:5px 0 0 #2c2c2c, 0 0 34px rgba(242,183,5,.45);display:flex;align-items:center;padding-left:22px;gap:14px}
.slab .q{font-family:Anton;font-size:30px;letter-spacing:.4px;color:var(--w)}
.slab .q b{color:var(--y);font-weight:400}
.knob{position:absolute;right:16px;top:30px;width:10px;height:14px;border-radius:3px;background:#333}
.knob:after{content:"";position:absolute;left:2.5px;top:4px;width:5px;height:5px;border-radius:50%;background:var(--y)}
.lite{position:absolute;right:0;top:0;bottom:0;width:44px;border-radius:0 18px 18px 0;background:linear-gradient(90deg,#FFE27A,#F2B705);display:flex;align-items:center;justify-content:center;color:var(--k)}
.floor{position:absolute;right:22px;bottom:0;width:180px;height:28px;background:linear-gradient(90deg,transparent,rgba(242,183,5,.35));clip-path:polygon(70% 0,100% 0,100% 100%,0 100%);filter:blur(2px)}
""", """
<div class="dock">
<div class="door"><div class="slab"><div class="q">KİM GELİYO<b>?</b></div><div class="knob"></div></div>
<div class="lite"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0B0B0B" stroke-width="3" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></div></div></div>
""", "Aralık kapı", "Buton kapalı bir kapı; sağ kenarından sarı ışık sızıyor. Dokununca kapı açılır, yeni etkinlik ekranı ışıktan gelir.")

# 2) Zil: round doorbell FAB docked in a notched bottom bar
VARIANTS["2-kapi-zili"] = ("""
.bar{position:absolute;left:0;right:0;bottom:0;height:96px;background:#151515;border-top:1px solid #262626;
 -webkit-mask:radial-gradient(circle 52px at 50% 0,transparent 51px,#000 52px)}
.tab{position:absolute;bottom:30px;font-size:11px;color:var(--m);text-align:center;width:70px}
.tab svg{display:block;margin:0 auto 4px}
.ring{position:absolute;left:50%;bottom:56px;transform:translateX(-50%);border-radius:50%;border:2px solid var(--y)}
.bell2{position:absolute;left:50%;bottom:56px;transform:translate(-50%,0);width:80px;height:80px;border-radius:50%;
 background:radial-gradient(circle at 40% 35%,#FFD23F,#F2B705 55%,#C99400);box-shadow:0 10px 30px rgba(242,183,5,.35), inset 0 -4px 0 rgba(0,0,0,.18);
 display:flex;align-items:center;justify-content:center}
.bell2 .in{width:50px;height:50px;border-radius:50%;background:#0B0B0B;display:flex;align-items:center;justify-content:center;
 box-shadow:inset 0 3px 6px rgba(0,0,0,.6),0 0 0 3px rgba(0,0,0,.12)}
.lbl{position:absolute;left:150px;right:150px;bottom:8px;text-align:center;font-family:Anton;font-size:15px;letter-spacing:.6px;color:var(--y)}
.badge{position:absolute;left:50%;bottom:158px;transform:translateX(-50%);background:#1d1d1d;border:1px solid #333;border-radius:12px;padding:7px 12px;font-size:12px;color:var(--w);white-space:nowrap}
.badge:after{content:"";position:absolute;left:50%;bottom:-6px;width:10px;height:10px;background:#1d1d1d;border-right:1px solid #333;border-bottom:1px solid #333;transform:translateX(-50%) rotate(45deg)}
""", """
<div class="bar"></div>
<div class="tab" style="left:16px"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#F2B705" stroke-width="2"><path d="M3 11l9-7 9 7v9H3z"/></svg><span style="color:#F2B705">Ana sayfa</span></div>
<div class="tab" style="left:80px"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#A9A293" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>Etkinlikler</div>
<div class="tab" style="right:80px"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#A9A293" stroke-width="2"><circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-4 3-6 7-6s7 2 7 6M16 4a3.5 3.5 0 0 1 0 7M18 14c2.5 1 4 3 4 6"/></svg>Arkadaşlar</div>
<div class="tab" style="right:16px"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#A9A293" stroke-width="2"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/></svg>Profil</div>
<div class="ring" style="width:100px;height:100px;margin-bottom:-10px;opacity:.4"></div>
<div class="bell2"><div class="in"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#F2B705" stroke-width="3" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></div></div>
<div class="badge">Zile bas, kim geliyor gör</div>
<div class="lbl" style="bottom:28px">KİM GELİYO?</div>
""", "Kapı zili", "Ortada yuvarlak bir kapı zili, alt menüye gömülü. Basınca 'ding-dong' sesi çalar (uygulamadaki zil sesi) ve halkalar dalgalanır.")

# 3) Davetiye bileti
VARIANTS["3-davetiye-bileti"] = ("""
.dock{position:absolute;left:0;right:0;bottom:0;height:140px;background:linear-gradient(#0b0b0b00,#0b0b0b 30%)}
.tk{position:absolute;left:22px;right:22px;bottom:26px;height:88px;display:flex;filter:drop-shadow(0 8px 20px rgba(242,183,5,.18))}
.main{flex:1;background:var(--y);color:var(--k);border-radius:14px 0 0 14px;padding:12px 18px;position:relative;
 -webkit-mask:radial-gradient(circle 10px at 100% 0,transparent 9.5px,#000 10px),radial-gradient(circle 10px at 100% 100%,transparent 9.5px,#000 10px);
 -webkit-mask-composite:source-in;mask-composite:intersect}
.main small{display:block;font-size:10px;letter-spacing:2.4px;font-weight:600;opacity:.7}
.main .q{font-family:Anton;font-size:34px;line-height:1;margin-top:9px;letter-spacing:.3px}
.stub{width:88px;background:var(--y);border-radius:0 14px 14px 0;border-left:2.5px dashed #0B0B0B;display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--k);gap:2px;
 -webkit-mask:radial-gradient(circle 10px at 0 0,transparent 9.5px,#000 10px),radial-gradient(circle 10px at 0 100%,transparent 9.5px,#000 10px);
 -webkit-mask-composite:source-in;mask-composite:intersect}
.stub span{font-size:10px;font-weight:600;letter-spacing:1.6px}
.no{position:absolute;right:16px;top:12px;font-size:10px;font-weight:600;letter-spacing:1px;opacity:.6}
""", """
<div class="dock"><div class="tk">
<div class="main"><small>DAVETİYE OLUŞTUR</small><div class="q">KİM GELİYO?</div><div class="no">No. 008</div></div>
<div class="stub"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#0B0B0B" stroke-width="3" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg><span>YENİ</span></div>
</div></div>
""", "Davetiye bileti", "Buton yırtılabilir bir davetiye bileti. Sağdaki koçan kesik çizgili; basınca koçan yırtılıp yeni etkinlik açılır. Numara her etkinlikte artar.")

# 4) Boş sandalyeler: empty seats with ? that wait to be filled
VARIANTS["4-bos-koltuklar"] = ("""
.dock{position:absolute;left:0;right:0;bottom:0;height:160px;background:linear-gradient(#0b0b0b00,#0b0b0b 25%)}
.b4{position:absolute;left:22px;right:22px;bottom:26px;height:88px;border-radius:24px;background:#141414;border:2px solid var(--y);
 display:flex;align-items:center;padding:0 16px 0 18px;gap:14px;box-shadow:0 0 0 6px rgba(242,183,5,.08)}
.seats{display:flex}
.seat{width:36px;height:36px;border-radius:50%;border:2px dashed var(--y);margin-right:-10px;background:#141414;display:flex;align-items:center;justify-content:center;font-family:Anton;font-size:17px;color:var(--y)}
.seat.me{border:2px solid var(--y);background:var(--y);color:var(--k);font-family:I;font-weight:600;font-size:14px}
.tx{margin-left:12px;white-space:nowrap}
.tx .q{font-family:Anton;font-size:25px;line-height:1;letter-spacing:.3px}
.tx .q b{color:var(--y);font-weight:400}
.tx small{display:block;font-size:12px;color:var(--m);margin-top:5px}
.go{margin-left:auto;width:48px;height:48px;border-radius:16px;background:var(--y);display:flex;align-items:center;justify-content:center}
""", """
<div class="dock"><div class="b4">
<div class="seats"><div class="seat me">F</div><div class="seat">?</div><div class="seat">?</div></div>
<div class="tx"><div class="q">KİM GELİYO<b>?</b></div><small>Boş yerleri doldur</small></div>
<div class="go"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0B0B0B" stroke-width="3" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></div>
</div></div>
""", "Boş yerler", "Senin avatarın + kesik çizgili boş yerler ve soru işaretleri. Etkinlik kurarken arkadaş seçtikçe soru işaretleri yüzlerle dolar.")

for name, (css, html, title, desc) in VARIANTS.items():
    doc = f"""<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>{title}</title><style>{BASE_CSS}{css}</style></head>
<body><div class="s">{HOME}{html}</div><script>document.fonts.ready.then(()=>{{window.__ready=true}})</script></body></html>"""
    (OUT / f"{name}.html").write_text(doc)
print("ok")
