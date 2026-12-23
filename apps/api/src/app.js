const express = require('express');

function createApp({ pool } = {}) {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/health', async (_req, res) => {
    let db = 'not configured';
    if (pool) db = await pool.query('select 1').then(() => 'up', () => 'down');
    res.status(db === 'down' ? 503 : 200).json({ status: db === 'down' ? 'failing' : 'ok', db });
  });

  // never send database details to the client
  app.use((err, _req, res, _next) => {
    if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: err.message });
    console.error(err.message);
    res.status(500).json({ error: 'server error' });
  });

  return app;
}

module.exports = { createApp };
