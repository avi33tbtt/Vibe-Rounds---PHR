const express = require('express');
const { joinRoutes } = require('./auth/join');
const { emrClient } = require('./emr/client');

function createApp({ pool, env = process.env } = {}) {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/health', async (_req, res) => {
    let db = 'not configured';
    if (pool) db = await pool.query('select 1').then(() => 'up', () => 'down');
    res.status(db === 'down' ? 503 : 200).json({ status: db === 'down' ? 'failing' : 'ok', db });
  });

  if (pool) app.use('/api/join', joinRoutes(pool, emrClient(env.EMR_URL), env));
  else app.use('/api/join', (_req, res) => res.status(503).json({ error: 'database not configured' }));

  // never send database details to the client
  app.use((err, _req, res, _next) => {
    if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: err.message });
    console.error(err.message);
    res.status(500).json({ error: 'server error' });
  });

  return app;
}

module.exports = { createApp };
