import pathlib
BG="#F2B705"
FIST='''<svg viewBox="0 0 44 40" class="deco {cls}" style="width:.62em;height:.56em;margin-left:.1em"><g class="knock"><rect x="4" y="8" width="24" height="19" rx="6" fill="#111"/><rect x="10" y="25" width="13" height="10" rx="2.5" fill="#111"/><path d="M10 8v7M16 8v7M22 8v7" stroke="{bg}" stroke-width="1.6" stroke-linecap="round"/><path d="M6 20h13" stroke="{bg}" stroke-width="1.6" stroke-linecap="round"/></g><path d="M33 9q4 5 0 11M38 5q6 9 0 19" fill="none" stroke="#111" stroke-width="2.4" stroke-linecap="round"/></svg>'''
def dot_i(inner): return f'<span class="ii">ı{inner}</span>'
# A: fists
A_word = "K"+dot_i(FIST.format(cls="",bg=BG))+"mGel"+dot_i(FIST.format(cls="",bg=BG))+"yo?"
# B: arc meeting
B_word = ('K<span class="arcwrap">'+dot_i('<i class="dot"></i>')+'mGel'+dot_i('<i class="dot"></i>')
          +'<i class="arc"></i><i class="meet"></i></span>yo?')
# C: RSVP check / x
CHK='<svg viewBox="0 0 24 24" class="deco" style="width:.34em;height:.34em"><circle cx="12" cy="12" r="12" fill="#111"/><path d="M6.5 12.5l3.6 3.6 7.4-7.6" fill="none" stroke="{bg}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'.format(bg=BG)
X='<svg viewBox="0 0 24 24" class="deco" style="width:.34em;height:.34em"><circle cx="12" cy="12" r="10.5" fill="none" stroke="#111" stroke-width="3"/><path d="M8.3 8.3l7.4 7.4M15.7 8.3l-7.4 7.4" stroke="#111" stroke-width="3" stroke-linecap="round"/></svg>'
C_word = "K"+dot_i(CHK)+"mGel"+dot_i(X)+"yo?"
V={"A":(A_word,"Kapıyı çalan yumruklar"),"B":(B_word,"Buluşan noktalar"),"C":(C_word,"Geliyorum / Gelemiyorum")}
CSS=f'''
@font-face{{font-family:AB;src:url(/home/claude/fonts/ArchivoBlack.ttf)}}
*{{box-sizing:border-box}}body{{margin:0;width:390px;height:844px;background:{BG};font-family:Inter,sans-serif;color:#111;display:flex;flex-direction:column;align-items:center;overflow:hidden}}
.mid{{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding-top:40px}}
.word{{font-family:AB;font-size:52px;line-height:1;letter-spacing:-1px;white-space:nowrap}}
.ii{{position:relative;display:inline-block;margin:0 .045em}}
.deco{{position:absolute;left:50%;top:.3em;transform:translate(-50%,-100%)}}
.word .ii .deco.r{{}}
.dot{{position:absolute;left:50%;top:.08em;width:.2em;height:.2em;border-radius:50%;background:#111;transform:translateX(-50%)}}
.arcwrap{{position:relative;display:inline-block}}
.arc{{position:absolute;left:.135em;right:.135em;top:-.42em;height:.6em;border:.07em solid #111;border-bottom:0;border-radius:999px 999px 0 0}}
.meet{{position:absolute;left:50%;top:-.56em;width:.28em;height:.28em;border-radius:50%;background:#111;box-shadow:0 0 0 .06em {BG};transform:translateX(-50%)}}
.tag{{font-size:15px;font-weight:500;opacity:.85}}
.bot{{width:100%;padding:0 28px 44px;display:flex;flex-direction:column;gap:12px}}
.btn{{height:56px;border-radius:16px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:17px}}
.p{{background:#111;color:{BG}}}.s{{border:2px solid #111}}
.foot{{text-align:center;font-size:13px;margin-top:6px;opacity:.8}}
'''
for k,(w,name) in V.items():
    html=f'''<!doctype html><html lang="tr"><head><meta charset="utf-8"><style>{CSS}</style></head><body>
<div class="mid"><div class="word">{w}</div><div class="tag">Buluşmanı kur, kim geliyor gör.</div></div>
<div class="bot"><div class="btn p">Giriş yap</div><div class="btn s">Hesap oluştur</div><div class="foot">Telefon numaranla devam et</div></div>
</body></html>'''
    pathlib.Path(f"{k}.html").write_text(html)
