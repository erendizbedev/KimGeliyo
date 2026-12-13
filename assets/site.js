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
    // Otomatik geçiş: her 4,2 sn'de bir sonraki ekran; üstüne gelince, dokununca veya odaklanınca durur
    var EF = ['ef-zum', 'ef-don', 'ef-dus', 'ef-bul', 'ef-cev', 'ef-kay'], sonEf = '';
    var noktaKap = gal.querySelector('.galeri-nokta'), SURE = 4200, zm = null, durdu = false, onceki = -1;
    var parla = function () {
      if (cur === onceki) return; onceki = cur;
      var el = sl[cur]; sl.forEach(function (x) { x.classList.remove('flas'); EF.forEach(function (f) { x.classList.remove(f); }); }); void el.offsetWidth; el.classList.add('flas');
      if (!azHareket && onceki !== -1 && sonEf !== null) { var ef; do { ef = EF[Math.floor(Math.random() * EF.length)]; } while (ef === sonEf); sonEf = ef; el.classList.add(ef); }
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
  // Yakında! sahneleri: karışık sırayla döner, aynısı üst üste gelmez
  var yk = document.querySelectorAll('.yk-s');
  if (yk.length && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    var ykSon = [0], ykCur = 0;
    var ykYuzde = function (el) {
      var b = el.querySelector('.yk-yuzde'); if (!b) return;
      var t0 = performance.now(), ad = function (t) { var p = Math.min(1, (t - t0) / 2600); b.textContent = '%' + Math.round(100 * (1 - Math.pow(1 - p, 2))); if (p < 1 && el.classList.contains('on')) requestAnimationFrame(ad); };
      requestAnimationFrame(ad);
    };
    var ykGec = function () {
      if (document.hidden) return;
      var aday = []; for (var q = 0; q < yk.length; q++) if (ykSon.indexOf(q) < 0) aday.push(q);
      var k = aday[Math.floor(Math.random() * aday.length)];
      yk.forEach(function (x) { x.classList.remove('on'); }); void yk[k].offsetWidth; yk[k].classList.add('on'); ykCur = k;
      ykSon.push(k); if (ykSon.length > 3) ykSon.shift();
      ykYuzde(yk[k]);
    };
    setInterval(ykGec, 3800);
  }
  document.querySelectorAll('[data-yil]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
