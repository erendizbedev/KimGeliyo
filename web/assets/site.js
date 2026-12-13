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
  }
  document.querySelectorAll('[data-yil]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
