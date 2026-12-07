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
  // Tanıtım filmi: sayfa yüklenmeden hiçbir şey indirilmez. Ekrana yaklaşınca poster ve
  // yalnızca üst bilgi gelir; en az yarısı görününce sessiz oynar, çıkınca durur.
  // Hareket azaltma tercihinde ya da veri tasarrufunda kendiliğinden oynamaz.
  var film = document.querySelector('video[data-film]');
  if (film) {
    var az = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var tasarruf = navigator.connection && navigator.connection.saveData;
    var oto = !az && !tasarruf;
    var yuklendi = false;
    var yukle = function () {
      if (yuklendi) return; yuklendi = true;
      film.poster = film.getAttribute('data-poster');
      film.querySelectorAll('source[data-src]').forEach(function (s) { s.src = s.getAttribute('data-src'); });
      film.preload = 'metadata';
      film.load();
    };
    var basla = function () {
      if (!('IntersectionObserver' in window)) { yukle(); return; }
      new IntersectionObserver(function (g, o) {
        if (g[0].isIntersecting) { yukle(); o.disconnect(); }
      }, { rootMargin: '150px 0px' }).observe(film);
      if (oto) new IntersectionObserver(function (g) {
        if (g[0].isIntersecting) { yukle(); film.play().catch(function () {}); }
        else if (!film.paused) { film.pause(); }
      }, { threshold: 0.5 }).observe(film);
    };
    if (document.readyState === 'complete') basla(); else window.addEventListener('load', basla);
  }
  document.querySelectorAll('[data-yil]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
