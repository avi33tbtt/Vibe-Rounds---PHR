const express = require('express');
const { joinRoutes } = require('./auth/join');
const { sessionRoutes, requirePatient } = require('./auth/session');
const { taskRoutes } = require('./tasks');
const { entryRoutes } = require('./entries');
const { historyRoutes } = require('./history');
const { exportRoutes } = require('./export');
const { noticeRoutes, requireNotice } = require('./notice');
const { recordRoutes } = require('./records');
const { emrClient } = require('./emr/client');

function createApp({ pool, env = process.env } = {}) {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/health', async (_req, res) => {
    let db = 'not configured';
    if (pool) db = await pool.query('select 1').then(() => 'up', () => 'down');
    res.status(db === 'down' ? 503 : 200).json({ status: db === 'down' ? 'failing' : 'ok', db });
  });

  if (pool) {
    const emr = emrClient(env.EMR_URL);
    app.use('/api/join', joinRoutes(pool, emr, env));
    app.use('/api/auth', sessionRoutes(pool, emr, env));
    app.use('/api/records', requirePatient(pool), recordRoutes(pool));
    app.use('/api/history', requirePatient(pool), historyRoutes(pool, emr, env));
    app.use('/api/export', requirePatient(pool), exportRoutes(pool, emr, env));
    app.use('/api/notice', requirePatient(pool), noticeRoutes(pool));
    // everything to do with entering values sits behind the notice
    app.use(['/api/tasks', '/api/entries'], requirePatient(pool), requireNotice(pool));
    app.use('/api/tasks', taskRoutes(pool, emr, env));
    app.use('/api/entries', entryRoutes(pool, emr, env));
  } else {
    app.use(['/api/join', '/api/auth', '/api/records', '/api/history', '/api/export', '/api/notice', '/api/tasks', '/api/entries'], (_req, res) => res.status(503).json({ error: 'database not configured' }));
  }

  // never send database details to the client
  app.use((err, _req, res, _next) => {
    if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: err.message });
    console.error(err.message);
    res.status(500).json({ error: 'server error' });
  });

  return app;
}

module.exports = { createApp };
