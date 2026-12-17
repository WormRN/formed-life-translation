// Reveal the media strip and the sharing comparison when they come into view.
(function () {
  var els = document.querySelectorAll('.media-row, .freedom');
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) { els.forEach(function (e) { e.classList.add('in'); }); return; }
  var io = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { threshold: 0.35 });
  els.forEach(function (e) { io.observe(e); });
})();
