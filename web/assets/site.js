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
  // Ekranlar slaytı: tek çerçeve; ekranlar aynı yerde sırayla değişir (otomatik, oklar, klavye, parmakla kaydırma)
  var gal = document.querySelector('[data-galeri]');
  if (gal) {
    var cam = gal.querySelector('.gtek-cam'), im = cam.querySelectorAll('img'), yz = gal.querySelectorAll('.gtek-yazi p'), yk = gal.querySelector('.gtek-yazi');
    var no = gal.querySelector('[data-no]'), cub = gal.querySelector('.gtek-cubuk i'), N = im.length;
    var azHareket = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var SURE = 2000, EF = ['kay', 'yak', 'yuk', 'cev'], efi = 0, cur = 0, istek = 0, zm = null, bitir = null, durdu = false, gorunur = true, dt = null;
    var yukle = function (k) { var e = im[(k + N) % N], s = e.getAttribute('data-src'); if (s) { e.removeAttribute('data-src'); e.src = s; } return e; };
    // Süren geçişi hemen tamamla: geride yalnızca o anki ekran kalır
    var temizle = function () { clearTimeout(bitir); im.forEach(function (e, j) { e.className = j === cur ? 'on' : ''; }); cam.classList.remove('flas'); };
    var goster = function (k, yon) {
      temizle(); if (k === cur) return;
      var eski = im[cur], yeni = im[k], ef = EF[efi++ % EF.length]; cur = k;
      cam.style.setProperty('--yon', yon);
      yeni.className = 'on';
      if (azHareket) eski.className = '';
      else {
        void cam.offsetWidth;
        eski.className = 'git c-' + ef; yeni.className = 'on g-' + ef; cam.classList.add('flas');
        bitir = setTimeout(temizle, 650);
      }
      yz.forEach(function (p, j) { p.classList.toggle('on', j === k); });
      no.textContent = k + 1; cub.style.transform = 'scaleX(' + (k + 1) / N + ')';
      yukle(k + 1);
    };
    // Görsel inip açılmadan geçiş başlamaz; inmeyen görsel kendiliğinden geçişte atlanır
    var git = function (k, yon, oto) {
      k = (k + N) % N; clearTimeout(zm);
      var t = ++istek, e = yukle(k), son = function (tamam) {
        if (t !== istek) return;
        if (tamam || !oto) goster(k, yon);
        else if (k !== cur) { zm = setTimeout(function () { if (!durdu) git(k + 1, 1, true); }, SURE); return; }
        kur();
      };
      if (e.decode) e.decode().then(function () { son(true); }, function () { son(false); });
      else if (e.complete) son(e.naturalWidth > 0);
      else { e.onload = function () { son(true); }; e.onerror = function () { son(false); }; }
    };
    var kur = function () { clearTimeout(zm); if (!azHareket && !durdu && gorunur && !document.hidden) zm = setTimeout(function () { git(cur + 1, 1, true); }, SURE); };
    var dur = function (v) { durdu = v; if (v) { istek++; clearTimeout(zm); } else kur(); };
    var elle = function (y) { yk.setAttribute('aria-live', 'polite'); git(cur + y, y, false); };
    gal.querySelector('[data-prev]').addEventListener('click', function () { elle(-1); });
    gal.querySelector('[data-next]').addEventListener('click', function () { elle(1); });
    gal.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); elle(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); elle(-1); }
    });
    var tx = null, ty = 0;
    cam.addEventListener('touchstart', function (e) { tx = e.touches.length === 1 ? e.touches[0].clientX : null; ty = e.touches[0].clientY; }, { passive: true });
    cam.addEventListener('touchend', function (e) {
      if (tx === null) return; var d = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; tx = null;
      if (Math.abs(d) > 40 && Math.abs(d) > Math.abs(dy)) elle(d < 0 ? 1 : -1);
    }, { passive: true });
    // Üstüne gelince, dokununca ya da odaklanınca durur
    gal.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') dur(true); });
    gal.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') dur(false); });
    gal.addEventListener('touchstart', function () { dur(true); clearTimeout(dt); dt = setTimeout(function () { dur(false); }, 6000); }, { passive: true });
    gal.addEventListener('focusin', function () { dur(true); });
    gal.addEventListener('focusout', function () { dur(false); });
    document.addEventListener('visibilitychange', kur);
    // Ekranda görünmüyorken ilerlemez, görsel de indirmez
    if ('IntersectionObserver' in window) new IntersectionObserver(function (g) { gorunur = g[g.length - 1].isIntersecting; if (gorunur) { yukle(cur + 1); kur(); } else clearTimeout(zm); }, { threshold: .25 }).observe(cam);
    else yukle(1);
    kur();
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
