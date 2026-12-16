(function () {
  var f = document.getElementById('general-form'); if (!f) return;
  var st = document.getElementById('g-status'), btn = document.getElementById('g-send');
  function say(m, k) { st.textContent = m; st.className = 'status' + (k ? ' ' + k : ''); }
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    var fd = new FormData(f), text = (fd.get('suggestion') || '').trim(), email = (fd.get('email') || '').trim();
    if (text.length < 5) { say('Write a short note first.', 'err'); return; }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say('That email address doesn’t look right. You can also leave it blank.', 'err'); return; }
    var prof = {}; try { prof = JSON.parse(localStorage.getItem('flt-profile') || '{}'); } catch (x) {}
    btn.disabled = true; say('Sending…');
    fetch('/api/review', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      kind: 'general', verse_ref: 'General', text_version: 'site', suggestion: text, email: email, website: fd.get('website') || '',
      greek: prof.greek || '', teaches: prof.teaches || '', familiarity: prof.familiarity || '' }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || !j.ok) throw new Error(j.error || 'That didn’t go through. Please try again.'); }); })
      .then(function () { f.reset(); say('Thank you. Your note was sent.', 'ok'); })
      .catch(function (err) { say(err.message, 'err'); })
      .then(function () { btn.disabled = false; });
  });
})();
