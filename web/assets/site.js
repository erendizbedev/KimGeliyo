// Kim Geliyo! — küçük etkileşimler: menü, etkin bölüm, kaydırınca beliriş, yıl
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
  // Ekranlar slider'ı: sekme, ok, kaydırma (swipe), kendiliğinden geçiş
  var gal = document.querySelector('[data-galeri]');
  if (gal) {
    var tel = gal.querySelectorAll('.gph'), sek = gal.querySelectorAll('[data-go]'), n = tel.length, cur = 0, zam = null;
    var bas = gal.querySelector('.galeri-yazi b'), met = gal.querySelector('.galeri-yazi p');
    var azHareket = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var git = function (k) {
      cur = (k % n + n) % n;
      tel.forEach(function (el, j) {
        var o = ((j - cur) % n + n) % n; if (o > n / 2) o -= n;
        el.style.setProperty('--o', o); el.style.setProperty('--a', Math.abs(o));
        el.classList.toggle('on', o === 0);
        if (o === 0) el.removeAttribute('aria-hidden'); else el.setAttribute('aria-hidden', 'true');
      });
      sek.forEach(function (b, j) { b.classList.toggle('on', j === cur); b.setAttribute('aria-selected', j === cur ? 'true' : 'false'); });
      bas.textContent = tel[cur].getAttribute('data-baslik'); met.textContent = tel[cur].getAttribute('data-metin');
    };
    var dur = function () { clearInterval(zam); zam = null; };
    var oynat = function () { dur(); if (!azHareket && !document.hidden) zam = setInterval(function () { git(cur + 1); }, 3800); };
    gal.addEventListener('click', function (e) {
      var b = e.target.closest('[data-go],[data-next],[data-prev],.gph');
      if (!b) return;
      if (b.hasAttribute('data-go')) git(+b.getAttribute('data-go'));
      else if (b.hasAttribute('data-next')) git(cur + 1);
      else if (b.hasAttribute('data-prev')) git(cur - 1);
      else git(+b.getAttribute('data-i'));
      oynat();
    });
    var x0 = null;
    gal.addEventListener('pointerdown', function (e) { x0 = e.clientX; });
    gal.addEventListener('pointerup', function (e) {
      if (x0 === null) return; var dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) { git(cur + (dx < 0 ? 1 : -1)); oynat(); }
    });
    gal.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { git(cur + 1); oynat(); } else if (e.key === 'ArrowLeft') { git(cur - 1); oynat(); }
    });
    gal.addEventListener('mouseenter', dur); gal.addEventListener('mouseleave', oynat);
    gal.addEventListener('focusin', dur); gal.addEventListener('focusout', oynat);
    document.addEventListener('visibilitychange', function () { if (document.hidden) dur(); else oynat(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (g) { if (g[0].isIntersecting) oynat(); else dur(); }, { threshold: .3 }).observe(gal);
    } else oynat();
  }
  document.querySelectorAll('[data-yil]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
