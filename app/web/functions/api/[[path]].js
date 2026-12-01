/**
 * Cloudflare Pages Catch-All API Proxy (`/api/*` -> `API_ORIGIN/api/*`).
 * Keeps frontend requests same-origin on https://voice.kishnaxai.in with zero CORS overhead
 * and lets us swap backend providers (Render / Koyeb / Oracle / AWS Mumbai) without rebuilding Vite.
 */
export async function onRequest(context) {
  const { request, env, params } = context;

  const origin = (env.API_ORIGIN || '').trim().replace(/\/+$/, '');
  if (!origin) {
    return new Response(
      JSON.stringify({
        error: 'Backend API_ORIGIN is not configured in Cloudflare Pages Environment Variables.',
      }),
      { status: 503, headers: { 'content-type': 'application/json' } }
    );
  }

  const reqUrl = new URL(request.url);
  const pathSegments = Array.isArray(params.path) ? params.path : params.path ? [params.path] : [];
  const subPath = pathSegments.join('/');
  const targetUrl = `${origin}/api/${subPath}${reqUrl.search}`;

  const headers = new Headers(request.headers);
  headers.delete('host');
  const clientIp = request.headers.get('cf-connecting-ip');
  if (clientIp) {
    headers.set('x-client-ip', clientIp);
  }

  const method = request.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';

  try {
    const upstream = await fetch(targetUrl, {
      method,
      headers,
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
    });

    const resHeaders = new Headers(upstream.headers);
    resHeaders.set('cache-control', 'no-store');
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: resHeaders,
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: 'Upstream Express API unreachable (cold-starting or offline). Retry in a few seconds.',
        details: err?.message || 'fetch failed',
      }),
      { status: 502, headers: { 'content-type': 'application/json' } }
    );
  }
}
