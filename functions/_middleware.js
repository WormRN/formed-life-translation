// formed.bible is public as of December 22, 2026. The private-preview gate has been removed.
// This middleware now only answers byte-range requests for the chapter audio.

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
  h.set('Cache-Control', 'public, max-age=86400');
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
  const { request, next } = context;
  const url = new URL(request.url);

  // Old preview links still work: drop the key and show the clean URL.
  if (url.searchParams.has('preview')) {
    url.searchParams.delete('preview');
    return new Response(null, { status: 301, headers: { Location: url.pathname + url.search + url.hash } });
  }

  if (url.pathname.startsWith('/assets/audio/')) {
    // ask the asset server for the whole file, then answer the range ourselves
    const plain = new Request(request.url, { method: 'GET', headers: { 'Accept-Encoding': 'identity' } });
    return withRanges(request, await next(plain));
  }
  return next();
}
