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
  document.querySelectorAll('[data-yil]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
