// Kim Geliyo! — küçük etkileşimler: kapı zili, menü kapatma, yıl
(function () {
  var btn = document.getElementById('zil-btn');
  var box = document.getElementById('kapi');
  var ses;
  if (btn) btn.addEventListener('click', function () {
    if (!ses) ses = new Audio('assets/kapi-zili.mp3');
    ses.currentTime = 0;
    ses.play().catch(function () {});
    box.classList.remove('ring'); void box.offsetWidth; box.classList.add('ring');
  });
  // Mobil menüde bir bağlantıya basınca menüyü kapat
  document.querySelectorAll('.dock details').forEach(function (d) {
    d.addEventListener('click', function (e) { if (e.target.closest('a')) d.removeAttribute('open'); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') d.removeAttribute('open'); });
  });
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
