export default {
  async fetch(_request, env) {
    return new Response(
      JSON.stringify({
        ok: true,
        worker: 'kishnaxai-cron-watchdog',
        pipelineConfigured: Boolean(env.PIPELINE_URL),
        apiKeepAliveEnabled: env.PING_API === 'true',
      }),
      { headers: { 'content-type': 'application/json' } }
    );
  },

  async scheduled(event, env, ctx) {
    const pipelineBase = String(env.PIPELINE_URL || '').replace(/\/+$/, '');
    const apiBase = String(env.API_URL || '').replace(/\/+$/, '');

    const tasks = [];

    if (pipelineBase) {
      tasks.push(
        fetch(`${pipelineBase}/health`, { method: 'GET' }).then(async (r) => ({
          target: 'pipeline-health',
          status: r.status,
        }))
      );
    }

    if (env.PING_API === 'true' && apiBase) {
      tasks.push(
        fetch(`${apiBase}/api/health`, { method: 'GET' }).then(async (r) => ({
          target: 'api-health',
          status: r.status,
        }))
      );
    }

    // Daily 02:00 AM IST (20:30 UTC) DPDP audio & PII retention purge
    if (event.cron === '30 20 * * *' && pipelineBase && env.INTERNAL_API_SECRET) {
      tasks.push(
        fetch(`${pipelineBase}/retention/purge`, {
          method: 'POST',
          headers: { 'X-Internal-Secret': env.INTERNAL_API_SECRET },
        }).then(async (r) => ({
          target: 'retention-purge',
          status: r.status,
        }))
      );
    }

    ctx.waitUntil(
      Promise.allSettled(tasks).then((results) => {
        console.log('[cron]', event.cron, JSON.stringify(results));
      })
    );
  },
};
