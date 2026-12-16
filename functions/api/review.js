// POST /api/review — stores a structured review in Cloudflare D1 (binding: DB).
const ROLES = ['Scholar', 'Pastor/Teacher', 'Everyday Reader'];
const CATEGORIES = ['Exegetical', 'English Flow', 'Vocabulary'];
const VERSE_REF = /^[1-3]?[A-Za-z]{2,6} \d{1,3}:\d{1,3}$/;
const TEXT_VERSION = /^[a-z0-9-]{2,40}-v\d+\.\d+(\.\d+)?$/;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

async function sha256(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ ok: false, error: 'Review storage is not connected yet.' }, 503);
  const ct = request.headers.get('Content-Type') || '';
  if (!ct.includes('application/json')) return json({ ok: false, error: 'Expected JSON.' }, 415);
  if (Number(request.headers.get('Content-Length') || 0) > 20000) return json({ ok: false, error: 'Review is too long.' }, 413);

  let b;
  try { b = await request.json(); } catch { return json({ ok: false, error: 'Invalid request.' }, 400); }

  // Honeypot: bots fill hidden fields. Pretend success, store nothing.
  if (b.website) return json({ ok: true, id: 0, text_version: String(b.text_version || '') });

  const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const role = str(b.role, 40), category = str(b.category, 40);
  const suggestion = str(b.suggestion, 5000), email = str(b.email, 254);
  const verse_ref = str(b.verse_ref, 20), text_version = str(b.text_version, 50);
  const book = str(b.book, 30), edition_level = str(b.edition_level, 60);
  const reading_mode = b.reading_mode === 'scholar' ? 'scholar' : 'clean';
  const chapter = Number.isInteger(b.chapter) ? b.chapter : null;
  const verse = Number.isInteger(b.verse) ? b.verse : null;

  if (!ROLES.includes(role)) return json({ ok: false, error: 'Choose your role.' }, 400);
  if (!CATEGORIES.includes(category)) return json({ ok: false, error: 'Choose a category.' }, 400);
  if (suggestion.length < 5) return json({ ok: false, error: 'Write a short suggestion first.' }, 400);
  if (!VERSE_REF.test(verse_ref)) return json({ ok: false, error: 'Unknown verse.' }, 400);
  if (!TEXT_VERSION.test(text_version)) return json({ ok: false, error: 'Unknown draft version.' }, 400);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, error: 'That email address doesn’t look right.' }, 400);

  const ip = request.headers.get('CF-Connecting-IP') || '';
  const ip_hash = ip ? (await sha256('formed.bible|' + ip)).slice(0, 32) : null;

  if (ip_hash) {
    const recent = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM reviews WHERE ip_hash = ?1 AND created_at > strftime('%Y-%m-%dT%H:%M:%fZ','now','-1 hour')"
    ).bind(ip_hash).first();
    if (recent && recent.n >= 30) return json({ ok: false, error: 'Thank you for all the reviews! Please wait a little before sending more.' }, 429);
  }

  const country = (request.cf && request.cf.country) || null;
  const ua = str(request.headers.get('User-Agent') || '', 300);

  const r = await env.DB.prepare(
    `INSERT INTO reviews (book, chapter, verse, verse_ref, text_version, edition_level, reading_mode, role, category, suggestion, email, country, ip_hash, user_agent)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)`
  ).bind(book, chapter, verse, verse_ref, text_version, edition_level, reading_mode, role, category, suggestion, email || null, country, ip_hash, ua).run();

  return json({ ok: true, id: r.meta.last_row_id, verse_ref, text_version });
}

export async function onRequest({ request }) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { Allow: 'POST' } });
  return json({ ok: false, error: 'Use POST.' }, 405);
}
