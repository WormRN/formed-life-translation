// "Through the ages": the drawing redraws itself from papyrus to phone as the reader scrolls.
(function () {
  var sec = document.getElementById('ages');
  if (!sec) return;
  var arts = sec.querySelectorAll('.ages-art svg'), ages = sec.querySelectorAll('.age'), dots = sec.querySelectorAll('.ages-dots i');
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce) {
    var st = document.createElement('style');
    st.textContent = '.ages-art svg .fill{transition:fill-opacity 1.2s .6s;fill-opacity:0}.ages-art svg.on .fill{fill-opacity:1}';
    document.head.appendChild(st);
    arts.forEach(function (svg) { svg.querySelectorAll('path,rect,circle,ellipse,line,polyline').forEach(function (el) { el.setAttribute('pathLength', '1'); }); });
  }
  var cur = -1;
  function set(i) {
    if (i === cur) return; cur = i;
    [arts, ages, dots].forEach(function (list) { list.forEach(function (el, k) { el.classList.toggle('on', k === i); }); });
    if (!reduce && arts[i]) arts[i].querySelectorAll('[pathLength]').forEach(function (el, k) {
      el.style.strokeDasharray = '1';
      el.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 1500, delay: Math.min(k * 40, 500), easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' });
    });
  }
  function onScroll() {
    var r = sec.getBoundingClientRect(), span = sec.offsetHeight - innerHeight;
    var p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
    set(Math.min(arts.length - 1, Math.floor(p * arts.length * 0.999)));
  }
  if (reduce) { set(0); return; }
  cur = 0; set(-2); set(0);
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); onScroll();
})();
