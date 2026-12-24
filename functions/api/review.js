// POST /api/review — saves a suggestion, an "I got stuck here" tap, or a general note to D1 (binding: DB).
const KINDS = ['suggestion', 'stuck', 'general'];
const CATEGORIES = ['', 'Meaning', 'How it sounds', 'A word choice'];
const GREEK = ['', 'none', 'little', 'comfortable'];
const TEACHES = ['', 'yes', 'no'];
const FAMILIARITY = ['', 'new', 'somewhat', 'well'];
const VERSE_REF = /^[1-3]?[A-Za-z]{2,6} \d{1,3}:\d{1,3}$/;
const TEXT_VERSION = /^[a-z0-9-]{2,40}-v\d+\.\d+(\.\d+)?$/;
const OT_BOOKS = ['ruth', 'jonah']; // Old Testament books: the background question asks about Hebrew
const LIMIT_PER_HOUR = { suggestion: 40, stuck: 120, general: 10 };

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

async function sha256(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function onRequestPost({ request, env, waitUntil }) {
  if (!env.DB) return json({ ok: false, error: 'Review storage is not connected yet.' }, 503);
  if (!(request.headers.get('Content-Type') || '').includes('application/json')) return json({ ok: false, error: 'Expected JSON.' }, 415);
  if (Number(request.headers.get('Content-Length') || 0) > 24000) return json({ ok: false, error: 'That is too long to send.' }, 413);

  let b;
  try { b = await request.json(); } catch { return json({ ok: false, error: 'Invalid request.' }, 400); }
  if (b.website) return json({ ok: true, id: 0 }); // honeypot

  const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const kind = str(b.kind, 20) || 'suggestion';
  if (!KINDS.includes(kind)) return json({ ok: false, error: 'Unknown request.' }, 400);

  const suggestion = str(b.suggestion, 5000);
  const quote = str(b.quote, 400);
  const email = str(b.email, 254);
  const category = str(b.category, 30);
  const greek = str(b.greek, 20), teaches = str(b.teaches, 10), familiarity = str(b.familiarity, 20);
  const book = str(b.book, 30), verse_ref = str(b.verse_ref, 20), text_version = str(b.text_version, 50);
  const chapter = Number.isInteger(b.chapter) ? b.chapter : null;
  const verse = Number.isInteger(b.verse) ? b.verse : null;

  if (kind === 'general') {
    if (suggestion.length < 5) return json({ ok: false, error: 'Write a short note first.' }, 400);
  } else {
    if (!VERSE_REF.test(verse_ref)) return json({ ok: false, error: 'Unknown verse.' }, 400);
    if (!TEXT_VERSION.test(text_version)) return json({ ok: false, error: 'Unknown draft version.' }, 400);
    if (kind === 'suggestion' && suggestion.length < 3) return json({ ok: false, error: 'Write a few words first.' }, 400);
  }
  if (!CATEGORIES.includes(category) || !GREEK.includes(greek) || !TEACHES.includes(teaches) || !FAMILIARITY.includes(familiarity))
    return json({ ok: false, error: 'Invalid choice.' }, 400);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ ok: false, error: 'That email address doesn’t look right.' }, 400);

  const ip = request.headers.get('CF-Connecting-IP') || '';
  const ip_hash = ip ? (await sha256('formed.bible|' + ip)).slice(0, 32) : null;
  if (ip_hash) {
    const recent = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM reviews WHERE ip_hash = ?1 AND kind = ?2 AND created_at > strftime('%Y-%m-%dT%H:%M:%fZ','now','-1 hour')"
    ).bind(ip_hash, kind).first();
    if (recent && recent.n >= LIMIT_PER_HOUR[kind]) return json({ ok: false, error: 'Thank you for all your help! Please wait a little before sending more.' }, 429);
  }

  const r = await env.DB.prepare(
    `INSERT INTO reviews (kind, book, chapter, verse, verse_ref, text_version, quote, suggestion, category,
       greek, teaches, familiarity, reading_greek, email, country, ip_hash, user_agent)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17)`
  ).bind(
    kind, book || null, chapter, verse, kind === 'general' ? 'General' : verse_ref, kind === 'general' ? 'site' : text_version,
    quote || null, suggestion || null, category || null, greek || null, teaches || null, familiarity || null,
    b.reading_greek ? 1 : 0, email || null, (request.cf && request.cf.country) || null, ip_hash,
    str(request.headers.get('User-Agent') || '', 300)
  ).run();

  // Email the editor about suggestions and general notes ("I got stuck" taps are only stored).
  if (env.NOTIFY && kind !== 'stuck') {
    const id = r.meta.last_row_id;
    const label = { greek: { none: 'No', little: 'A little', comfortable: 'Comfortably' },
                    teaches: { yes: 'Yes', no: 'No' }, familiarity: { new: 'New to it', somewhat: 'Somewhat', well: 'Well' } };
    const link = kind === 'general' ? 'https://formed.bible/get-involved/#contact'
      : `https://formed.bible/read/#${book}/${chapter}/${verse}`;
    const lines = [
      kind === 'general' ? 'A general note from the Contact the editor form.' : `A suggestion on ${verse_ref} (${text_version}).`,
      '',
      quote ? `Words highlighted: "${quote}"` : null,
      category ? `About: ${category}` : null,
      quote || category ? '' : null,
      suggestion,
      '',
      `Reads ${OT_BOOKS.includes(book) ? 'Hebrew' : 'Greek'}: ${label.greek[greek] || 'Not answered'}`,
      `Teaches or preaches: ${label.teaches[teaches] || 'Not answered'}`,
      `Knows the Bible: ${label.familiarity[familiarity] || 'Not answered'}`,
      email ? `Email: ${email} (reply to this message to answer them)` : 'No email given, so no reply is possible.',
      '',
      kind === 'general' ? '' : `Open the verse: ${link}`,
      `Note #${id}, saved in the review database.`,
    ].filter(x => x !== null);
    const subject = kind === 'general'
      ? `General note: ${suggestion.slice(0, 60)}${suggestion.length > 60 ? '…' : ''}`
      : `Suggestion on ${verse_ref}: ${suggestion.slice(0, 50)}${suggestion.length > 50 ? '…' : ''}`;
    const send = env.NOTIFY.fetch('https://flt-notify/send', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject, text: lines.join('\n'), replyTo: email || undefined }),
    }).catch(() => {});
    if (waitUntil) waitUntil(send); else await send;
  }

  return json({ ok: true, id: r.meta.last_row_id, verse_ref, text_version });
}

export async function onRequest({ request }) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { Allow: 'POST' } });
  return json({ ok: false, error: 'Use POST.' }, 405);
}
