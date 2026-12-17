// Moves the envelope from station to station as the reader scrolls, and highlights the table of contents.
(function () {
  var env = document.getElementById('env'), icon = document.getElementById('env-icon');
  if (env && icon) {
    var st = env.querySelectorAll('.station');
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function set(i) {
      st.forEach(function (s, k) { s.classList.toggle('on', k === i); });
      var n = st.length, pad = 50 / n; icon.style.left = (pad + i * (100 - 2 * pad) / (n - 1)) + '%';
    }
    function onScroll() {
      var r = env.getBoundingClientRect(), h = innerHeight;
      // progress from when the stations enter the lower third until they reach the top third
      var p = (h * 0.85 - r.top) / (h * 0.6);
      set(Math.max(0, Math.min(st.length - 1, Math.floor(p * st.length))));
    }
    if (!reduce) { addEventListener('scroll', onScroll, { passive: true }); onScroll(); }
    st.forEach(function (s, k) { s.addEventListener('mouseenter', function () { set(k); }); });
  }
  var links = document.querySelectorAll('.toc a');
  if (links.length && 'IntersectionObserver' in window) {
    var map = {};
    links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting && map[e.target.id]) { links.forEach(function (a) { a.classList.remove('on'); }); map[e.target.id].classList.add('on'); }
      });
    }, { rootMargin: '-15% 0px -75% 0px' });
    Object.keys(map).forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
  }
})();
