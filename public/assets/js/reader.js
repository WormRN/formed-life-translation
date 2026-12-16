// Formed Life Translation — two-column reading & review engine.
(function () {
  var B = window.FLT_BOOK;
  var root = document.getElementById('reader');
  var textEl = document.getElementById('text');
  var drawer = document.getElementById('drawer');
  var active = null, openCard = null;
  var MODE_KEY = 'flt-mode';

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ref(v) { return B.title + ' ' + v; }
  function osisRef(v) { return B.osis + ' ' + B.chapter + ':' + v; }
  function notesFor(v) { return B.notes.filter(function (n) { return n.v === v; }); }
  var TYPE = { rn: 'Reader Note', tn: 'Transparency Note' };
  function getMode() { try { return localStorage.getItem(MODE_KEY) || 'clean'; } catch (e) { return 'clean'; } }
  function saveMode(m) { try { localStorage.setItem(MODE_KEY, m); } catch (e) {} }

  document.getElementById('tv').textContent = B.textVersion;

  // ---- Build text -------------------------------------------------------
  B.paragraphs.forEach(function (vs) {
    var p = document.createElement('div');
    p.className = 'para';
    var bar = document.createElement('span'); bar.className = 'active-bar'; bar.setAttribute('aria-hidden', 'true');
    p.appendChild(bar);
    vs.forEach(function (v, i) {
      var data = B.verses[v];
      var html = esc(data.en);
      notesFor(v).forEach(function (n, k) {
        var a = esc(n.anchor), at = html.indexOf(a);
        var mk = '<button type="button" class="mk ' + n.type + '" data-note="' + B.notes.indexOf(n) + '" aria-expanded="false" aria-label="' + TYPE[n.type] + ' on ' + esc(n.anchor) + '">' + n.type + '</button>';
        html = at >= 0 ? html.slice(0, at + a.length) + mk + html.slice(at + a.length) : html + mk;
      });
      var span = document.createElement('span');
      span.className = 'verse'; span.id = 'v' + v; span.dataset.v = v; span.tabIndex = 0;
      span.setAttribute('role', 'button'); span.setAttribute('aria-label', ref(v) + ': select verse');
      span.innerHTML = '<span class="vnum">' + v + '</span><span class="en">' + html + '</span><span class="greek" lang="grc">' + esc(data.gr) + '</span>';
      p.appendChild(span);
      if (i < vs.length - 1) p.appendChild(document.createTextNode(' '));
    });
    textEl.appendChild(p);
  });

  // ---- Active verse -----------------------------------------------------
  function placeBar() {
    document.querySelectorAll('.active-bar').forEach(function (b) { b.style.display = 'none'; });
    if (!active) return;
    var el = document.getElementById('v' + active), para = el.parentNode, bar = para.querySelector('.active-bar');
    var pr = para.getBoundingClientRect(), rs = el.getClientRects();
    if (!rs.length) return;
    var top = rs[0].top - pr.top, bottom = rs[rs.length - 1].bottom - pr.top;
    bar.style.top = (top - 2) + 'px'; bar.style.height = (bottom - top + 4) + 'px'; bar.style.display = 'block';
  }
  function setActive(v, opts) {
    opts = opts || {};
    if (active) { var old = document.getElementById('v' + active); if (old) { old.classList.remove('active'); old.setAttribute('aria-pressed', 'false'); } }
    active = v;
    var el = document.getElementById('v' + v);
    el.classList.add('active'); el.setAttribute('aria-pressed', 'true');
    root.classList.add('has-active');
    document.getElementById('review-pill').textContent = 'Review ' + ref(v) + ' →';
    try { history.replaceState(null, '', '#v' + v); } catch (e) {}
    fillDrawer();
    placeBar();
    if (opts.scroll) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  // ---- Note popovers ----------------------------------------------------
  function closeCard() {
    if (!openCard) return;
    openCard.card.remove(); openCard.btn.setAttribute('aria-expanded', 'false'); openCard = null; placeBar();
  }
  function toggleCard(btn) {
    var idx = +btn.dataset.note, n = B.notes[idx];
    if (openCard && openCard.idx === idx) { closeCard(); btn.focus(); return; }
    closeCard();
    var verse = btn.closest('.verse');
    var card = document.createElement('div');
    card.className = 'note-card'; card.setAttribute('role', 'note');
    card.innerHTML = '<div class="nc-head">' + esc(ref(n.v)) + ' <span>·</span> ' + TYPE[n.type] + ' <span>[' + n.type + ']</span></div>' +
      '<div class="nc-body"><q>' + esc(n.anchor) + '</q><span class="arrow" aria-hidden="true">→</span>' + esc(n.text) + '</div>' +
      '<button type="button" class="nc-x" aria-label="Close note">×</button>';
    verse.after(card);
    card.querySelector('.nc-x').addEventListener('click', function (e) { e.stopPropagation(); closeCard(); btn.focus(); });
    card.addEventListener('click', function (e) { e.stopPropagation(); });
    btn.setAttribute('aria-expanded', 'true');
    openCard = { idx: idx, card: card, btn: btn };
    setActive(n.v);
  }

  textEl.addEventListener('click', function (e) {
    var mk = e.target.closest('.mk');
    if (mk) { e.stopPropagation(); toggleCard(mk); return; }
    var v = e.target.closest('.verse');
    if (v) setActive(+v.dataset.v);
  });
  textEl.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('verse')) { e.preventDefault(); setActive(+e.target.dataset.v); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (openCard) closeCard(); else if (root.classList.contains('drawer-open') && window.innerWidth <= 980) closeDrawer(); } });

  // ---- Mode -------------------------------------------------------------
  function setMode(m, persist) {
    root.classList.toggle('scholar', m === 'scholar');
    document.querySelectorAll('[data-mode]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.mode === m)); });
    if (m === 'scholar') { if (!active) setActive(1); openDrawer(); }
    else { closeDrawer(); if (openCard && B.notes[openCard.idx].type === 'tn') closeCard(); }
    if (persist) saveMode(m);
    fillDrawer();
    requestAnimationFrame(placeBar);
  }
  document.querySelectorAll('[data-mode]').forEach(function (b) { b.addEventListener('click', function () { setMode(b.dataset.mode, true); }); });

  // ---- Drawer -----------------------------------------------------------
  function openDrawer() { root.classList.add('drawer-open'); fillDrawer(); requestAnimationFrame(placeBar); }
  function closeDrawer() { root.classList.remove('drawer-open'); requestAnimationFrame(placeBar); }
  document.getElementById('d-close').addEventListener('click', closeDrawer);
  document.getElementById('review-pill').addEventListener('click', function () { openDrawer(); document.getElementById('f-suggestion').focus({ preventScroll: window.innerWidth > 980 }); });

  function fillDrawer() {
    if (!active) return;
    var v = active, scholar = root.classList.contains('scholar');
    document.getElementById('d-ref').textContent = ref(v);
    document.getElementById('d-greek').textContent = B.verses[v].gr;
    var ns = notesFor(v), shown = ns.filter(function (n) { return scholar || n.type === 'rn'; });
    var hiddenTn = ns.length - shown.length;
    var nh = shown.map(function (n) { return '<p class="dnote"><span class="tag">' + n.type + '</span><q>' + esc(n.anchor) + '</q> → ' + esc(n.text) + '</p>'; }).join('');
    if (!nh) nh = '<p class="muted">' + (hiddenTn ? 'This verse has a Transparency Note. Switch to Scholar Mode to see it.' : 'No notes on this verse.') + '</p>';
    else if (hiddenTn) nh += '<p class="muted">Switch to Scholar Mode to see the Transparency Note.</p>';
    document.getElementById('d-notes').innerHTML = nh;
    var dlSec = document.getElementById('d-dl-sec');
    dlSec.style.display = scholar ? '' : 'none';
    var d = B.decisionLog[v];
    document.getElementById('d-dl').innerHTML = (d ? '<p class="dnote"><span class="tag">dl</span>' + esc(d) + '</p>' : '') + '<p class="muted">' + esc(B.lockRecord) + '</p>';
    document.getElementById('f-stamp').textContent = 'Stamped on submit: ' + osisRef(v) + ' · ' + B.textVersion;
    document.getElementById('f-submit').textContent = 'Submit Review (v0.5 Draft) · ' + ref(v);
  }

  // ---- Review form ------------------------------------------------------
  var form = document.getElementById('review-form'), status = document.getElementById('f-status'), submit = document.getElementById('f-submit');
  function say(msg, kind) { status.textContent = msg; status.className = 'form-status' + (kind ? ' ' + kind : ''); }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!active) { say('Select a verse first.', 'err'); return; }
    var fd = new FormData(form);
    var payload = {
      book: B.id, chapter: B.chapter, verse: active, verse_ref: osisRef(active), text_version: B.textVersion,
      edition_level: B.editionLevel, reading_mode: root.classList.contains('scholar') ? 'scholar' : 'clean',
      role: fd.get('role'), category: fd.get('category'), suggestion: (fd.get('suggestion') || '').trim(),
      email: (fd.get('email') || '').trim(), website: fd.get('website') || ''
    };
    if (!payload.role) { say('Choose your role.', 'err'); return; }
    if (!payload.category) { say('Choose a category.', 'err'); return; }
    if (payload.suggestion.length < 5) { say('Write a short suggestion first.', 'err'); document.getElementById('f-suggestion').focus(); return; }
    if (payload.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) { say('That email address doesn’t look right. You can also leave it blank.', 'err'); return; }
    submit.disabled = true; say('Saving…');
    fetch('/api/review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok || !res.j.ok) throw new Error(res.j.error || 'The review could not be saved. Please try again.');
        form.querySelector('textarea').value = '';
        say('Thank you. Review #' + res.j.id + ' saved for ' + ref(active) + ' (' + res.j.text_version + ').', 'ok');
      })
      .catch(function (err) { say(err.message, 'err'); })
      .then(function () { submit.disabled = false; });
  });

  // ---- Init -------------------------------------------------------------
  var start = /^#v(\d+)$/.exec(location.hash);
  var mode = getMode();
  if (start && B.verses[+start[1]]) setActive(+start[1], { scroll: true });
  setMode(mode === 'scholar' ? 'scholar' : 'clean', false);
  addEventListener('resize', placeBar);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeBar);
})();
