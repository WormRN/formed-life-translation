// Private-preview gate. While PREVIEW_KEY is set (it must be, or everything stays locked),
// only browsers that have opened a ?preview=<key> link can see the site or post reviews.
// Everyone else gets a plain "not open yet" page. Nothing is indexed.
const COOKIE = 'flt_preview';

const HOLDING = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>formed.bible</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0E231C;color:#F3EBDA;font:18px/1.6 Georgia,serif;text-align:center}
b{color:#D9B46C;font-weight:400}p{color:#CFC6B2;font:14px/1.6 system-ui,sans-serif;margin:.4em 0 0}</style></head>
<body><div><div style="font-size:30px">formed<b>.</b>bible</div><p>Not open yet.</p></div></body></html>`;

function cookieValue(request) {
  const m = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)flt_preview=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}

function same(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function noindex(res) {
  const r = new Response(res.body, res);
  r.headers.set('X-Robots-Tag', 'noindex, nofollow');
  r.headers.set('Cache-Control', 'private, no-store');
  return r;
}

// Audio needs byte-range answers (206); Safari on iPhone will not play or seek without them.
async function withRanges(request, res) {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/assets/audio/') || res.status !== 200) return res;
  const range = request.headers.get('Range');
  const buf = await res.arrayBuffer();
  const size = buf.byteLength;
  const h = new Headers(res.headers);
  h.set('Accept-Ranges', 'bytes');
  h.set('Content-Type', 'audio/mpeg');
  h.set('X-Robots-Tag', 'noindex, nofollow');
  h.set('Cache-Control', 'private, max-age=86400');
  h.delete('Content-Encoding');
  const m = range && /^bytes=(\d*)-(\d*)$/.exec(range.trim());
  if (!m || (m[1] === '' && m[2] === '')) { h.set('Content-Length', String(size)); return new Response(buf, { status: 200, headers: h }); }
  let start, end;
  if (m[1] === '') { start = Math.max(0, size - Number(m[2])); end = size - 1; }
  else { start = Number(m[1]); end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1); }
  if (start >= size || start > end) {
    h.set('Content-Range', `bytes */${size}`);
    return new Response(null, { status: 416, headers: h });
  }
  h.set('Content-Range', `bytes ${start}-${end}/${size}`);
  h.set('Content-Length', String(end - start + 1));
  return new Response(buf.slice(start, end + 1), { status: 206, headers: h });
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const key = env.PREVIEW_KEY || '';
  const url = new URL(request.url);

  if (url.pathname === '/robots.txt') {
    return new Response('User-agent: *\nDisallow: /\n', { headers: { 'Content-Type': 'text/plain' } });
  }

  // Opening a preview link sets the cookie, then reloads the clean URL.
  const given = url.searchParams.get('preview');
  if (given !== null) {
    url.searchParams.delete('preview');
    if (key && same(given, key)) {
      return new Response(null, {
        status: 302,
        headers: {
          Location: url.pathname + url.search + url.hash,
          'Set-Cookie': `${COOKIE}=${encodeURIComponent(key)}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax`,
          'Cache-Control': 'no-store',
          'X-Robots-Tag': 'noindex, nofollow',
        },
      });
    }
  }

  if (key && same(cookieValue(request), key)) {
    if (url.pathname.startsWith('/assets/audio/')) {
      // ask the asset server for the whole file, then answer the range ourselves
      const plain = new Request(request.url, { method: 'GET', headers: { 'Accept-Encoding': 'identity' } });
      return withRanges(request, await next(plain));
    }
    return noindex(await next());
  }

  if (url.pathname.startsWith('/api/')) {
    return new Response(JSON.stringify({ ok: false, error: 'Not open yet.' }), {
      status: 403, headers: { 'Content-Type': 'application/json', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' },
    });
  }
  return new Response(HOLDING, {
    status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex, nofollow', 'Cache-Control': 'no-store' },
  });
}
