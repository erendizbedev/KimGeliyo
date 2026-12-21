// Kim Geliyo! — küçük etkileşimler: menü, etkin bölüm, kaydırınca beliriş, ekranlar slaytı, yıl
(function () {
  // Mobil menüde bir bağlantıya basınca menüyü kapat
  document.querySelectorAll('.dock details').forEach(function (d) {
    d.addEventListener('click', function (e) { if (e.target.closest('a')) d.removeAttribute('open'); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') d.removeAttribute('open'); });
  });
  // Üst çubuk: sayfa kayınca gölge
  var top = document.querySelector('.top');
  if (top) {
    var sc = function () { top.classList.toggle('scrolled', window.scrollY > 8); };
    sc(); window.addEventListener('scroll', sc, { passive: true });
  }
  // Ana sayfada etkin bölümü menüde işaretle
  var links = document.querySelectorAll('.nav a[href^="#"], .sheet a[href^="#"]');
  if (links.length && 'IntersectionObserver' in window) {
    var secs = {};
    links.forEach(function (a) { var el = document.querySelector(a.getAttribute('href')); if (el) secs[a.getAttribute('href')] = el; });
    var spy = new IntersectionObserver(function (g) {
      g.forEach(function (e) {
        if (!e.isIntersecting) return;
        var id = '#' + e.target.id;
        links.forEach(function (a) { if (a.getAttribute('href') === id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(secs).forEach(function (k) { spy.observe(secs[k]); });
  }
  // Kaydırınca beliriş: hareket azaltma açıksa ya da tarayıcı desteklemiyorsa hiçbir şey gizlenmez
  var gz = document.querySelectorAll('.step,.tiles li,.badge,.feat li,.checks li');
  if (gz.length && 'IntersectionObserver' in window && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    document.documentElement.classList.add('rv');
    var io = new IntersectionObserver(function (g) {
      g.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    gz.forEach(function (el) { el.classList.add('gz'); io.observe(el); });
  }
  // Ekranlar slaytı: yatay kaydırma (dokunma ve tekerlek yerel), oklar, nokta göstergesi, klavye
  var gal = document.querySelector('[data-galeri]');
  if (gal) {
    var ray = gal.querySelector('.galeri-ray'), sl = gal.querySelectorAll('.slayt'), nk = gal.querySelectorAll('[data-go]');
    var onc = gal.querySelector('[data-prev]'), snr = gal.querySelector('[data-next]'), cur = 0;
    var azHareket = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var git = function (k) {
      k = Math.max(0, Math.min(sl.length - 1, k));
      var x = sl[k].offsetLeft - sl[0].offsetLeft;
      ray.scrollTo({ left: x, behavior: azHareket ? 'auto' : 'smooth' });
    };
    var isaretle = function () {
      var x = ray.scrollLeft, best = 0, d = Infinity;
      sl.forEach(function (el, j) { var dd = Math.abs(el.offsetLeft - sl[0].offsetLeft - x); if (dd < d) { d = dd; best = j; } });
      if (x + ray.clientWidth >= ray.scrollWidth - 4) best = sl.length - 1;
      cur = best;
      sl.forEach(function (el, j) { el.classList.toggle('on', j === cur); });
      nk.forEach(function (b, j) { if (j === cur) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      if (onc) onc.disabled = x <= 2;
      if (snr) snr.disabled = x + ray.clientWidth >= ray.scrollWidth - 2;
    };
    var bekle = null;
    ray.addEventListener('scroll', function () { cancelAnimationFrame(bekle); bekle = requestAnimationFrame(isaretle); }, { passive: true });
    window.addEventListener('resize', isaretle);
    nk.forEach(function (b) { b.addEventListener('click', function () { git(+b.getAttribute('data-go')); }); });
    if (onc) onc.addEventListener('click', function () { git(cur - 1); });
    if (snr) snr.addEventListener('click', function () { git(cur + 1); });
    ray.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); git(cur + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); git(cur - 1); }
      else if (e.key === 'Home') { e.preventDefault(); git(0); }
      else if (e.key === 'End') { e.preventDefault(); git(sl.length - 1); }
    });
    isaretle();
    // Otomatik geçiş: her 1 sn'de bir sonraki ekran; üstüne gelince, dokununca veya odaklanınca durur
    var EF = ['ef-sag', 'ef-yak', 'ef-cev', 'ef-yuk', 'ef-don', 'ef-bul'], efi = 0;
    var noktaKap = gal.querySelector('.galeri-nokta'), SURE = 1500, zm = null, durdu = false, onceki = -1;
    var parla = function () {
      if (cur === onceki) return; var ilk = onceki === -1, yon = EF[efi++ % EF.length]; onceki = cur;
      var el = sl[cur]; sl.forEach(function (x) { x.classList.remove('flas'); EF.forEach(function (f) { x.classList.remove(f); }); }); void el.offsetWidth; el.classList.add('flas');
      if (!azHareket && !ilk) el.classList.add(yon);
      if (noktaKap && !azHareket) { noktaKap.classList.remove('oto'); void noktaKap.offsetWidth; noktaKap.classList.add('oto'); }
    };
    ray.addEventListener('scroll', function () { requestAnimationFrame(parla); }, { passive: true });
    var son = [];
    var ileri = function () {
      if (durdu || document.hidden) return;
      var aday = []; for (var q = 0; q < sl.length; q++) if (q !== cur && son.indexOf(q) < 0) aday.push(q);
      if (!aday.length) for (q = 0; q < sl.length; q++) if (q !== cur) aday.push(q);
      var k = aday[Math.floor(Math.random() * aday.length)]; son.push(cur); if (son.length > 2) son.shift(); git(k);
    };
    var basla = function () { clearInterval(zm); if (!azHareket) zm = setInterval(ileri, SURE); };
    var dur = function (v) { durdu = v; if (noktaKap) noktaKap.classList.toggle('dur', v); if (!v) basla(); };
    if (noktaKap) noktaKap.style.setProperty('--sure', SURE + 'ms');
    gal.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') dur(true); });
    gal.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') dur(false); });
    gal.addEventListener('touchstart', function () { dur(true); clearTimeout(gal._t); gal._t = setTimeout(function () { dur(false); }, 6000); }, { passive: true });
    gal.addEventListener('focusin', function () { dur(true); });
    gal.addEventListener('focusout', function () { dur(false); });
    [onc, snr].concat([].slice.call(nk)).forEach(function (b) { if (b) b.addEventListener('click', basla); });
    parla(); basla();
  }
  // Üst şerit: telefon çalar, davet herkese gider, gelenler düşer (10 sn döngü)
  var an = document.querySelector('.an1');
  if (an) {
    var P = [['Ayşe','A','#E8B64C',1,'🎂'],['Mehmet','M','#93C99E',1,'⚽'],['Zeynep','Z','#C9A3E0',1,'🎸'],['Can','C','#8FB8E8',0,'💻'],['Elif','E','#F2B705',1,'❤️'],
             ['Burak','B','#E8A07A',1,'🎮'],['Deniz','D','#7FD0C4',1,'🎤'],['Selin','S','#E89BB5',0,'📱'],['Emre','E','#B8D07F',1,'👏'],['Ece','E','#F3D58A',1,'🎉']];
    var ag = an.querySelector('.an1-grid'), num = an.querySelector('.an1-num'), AT = [];
    P.forEach(function (p, i) {
      var c = document.createElement('div'); c.className = 'an1-c ' + (p[3] ? 'an1-y' : 'an1-x');
      c.style.setProperty('--d', (3 + i * .34).toFixed(2) + 's'); c.style.setProperty('--r', (i % 2 ? -12 : 12) + 'deg');
      c.innerHTML = '<span class="an1-av" style="background:' + p[2] + '">' + p[1] + '<i>' + (p[3] ? '✓' : '✗') + '</i></span><span class="an1-t"><span class="an1-n" style="display:block">' + p[0] + '</span><span class="an1-tag">' + (p[3] ? '✓ Geliyorum' : '✗ Gelmiyorum') + '</span></span><b>' + p[4] + '</b>';
      ag.appendChild(c);
    });
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { an.classList.add('an1-static'); num.textContent = '8'; }
    else {
      var oyna = function () {
        if (document.hidden) return;
        AT.forEach(clearTimeout); AT = []; an.classList.remove('an1-play'); num.textContent = '0'; void an.offsetWidth; an.classList.add('an1-play');
        var n = 0; P.forEach(function (p, i) { if (p[3]) AT.push(setTimeout(function () { num.textContent = ++n; num.classList.remove('an1-pop'); void num.offsetWidth; num.classList.add('an1-pop'); }, (3.5 + i * .34) * 1000)); });
      };
      oyna(); setInterval(oyna, 10000);
    }
  }
  document.querySelectorAll('[data-yil]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
  document.querySelectorAll('[data-tvid]').forEach(function (b) {
    var v = b.querySelector('video'); if (!v) return;
    b.addEventListener('click', function () {
      var ac = v.muted; v.muted = !ac;
      if (ac && v.paused) { v.play().catch(function () {}); }
      b.classList.toggle('sesli', ac);
      b.setAttribute('aria-pressed', ac ? 'true' : 'false');
      b.setAttribute('aria-label', ac ? 'Tanıtım videosu: sesi kapatmak için dokun' : 'Tanıtım videosu: sesi açmak için dokun');
    });
  });
})();
