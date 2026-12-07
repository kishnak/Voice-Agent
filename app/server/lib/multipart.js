// server/lib/multipart.js
// Tiny multipart/form-data parser (single file field) using only Node built-ins,
// so the KB uploader works without the `multer` package. For heavy production
// use, swap this Express middleware for multer (already declared in package.json).
export function singleFile(fieldName = 'file', { maxBytes = 5 * 1024 * 1024 } = {}) {
  return function (req, res, next) {
    const ctype = req.headers['content-type'] || '';
    if (!ctype.startsWith('multipart/form-data')) return next();
    const m = ctype.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
    if (!m) return res.status(400).json({ error: 'Missing multipart boundary' });
    const boundary = `--${m[1] || m[2]}`;

    const chunks = [];
    let size = 0;
    let tooBig = false;
    req.on('data', (c) => {
      size += c.length;
      if (size > maxBytes) tooBig = true;
      else chunks.push(c);
    });
    req.on('error', next);
    req.on('end', () => {
      if (tooBig) return res.status(413).json({ error: 'File too large' });
      try {
        const buf = Buffer.concat(chunks);
        const parts = splitBuffer(buf, Buffer.from(`\r\n${boundary}`));
        // First split leaves a leading boundary on part[0]; normalise by scanning all.
        for (const part of [buf, ...parts]) {
          const headerEnd = part.indexOf('\r\n\r\n');
          if (headerEnd === -1) continue;
          const header = part.slice(0, headerEnd).toString('utf8');
          const disp = header.match(/name="([^"]+)"/i);
          if (!disp || disp[1] !== fieldName) continue;
          if (!/filename="/i.test(header)) continue;
          const filename = (header.match(/filename="([^"]*)"/i) || [])[1] || 'upload.txt';
          const typeMatch = header.match(/content-type:\s*([^\r\n]+)/i);
          let body = part.slice(headerEnd + 4);
          // trim trailing CRLF + possible closing boundary remnants
          const tail = body.indexOf(Buffer.from(`\r\n${boundary}`));
          if (tail !== -1) body = body.slice(0, tail);
          body = stripTrailingBoundary(body, boundary);
          req.file = { originalname: filename, mimetype: (typeMatch?.[1] || 'application/octet-stream').trim(), buffer: body, size: body.length };
          return next();
        }
        next();
      } catch (err) {
        next(err);
      }
    });
  };
}

function splitBuffer(buf, sep) {
  const out = [];
  let start = 0;
  let idx;
  while ((idx = buf.indexOf(sep, start)) !== -1) {
    out.push(buf.slice(start, idx));
    start = idx + sep.length;
  }
  out.push(buf.slice(start));
  return out;
}

function stripTrailingBoundary(body, boundary) {
  let end = body.length;
  const closing = Buffer.from(`${boundary}--`);
  const plain = Buffer.from(boundary);
  const ci = body.indexOf(closing);
  if (ci !== -1) end = Math.min(end, ci);
  const pi = body.indexOf(plain);
  if (pi !== -1) end = Math.min(end, pi);
  let sliced = body.slice(0, end);
  while (sliced.length && (sliced[sliced.length - 1] === 0x0a || sliced[sliced.length - 1] === 0x0d)) {
    sliced = sliced.slice(0, -1);
  }
  return sliced;
}
