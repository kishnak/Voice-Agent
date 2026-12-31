// server/middleware/errorHandler.js
export function notFound(req, res) {
  res.status(404).json({ error: `Not found: ${req.method} ${req.path}` });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if(!err.status) console.error('[error] request failed',req.method);
  res.status(err.status || 500).json({ error: err.status && err.status < 500 ? err.message : 'Request unverified. Refresh before retrying.' });
}
