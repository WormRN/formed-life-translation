// Formed Life Translation reader: read first; a review is never more than two taps away.
(function () {
  'use strict';
  var CAT = (window.FLT_CATALOG.ot || []).concat(window.FLT_CATALOG.books).filter(function (b) { return b.id; });
  var $ = function (id) { return document.getElementById(id); };
  var app = $('app'), textEl = $('text'), bar = $('bar'), sheet = $('sheet'), scrim = $('scrim');
  var S = load('flt-reader', { theme: 'light', greek: false, tn: false, size: 0, notice: true, last: 'philippians/1' });
  var P = load('flt-profile', {});
  var cur = { book: null, ch: 1, data: null }, active = null, quote = '', openNote = null, sheetMode = null;

  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v ? Object.assign({}, d, v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rich(s) { return esc(s).replace(/ \/\/ /g, ' / ').replace(/\*([^*]+)\*/g, '<em>$1</em>'); }
  function ref(v) { return cur.data.title + ' ' + cur.ch + ':' + v; }
  function osis(v) { return cur.data.osis + ' ' + cur.ch + ':' + v; }
  function covers(n, c, v) { var a = n.c * 1000 + n.v, b = n.c2 * 1000 + n.v2, x = c * 1000 + v; return x >= a && x <= b; }
  function notesFor(v) { return cur.data.notes.filter(function (n) { return n.c === cur.ch && n.v === v; }); }
  function notesCovering(v) { return cur.data.notes.filter(function (n) { return covers(n, cur.ch, v); }); }
  function logsFor(v) { return cur.data.log.filter(function (n) { return covers(n, cur.ch, v); }); }
  var TYPE = { rn: 'Reader note', tn: 'Translator’s note' };
  function orig() { return (cur.data && cur.data.origName) || 'Greek'; }
  function origAttr() { return cur.data && cur.data.lang === 'hbo' ? ' lang="hbo" dir="rtl"' : ' lang="grc"'; }

  // ---------- settings ----------
  function applySettings() {
    document.documentElement.setAttribute('data-theme', S.theme);
    app.classList.toggle('show-greek', !!S.greek);
    app.classList.toggle('show-tn', !!S.tn);
    app.style.setProperty('--fs', (21 + S.size * 2) + 'px');
    document.querySelectorAll('[data-theme]').forEach(function (b) { if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', String(b.dataset.theme === S.theme)); });
    $('opt-greek').checked = !!S.greek; $('opt-tn').checked = !!S.tn;
    $('notice').hidden = !S.notice;
    requestAnimationFrame(placeBar);
  }
  document.querySelectorAll('#settings [data-theme]').forEach(function (b) { b.addEventListener('click', function () { S.theme = b.dataset.theme; save('flt-reader', S); applySettings(); }); });
  document.querySelectorAll('#settings [data-size]').forEach(function (b) { b.addEventListener('click', function () { S.size = Math.max(-2, Math.min(4, S.size + (+b.dataset.size))); save('flt-reader', S); applySettings(); }); });
  $('opt-greek').addEventListener('change', function () { S.greek = this.checked; S.greekSet = true; save('flt-reader', S); applySettings(); });
  $('opt-tn').addEventListener('change', function () { S.tn = this.checked; S.tnSet = true; save('flt-reader', S); applySettings(); });
  $('notice-x').addEventListener('click', function () { S.notice = false; save('flt-reader', S); applySettings(); });

  // ---------- popovers ----------
  function togglePop(id, btn) {
    var el = $(id), open = el.hidden;
    closePops();
    if (open) { el.hidden = false; btn.setAttribute('aria-expanded', 'true'); if (id === 'picker') renderPicker(); }
  }
  function closePops() { ['picker', 'settings'].forEach(function (id) { $(id).hidden = true; }); $('picker-btn').setAttribute('aria-expanded', 'false'); $('settings-btn').setAttribute('aria-expanded', 'false'); }
  $('picker-btn').addEventListener('click', function (e) { e.stopPropagation(); togglePop('picker', this); });
  $('settings-btn').addEventListener('click', function (e) { e.stopPropagation(); togglePop('settings', this); });
  ['picker', 'settings'].forEach(function (id) { $(id).addEventListener('click', function (e) { e.stopPropagation(); }); });
  document.addEventListener('click', closePops);

  function renderPicker() {
    var html = '', last = null;
    CAT.forEach(function (b) {
      var t = b.testament || 'NT';
      if (t !== last) { html += '<p class="tm">' + (t === 'OT' ? 'Old Testament' : 'New Testament') + '</p>'; last = t; }
      html += (function () {
      var chs = b.open.map(function (c) {
        var part = b.partial && b.partial[c];
        return '<a href="#' + b.id + '/' + c + '" class="' + (b.id === cur.book && c === cur.ch ? 'cur ' : '') + (part ? 'part' : '') + '"' + (part ? ' title="Verses 1–' + part + ' so far"' : '') + '>' + c + '</a>';
      }).join('');
      return '<div class="bk"><h3>' + b.title + '<span>' + b.version + (b.note ? ' · ' + b.note : '') + '</span></h3><div class="chs">' + chs + '</div></div>';
      })();
    });
    $('picker').innerHTML = html + '<p class="more">More books will open as they reach v0.5. <a href="/#reading-room">See the translation order</a>.</p>';
    $('picker').querySelectorAll('a[href^="#"]').forEach(function (a) { a.addEventListener('click', closePops); });
  }

  // ---------- loading ----------
  var cache = {};
  function getBook(id) {
    if (window.FLT && window.FLT[id]) return Promise.resolve(window.FLT[id]);
    if (cache[id]) return cache[id];
    cache[id] = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = '/assets/data/' + id + '.js' + (window.FLT_BUILD ? '?v=' + window.FLT_BUILD : '');
      s.onload = function () { window.FLT && window.FLT[id] ? res(window.FLT[id]) : rej(new Error('missing')); };
      s.onerror = rej; document.head.appendChild(s);
    });
    return cache[id];
  }
  function route() {
    var m = /^#([a-z0-9-]+)(?:\/(\d+))?(?:\/(\d+))?/.exec(location.hash) || /^([a-z0-9-]+)\/(\d+)/.exec(S.last) || [];
    var id = m[1], ch = +(m[2] || 1), v = m[3] ? +m[3] : null;
    var b = CAT.filter(function (x) { return x.id === id; })[0] || CAT[0];
    if (b.open.indexOf(ch) < 0) ch = b.open[0];
    getBook(b.id).then(function (data) {
      var same = cur.book === b.id && cur.ch === ch;
      cur = { book: b.id, ch: ch, data: data, meta: b };
      S.last = b.id + '/' + ch; save('flt-reader', S);
      if (!same) render();
      if (v && data.chapters[ch].verses[v]) { select(v, { scroll: true, keepBar: true }); }
    }).catch(function () { textEl.innerHTML = '<p>Sorry, this chapter could not be loaded. Please refresh the page.</p>'; });
  }
  addEventListener('hashchange', route);

  // ---------- render ----------
  function render() {
    closeNote(); deselect(); closeSheet();
    var d = cur.data, C = d.chapters[cur.ch], b = cur.meta;
    document.title = d.title + ' ' + cur.ch + ' — Formed Life Translation (draft)';
    $('where').textContent = d.title + ' ' + cur.ch;
    $('notice-v').textContent = 'Draft ' + b.version;
    $('opt-greek-l').textContent = 'Show the ' + orig() + ' under every verse';
    $('bar-orig').textContent = orig();
    var html = '<h1 class="r-book">' + esc(d.title) + '</h1><div class="r-ch"><span>Chapter ' + cur.ch + '</span><span class="ver">' + b.version + ' draft</span><span class="rule"></span>' +
      '<button type="button" class="listen" id="listen" hidden><span class="ic"><svg class="i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg><svg class="i-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg></span><span class="lbl">Listen</span><small></small></button></div>';
    C.paras.forEach(function (vs) {
      html += '<div class="para"><span class="bar-l" aria-hidden="true"></span>';
      vs.forEach(function (v, i) {
        var en = esc(C.verses[v].en).replace(/\*([^*<>]+)\*/g, '<em>$1</em>').replace(/(?:^| )\/\/ ([^]*)$/, function (m, rest) { return '<span class="poem">' + rest.split(' // ').map(function (l) { return '<span class="pl">' + l + '</span>'; }).join('') + '</span>'; });
        notesFor(v).forEach(function (n) {
          var idx = d.notes.indexOf(n);
          var mk = '<button type="button" class="mk ' + n.type + '" data-note="' + idx + '" aria-expanded="false" aria-label="' + TYPE[n.type] + '">' + (n.type === 'rn' ? '‡' : '†') + '</button>';
          var a = n.anchor ? esc(n.anchor) : null, at = a ? en.indexOf(a) : -1;
          en = at >= 0 ? en.slice(0, at + a.length) + mk + en.slice(at + a.length) : (/<\/span><\/span>$/.test(en) ? en.slice(0, -14) + mk + '</span></span>' : en + mk);
        });
        html += '<span class="verse" id="v' + v + '" data-v="' + v + '" tabindex="0" role="button" aria-label="' + esc(d.title + ' ' + cur.ch + ':' + v) + '">' + (en.indexOf('<span class="poem"><span class="pl">') === 0 ? en.replace('<span class="pl">', '<span class="pl"><span class="vn">' + v + '</span>') : '<span class="vn">' + v + '</span>' + en) + '<span class="gr"' + origAttr() + '>' + esc(C.verses[v].gr) + '</span></span>' + (i < vs.length - 1 ? ' ' : '');
      });
      html += '</div>';
    });
    if (b.partial && b.partial[cur.ch]) html += '<p class="partial">The rest of chapter ' + cur.ch + ' is still being translated. It will appear here once it reaches v0.5.</p>';
    var i = b.open.indexOf(cur.ch), prev = navTarget(-1), next = navTarget(1);
    html += '<nav class="ch-nav">' + (prev ? '<a href="#' + prev.id + '/' + prev.ch + '"><small>Previous</small>' + prev.label + '</a>' : '<span></span>') + (next ? '<a href="#' + next.id + '/' + next.ch + '" style="text-align:right"><small>Next</small>' + next.label + '</a>' : '<span></span>') + '</nav>';
    textEl.innerHTML = html;
    $('prev').disabled = !prev; $('next').disabled = !next;
    $('prev').onclick = function () { if (prev) location.hash = prev.id + '/' + prev.ch; };
    $('next').onclick = function () { if (next) location.hash = next.id + '/' + next.ch; };
    scrollTo(0, 0);
    setupListen();
  }
  function navTarget(dir) {
    var bi = CAT.indexOf(cur.meta), ci = cur.meta.open.indexOf(cur.ch) + dir, b = cur.meta;
    if (ci < 0) { b = CAT[bi - 1]; if (!b) return null; ci = b.open.length - 1; }
    else if (ci >= b.open.length) { b = CAT[bi + 1]; if (!b) return null; ci = 0; }
    var ch = b.open[ci]; return { id: b.id, ch: ch, label: b.title + ' ' + ch };
  }

  // ---------- selection ----------
  function placeBar() {
    textEl.querySelectorAll('.bar-l').forEach(function (b) { b.style.display = 'none'; });
    if (!active) return;
    var el = $('v' + active); if (!el) return;
    var para = el.parentNode, l = para.querySelector('.bar-l'), pr = para.getBoundingClientRect(), rs = el.getClientRects();
    if (!rs.length) return;
    var top = rs[0].top - pr.top, bottom = rs[rs.length - 1].bottom - pr.top;
    l.style.top = (top - 2) + 'px'; l.style.height = (bottom - top + 4) + 'px'; l.style.display = 'block';
  }
  function select(v, o) {
    o = o || {};
    if (active && active !== v) { var old = $('v' + active); old && old.classList.remove('active'); quote = ''; }
    active = v; var el = $('v' + v); el.classList.add('active');
    $('bar-ref').textContent = ref(v);
    $('bar-quote').textContent = quote ? '“' + quote + '”' : '';
    var n = notesCovering(v).length + logsFor(v).length; $('bar-n').textContent = n ? String(n) : '';
    bar.querySelector('.b-listen').hidden = !AU.here;
    bar.hidden = false; syncOffsets();
    try { history.replaceState(null, '', '#' + cur.book + '/' + cur.ch + '/' + v); } catch (e) {}
    placeBar();
    if (o.scroll) el.scrollIntoView({ block: 'center' });
    if (sheetMode && !o.keepSheet) openSheet(sheetMode);
  }
  function deselect() {
    if (active) { var el = $('v' + active); el && el.classList.remove('active'); }
    active = null; quote = ''; bar.hidden = true; placeBar(); syncOffsets();
  }
  textEl.addEventListener('click', function (e) {
    var mk = e.target.closest('.mk'); if (mk) { e.stopPropagation(); toggleNote(mk); return; }
    if (e.target.closest('.note')) return;
    var v = e.target.closest('.verse'); if (!v) return;
    var sel = window.getSelection && String(window.getSelection()).trim();
    if (sel && v.contains(window.getSelection().anchorNode)) { quote = sel.replace(/\s+/g, ' ').slice(0, 300); select(+v.dataset.v); return; }
    if (+v.dataset.v === active && !quote) { deselect(); return; }
    quote = ''; select(+v.dataset.v);
  });
  textEl.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('verse')) { e.preventDefault(); select(+e.target.dataset.v); } });
  document.addEventListener('selectionchange', function () {
    var s = window.getSelection(); if (!s || s.isCollapsed) return;
    var node = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentNode);
    var v = node && node.closest && node.closest('.verse');
    if (v && textEl.contains(v)) { clearTimeout(selT); selT = setTimeout(function () { var t = String(s).trim(); if (t) { quote = t.replace(/\s+/g, ' ').slice(0, 300); select(+v.dataset.v, { keepSheet: true }); } }, 350); }
  });
  var selT;

  // ---------- inline notes ----------
  function closeNote() { if (openNote) { openNote.card.remove(); openNote.btn.setAttribute('aria-expanded', 'false'); openNote = null; placeBar(); } }
  function toggleNote(btn) {
    var idx = +btn.dataset.note, n = cur.data.notes[idx];
    if (openNote && openNote.idx === idx) { closeNote(); return; }
    closeNote();
    var card = document.createElement('div'); card.className = 'note'; card.setAttribute('role', 'note');
    card.innerHTML = '<div class="h">' + esc(cur.data.title + ' ' + n.ref) + ' · ' + TYPE[n.type] + '</div><div class="b">' + (n.anchor ? '<q>' + esc(n.anchor) + '</q><span class="arrow">→</span>' : '') + rich(n.text) + '</div><button type="button" class="x" aria-label="Close note">×</button>';
    btn.closest('.verse').after(card);
    card.querySelector('.x').addEventListener('click', function () { closeNote(); btn.focus(); });
    btn.setAttribute('aria-expanded', 'true'); openNote = { idx: idx, card: card, btn: btn };
    select(n.v, { keepSheet: true });
  }

  // ---------- action bar ----------
  bar.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !active) return;
    var act = b.dataset.act;
    if (act === 'close') { deselect(); closeSheet(); return; }
    if (act === 'stuck') { stuck(); return; }
    if (act === 'listen') { listenFrom(active); return; }
    openSheet(act);
  });

  // ---------- sheet ----------
  function openSheet(mode) {
    sheetMode = mode;
    var v = active, d = cur.data, C = d.chapters[cur.ch];
    $('sheet-title').textContent = ref(v);
    var body = '';
    if (mode === 'suggest') {
      $('sheet-kind').textContent = 'Suggest a change';
      body = '<div class="quote"><small>' + (quote ? 'The words you highlighted' : 'This verse') + '</small>' + (quote ? '“' + esc(quote) + '”' : rich(C.verses[v].en)) + '</div>' +
        '<form id="sf" novalidate><label class="fl" for="s-text">What would you change, and why?</label>' +
        '<textarea id="s-text" maxlength="5000" placeholder="For example: “I had to read this twice. Does ‘bound together by love’ mean…?”"></textarea>' +
        '<div class="q" style="margin-top:14px"><p class="t">This is mostly about… <span style="color:var(--fg-3)">(optional)</span></p><div class="chips">' + chips('cat', [['Meaning', 'Meaning'], ['How it sounds', 'How it sounds'], ['A word choice', 'A word choice']], '') + '</div></div>' +
        '<button class="send" type="submit" id="s-send">Send suggestion</button>' +
        '<p class="msg" id="s-msg" role="status" aria-live="polite"></p>' +
        '<div class="opt"><h3>About you <span style="font-weight:400;color:var(--fg-3)">(optional, remembered on this device)</span></h3><p class="s">These help us weigh each suggestion. Every answer is welcome.</p>' +
        '<div class="q"><p class="t">Do you read ' + orig() + '?</p><div class="chips">' + chips('greek', [['none', 'Not at all'], ['little', 'A little'], ['comfortable', 'Comfortably']], P.greek) + '</div></div>' +
        '<div class="q"><p class="t">Do you teach or preach from the Bible?</p><div class="chips">' + chips('teaches', [['yes', 'Yes'], ['no', 'No']], P.teaches) + '</div></div>' +
        '<div class="q"><p class="t">How well do you know the Bible?</p><div class="chips">' + chips('familiarity', [['new', 'New to it'], ['somewhat', 'Somewhat'], ['well', 'Very well']], P.familiarity) + '</div></div>' +
        '<label class="fl" for="s-email" style="margin-top:6px">Email, if you’d like a reply</label><input type="email" id="s-email" maxlength="254" autocomplete="email" value="' + esc(P.email || '') + '"></div>' +
        '<div class="hp" aria-hidden="true"><input type="text" id="s-hp" tabindex="-1" autocomplete="off"></div>' +
        '<p class="stamp">Saved with ' + esc(osis(v)) + ' · ' + esc(d.textVersion) + '. Suggestions are private and never published.</p></form>';
    } else if (mode === 'notes') {
      $('sheet-kind').textContent = 'Notes';
      var ns = notesCovering(v), ls = logsFor(v);
      body += '<div class="sec"><h3>Notes on this verse</h3>' + (ns.length ? ns.map(function (n) {
        return '<p class="sheet-note"><span class="tag">' + (n.type === 'rn' ? 'Reader' : 'Translator') + '</span>' + (n.ref !== cur.ch + ':' + v ? '<b style="font-weight:600">' + esc(n.ref) + '</b> ' : '') + (n.anchor ? '<q>' + esc(n.anchor) + '</q><span class="arrow">→</span>' : '') + rich(n.text) + '</p>';
      }).join('') : '<p class="muted-s">No notes on this verse.</p>') + '</div>';
      body += '<div class="sec"><h3>From the editorial log</h3>' + (ls.length ? ls.map(function (l) {
        return '<div class="logx"><b>' + esc(d.title + ' ' + l.ref) + ' · ' + esc(l.label) + '</b>' + rich(l.text) + '</div>';
      }).join('') + '<p class="muted-s">“Sol” is ChatGPT. The “fidelity brake” is Claude’s check against the ' + orig() + '.</p>' : '<p class="muted-s">' + (cur.book === 'philippians' ? 'Philippians was made with our earlier process, before the editorial log was kept in this form.' : 'No log entry for this verse.') + '</p>') + '</div>';
    } else if (mode === 'greek') {
      var heb = d.lang === 'hbo';
      $('sheet-kind').textContent = heb ? 'Westminster Leningrad Codex' : 'SBL Greek New Testament';
      body = '<p class="greek-big"' + origAttr() + '>' + esc(C.verses[v].gr) + '</p>' + (heb
        ? '<p class="attrib">Hebrew text of the Westminster Leningrad Codex (public domain), from the <a href="https://github.com/openscriptures/morphhb">Open Scriptures Hebrew Bible</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Where the written text (ketiv) differs from the traditional reading (qere), the reading is shown; the translator’s notes describe the important ones.' + (d.osis === 'Jonah' && (cur.ch === 1 && v === 17 || cur.ch === 2) ? ' Hebrew Bibles number this verse ' + (cur.ch === 1 ? '2:1' : '2:' + (v + 1)) + '.' : '') + '</p>'
        : '<p class="attrib">SBLGNT, © 2010 Society of Biblical Literature and Logos Bible Software, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Markers for manuscript differences are omitted; the translator’s notes describe the important ones.</p>') +
        '<label class="toggle-row"><span>Show the ' + orig() + ' under every verse</span><input type="checkbox" id="g-under"' + (S.greek ? ' checked' : '') + '></label>';
    }
    $('sheet-body').innerHTML = body;
    sheet.hidden = false; scrim.hidden = window.innerWidth > 760; app.classList.add('sheet-open'); requestAnimationFrame(placeBar);
    if (mode === 'suggest') wireSuggest();
    if (mode === 'greek') $('g-under').addEventListener('change', function () { S.greek = this.checked; S.greekSet = true; save('flt-reader', S); applySettings(); });
    if (mode === 'suggest' && window.innerWidth > 760) $('s-text').focus();
  }
  function chips(name, opts, val) {
    return opts.map(function (o) { return '<label><input type="radio" name="' + name + '" value="' + o[0] + '"' + (val === o[0] ? ' checked' : '') + '><span>' + o[1] + '</span></label>'; }).join('');
  }
  function closeSheet() { sheet.hidden = true; scrim.hidden = true; sheetMode = null; app.classList.remove('sheet-open'); requestAnimationFrame(placeBar); }
  $('sheet-x').addEventListener('click', closeSheet);
  scrim.addEventListener('click', closeSheet);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (!sheet.hidden) closeSheet(); else if (openNote) closeNote(); else if (active) deselect(); closePops(); } });

  function profileFromForm(f) {
    ['greek', 'teaches', 'familiarity'].forEach(function (k) { var x = f.querySelector('input[name="' + k + '"]:checked'); if (x) P[k] = x.value; });
    var em = $('s-email').value.trim(); P.email = em; save('flt-profile', P);
    if (P.greek === 'comfortable' && !S.greekSet) { S.greek = true; save('flt-reader', S); }
    if ((P.greek === 'comfortable' || P.teaches === 'yes') && !S.tnSet) { S.tn = true; save('flt-reader', S); }
  }
  function wireSuggest() {
    var f = $('sf'), msg = $('s-msg');
    f.querySelectorAll('.opt input[type=radio]').forEach(function (r) { r.addEventListener('change', function () { profileFromForm(f); }); });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = $('s-text').value.trim(), email = $('s-email').value.trim(), cat = f.querySelector('input[name="cat"]:checked');
      if (text.length < 3) { msg.textContent = 'Write a few words first.'; msg.className = 'msg err'; $('s-text').focus(); return; }
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = 'That email address doesn’t look right. You can also leave it blank.'; msg.className = 'msg err'; return; }
      profileFromForm(f);
      var v = active;
      $('s-send').disabled = true; msg.textContent = 'Sending…'; msg.className = 'msg';
      post({ kind: 'suggestion', suggestion: text, quote: quote, category: cat ? cat.value : '', email: email, website: $('s-hp').value }, v).then(function (j) {
        applySettings();
        $('sheet-body').innerHTML = '<div class="thanks"><p class="lbl" style="font:600 10.5px/1.4 var(--sans);letter-spacing:.18em;text-transform:uppercase;color:var(--accent)">Saved</p><h3>Thank you.</h3><p>Your suggestion for ' + esc(ref(v)) + ' was saved with the exact wording you read. The editor reads every one. When a verse changes because of reviews, it will be listed on the “What changed” page.</p><button type="button" id="t-more">Suggest another change here</button><button type="button" id="t-done">Keep reading</button></div>';
        $('t-more').onclick = function () { openSheet('suggest'); };
        $('t-done').onclick = function () { closeSheet(); deselect(); };
      }).catch(function (err) { msg.textContent = err.message; msg.className = 'msg err'; $('s-send').disabled = false; });
    });
  }
  function post(extra, v) {
    var body = Object.assign({
      book: cur.book, chapter: cur.ch, verse: v, verse_ref: osis(v), text_version: cur.data.textVersion,
      reading_greek: !!S.greek, greek: P.greek || '', teaches: P.teaches || '', familiarity: P.familiarity || ''
    }, extra);
    return fetch('/api/review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.ok) throw new Error(j.error || 'That didn’t go through. Please try again.'); return j; }); });
  }
  var stuckDone = {};
  function stuck() {
    var v = active, key = cur.book + cur.ch + ':' + v;
    if (stuckDone[key]) { toast('Already noted for ' + ref(v) + '.'); return; }
    post({ kind: 'stuck', quote: quote }, v).then(function () {
      stuckDone[key] = true;
      toast('Thanks. We noted that ' + ref(v) + ' was hard to follow.', 'Say why', function () { openSheet('suggest'); });
    }).catch(function (e) { toast(e.message); });
  }
  var toastT;
  function toast(msg, label, fn) {
    var t = $('toast'); t.innerHTML = esc(msg) + (label ? '<button type="button">' + esc(label) + '</button>' : '');
    if (label) t.querySelector('button').onclick = function () { t.hidden = true; fn(); };
    t.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { t.hidden = true; }, 5000);
  }


  // ---------- listen (read-aloud audio with follow-along highlight) ----------
  var AU = { el: new Audio(), track: null, here: null, keys: [], speaking: null, autoplay: false, quietUntil: 0, raf: 0 };
  AU.el.preload = 'none';
  var player = $('player'), plSeek = $('pl-seek'), audioCache = {};
  var RATES = [1, 1.25, 1.5, 0.8];
  if (RATES.indexOf(S.rate) < 0) S.rate = 1;

  function getAudio(id) {
    if (window.FLT_AUDIO && window.FLT_AUDIO[id]) return Promise.resolve(window.FLT_AUDIO[id]);
    if (audioCache[id]) return audioCache[id];
    audioCache[id] = new Promise(function (res) {
      var s = document.createElement('script'); s.src = '/assets/data/' + id + '-audio.js' + (window.FLT_BUILD ? '?v=' + window.FLT_BUILD : '');
      s.onload = function () { res(window.FLT_AUDIO && window.FLT_AUDIO[id] || null); };
      s.onerror = function () { res(null); }; document.head.appendChild(s);
    });
    return audioCache[id];
  }
  function fmt(t) { t = Math.max(0, Math.floor(t || 0)); return Math.floor(t / 60) + ':' + ('0' + t % 60).slice(-2); }
  function mins(t) { var m = Math.round(t / 60); return m < 1 ? '1 min' : m + ' min'; }

  function setupListen() {
    var book = cur.book, ch = cur.ch, btn = $('listen');
    AU.here = null; AU.speaking = null;
    getAudio(book).then(function (a) {
      if (cur.book !== book || cur.ch !== ch) return;
      var A = a && a[ch];
      if (!A) return;
      AU.here = { A: A, book: book, ch: ch };
      if (!bar.hidden) { bar.querySelector('.b-listen').hidden = false; syncOffsets(); }
      btn.hidden = false; btn.querySelector('small').textContent = mins(A.dur);
      btn.onclick = function () {
        if (!isThis()) { openPlayer(); loadTrack(A, book, ch); play(); }
        else if (AU.el.paused) { openPlayer(); play(); } else AU.el.pause();
      };
      if (AU.autoplay) { AU.autoplay = false; openPlayer(); loadTrack(A, book, ch); play(); }
      else if (!player.hidden && AU.el.paused) loadTrack(A, book, ch);
      ui(); tick();
    });
  }
  function keysOf(t) { return Object.keys(t).map(Number).sort(function (a, b) { return a - b; }); }
  function isThis() { return !!AU.track && AU.track.book === cur.book && AU.track.ch === cur.ch; }
  function loadTrack(A, book, ch) {
    if (AU.track && AU.track.src === A.src) return;
    AU.track = { src: A.src, t: A.t, dur: A.dur, book: book, ch: ch, title: cur.data.title };
    AU.keys = keysOf(A.t);
    AU.el.src = A.src; AU.el.preload = 'auto';
    AU.el.playbackRate = S.rate;
    setSpeaking(null);
    $('pl-where').textContent = cur.data.title + ' ' + ch;
    $('pl-dur').textContent = fmt(A.dur); $('pl-cur').textContent = '0:00'; plSeek.value = '0';
    media();
    ui();
  }
  function play() {
    if (!AU.track) return;
    AU.el.playbackRate = S.rate;
    var p = AU.el.play();
    if (p && p.catch) p.catch(function () { ui(); toast('Tap play to start listening.'); });
  }
  function openPlayer() { if (player.hidden) { player.hidden = false; app.classList.add('listening'); syncOffsets(); } }
  function closePlayer() {
    AU.el.pause(); player.hidden = true; app.classList.remove('listening'); setSpeaking(null); syncOffsets(); ui();
  }
  function syncOffsets() {
    var h = player.hidden ? 0 : player.offsetHeight + 10;
    app.style.setProperty('--pl-h', h + 'px');
    app.style.setProperty('--bar-h', bar.hidden ? '0px' : (bar.offsetHeight + 10) + 'px');
  }
  function verseAt(t) {
    var k = AU.keys, T = AU.track.t, v = null;
    for (var i = 0; i < k.length; i++) { if (T[k[i]] <= t + 0.04) v = k[i]; else break; }
    return v;
  }
  function setSpeaking(v) {
    if (AU.speaking === v) return;
    if (AU.speaking) { var o = $('v' + AU.speaking); o && o.classList.remove('speaking'); }
    AU.speaking = v;
    if (v && isThis()) {
      var el = $('v' + v); if (el) { el.classList.add('speaking'); follow(el); }
      if ('mediaSession' in navigator && cur.data) try { navigator.mediaSession.metadata.title = AU.track.title + ' ' + AU.track.ch + ':' + v; } catch (e) {}
    }
  }
  function follow(el) {
    if (Date.now() < AU.quietUntil || AU.el.paused) return;
    // keep the whole verse being read in the middle of the visible reading area
    var top = document.querySelector('.r-top'), r = el.getBoundingClientRect();
    var bandTop = (top ? top.offsetHeight : 60) + 12;
    var bandBottom = innerHeight - (player.hidden ? 0 : player.offsetHeight + 26) - (bar.hidden ? 0 : bar.offsetHeight + 10) - 12;
    var band = bandBottom - bandTop, y;
    if (r.height <= band * 0.92) y = scrollY + r.top - (bandTop + (band - r.height) / 2);
    else y = scrollY + r.top - bandTop - 8;   // taller than the screen: start of the verse at the top
    if (Math.abs(y - scrollY) > 6) scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
  }
  // pause auto-follow briefly when the reader scrolls on their own
  ['wheel', 'touchmove'].forEach(function (ev) { addEventListener(ev, function () { AU.quietUntil = Date.now() + 6000; }, { passive: true }); });
  addEventListener('keydown', function (e) { if (/^(Arrow|Page|Home|End)/.test(e.key)) AU.quietUntil = Date.now() + 6000; });

  function tick() {
    cancelAnimationFrame(AU.raf);
    if (!AU.track) return;
    var t = AU.el.currentTime, d = AU.el.duration || AU.track.dur;
    if (!seeking) plSeek.value = String(Math.round(1000 * t / d));
    $('pl-cur').textContent = fmt(t);
    setSpeaking(isThis() ? verseAt(t) : null);
    if (!AU.el.paused) AU.raf = requestAnimationFrame(tick);
  }
  function ui() {
    var playing = isThis() && !AU.el.paused;
    player.classList.toggle('playing', !AU.el.paused);
    $('pl-play').setAttribute('aria-label', AU.el.paused ? 'Play' : 'Pause');
    $('pl-rate').textContent = (S.rate === 1 ? '1' : String(S.rate)) + '×';
    var btn = $('listen');
    if (btn) {
      btn.classList.toggle('playing', playing);
      btn.querySelector('.lbl').textContent = playing ? 'Pause' : (isThis() && AU.el.currentTime > 0 ? 'Resume' : 'Listen');
    }
    if ('mediaSession' in navigator) try { navigator.mediaSession.playbackState = AU.el.paused ? 'paused' : 'playing'; } catch (e) {}
  }
  function media() {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: cur.data.title + ' ' + AU.track.ch, artist: 'Formed Life Translation', album: 'Draft ' + (cur.meta.version || 'v0.5') + ' · read aloud', artwork: [{ src: '/assets/img/cover-512.png', sizes: '512x512', type: 'image/png' }] });
      navigator.mediaSession.setActionHandler('play', play);
      navigator.mediaSession.setActionHandler('pause', function () { AU.el.pause(); });
      navigator.mediaSession.setActionHandler('previoustrack', function () { step(-1); });
      navigator.mediaSession.setActionHandler('nexttrack', function () { step(1); });
      navigator.mediaSession.setActionHandler('seekbackward', function () { AU.el.currentTime = Math.max(0, AU.el.currentTime - 10); });
      navigator.mediaSession.setActionHandler('seekforward', function () { AU.el.currentTime = Math.min(AU.el.duration || 1e9, AU.el.currentTime + 10); });
    } catch (e) {}
  }
  function step(dir) {
    if (!AU.track) return;
    var t = AU.el.currentTime, v = verseAt(t), k = AU.keys, T = AU.track.t, i = v ? k.indexOf(v) : -1;
    var target;
    if (dir < 0) target = (v && t - T[v] > 1.5) ? T[v] : (i > 0 ? T[k[i - 1]] : 0);
    else target = i + 1 < k.length ? T[k[i + 1]] : null;
    if (target == null) return;
    AU.quietUntil = 0; AU.el.currentTime = target; tick();
  }
  function listenFrom(v) {
    if (!AU.here) return;
    if (!isThis()) loadTrack(AU.here.A, AU.here.book, AU.here.ch);
    openPlayer();
    var go = function () { AU.el.currentTime = AU.track.t[v]; AU.quietUntil = 0; play(); };
    if (AU.el.readyState >= 1) go(); else { AU.el.addEventListener('loadedmetadata', go, { once: true }); AU.el.load(); }
    deselect(); closeSheet();
  }
  var seeking = false;
  plSeek.addEventListener('input', function () {
    seeking = true; var d = AU.el.duration || (AU.track && AU.track.dur) || 0;
    $('pl-cur').textContent = fmt(d * plSeek.value / 1000);
  });
  plSeek.addEventListener('change', function () {
    var d = AU.el.duration || (AU.track && AU.track.dur) || 0;
    AU.el.currentTime = d * plSeek.value / 1000; seeking = false; AU.quietUntil = 0; tick();
  });
  $('pl-play').addEventListener('click', function () { if (AU.el.paused) play(); else AU.el.pause(); });
  $('pl-back').addEventListener('click', function () { step(-1); });
  $('pl-fwd').addEventListener('click', function () { step(1); });
  $('pl-x').addEventListener('click', closePlayer);
  $('pl-rate').addEventListener('click', function () {
    S.rate = RATES[(RATES.indexOf(S.rate) + 1) % RATES.length]; save('flt-reader', S);
    AU.el.playbackRate = S.rate; ui();
  });
  $('pl-where').addEventListener('click', function () {
    if (AU.track && !isThis()) location.hash = AU.track.book + '/' + AU.track.ch;
    else if (AU.speaking) { var el = $('v' + AU.speaking); el && el.scrollIntoView({ block: 'center', behavior: 'smooth' }); AU.quietUntil = 0; }
  });
  AU.el.addEventListener('play', function () { ui(); tick(); });
  AU.el.addEventListener('pause', function () { ui(); tick(); });
  AU.el.addEventListener('seeked', tick);
  AU.el.addEventListener('ended', function () {
    setSpeaking(null); ui();
    var b = CAT.filter(function (x) { return x.id === AU.track.book; })[0], i = b ? b.open.indexOf(AU.track.ch) : -1;
    if (b && i >= 0 && i + 1 < b.open.length) {
      AU.autoplay = true; toast('Continuing with ' + b.title + ' ' + b.open[i + 1] + '…');
      location.hash = b.id + '/' + b.open[i + 1];
    } else if (b) { toast('That’s the end of ' + b.title + '.'); }
  });
  AU.el.addEventListener('error', function () { if (!player.hidden) toast('The audio couldn’t be loaded. Please check your connection.'); ui(); });
  addEventListener('resize', syncOffsets);

  addEventListener('resize', placeBar);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeBar);
  applySettings();
  route();
})();
