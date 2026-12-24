(function () {
  var C = window.FLT_CATALOG, open = C.books.filter(function (b) { return b.id; }), ot = C.ot || [];
  var go = document.getElementById('books-ot');
  if (go) go.innerHTML = ot.map(function (b) {
    return '<a class="book" href="/read/#' + b.id + '/1"><span class="t">' + b.title + '</span><span class="s">' + (b.ch === 1 ? '1 chapter' : b.ch + ' chapters') + '</span></a>';
  }).join('');
  var otn = 0; ot.forEach(function (b) { otn += b.open.length; });
  var po = document.getElementById('progress-ot');
  if (po) po.innerHTML = '<span><b style="color:#FBF4E4;font-weight:600">' + otn + ' of ' + C.otTotalChapters + '</b> Old Testament chapters open for review</span><span class="bar" aria-hidden="true"><i style="width:' + Math.max(1, otn / C.otTotalChapters * 100).toFixed(1) + '%"></i></span>';
  var grid = document.getElementById('books');
  if (grid) grid.innerHTML = open.map(function (b) {
    var sub = b.partial ? 'ch. 1–' + b.open[b.open.length - 1] + ', in progress' : (b.ch === 1 ? '1 chapter' : b.ch + ' chapters');
    return '<a class="book" href="/read/#' + b.id + '/1"><span class="t">' + b.title + '</span><span class="s">' + sub + '</span></a>';
  }).join('');
  var full = 0, part = 0;
  open.forEach(function (b) { b.open.forEach(function (c) { if (b.partial && b.partial[c]) part++; else full++; }); });
  var pct = Math.max(1, (full + part * 0.5) / C.totalChapters * 100);
  var p = document.getElementById('progress');
  if (p) p.innerHTML = '<span><b style="color:#FBF4E4;font-weight:600">' + (full + part) + ' of ' + C.totalChapters + '</b> New Testament chapters open for review</span><span class="bar" aria-hidden="true"><i style="width:' + pct.toFixed(1) + '%"></i></span>';
  var nextN = (C.books.filter(function (b) { return !b.id; })[0] || {}).n;
  var ol = document.getElementById('order');
  if (ol) ol.innerHTML = C.books.map(function (b) {
    var st = b.id ? (b.label === 'In progress' ? 'In progress' : 'Open for review') : (b.n === nextN ? 'Up next' : 'Planned');
    return '<li class="' + (b.id ? 'open' : '') + '"><span><span class="n">' + b.n + '</span><b>' + b.title + '</b></span><em>' + st + ' · ' + b.ch + ' ch.</em></li>';
  }).join('');
})();
