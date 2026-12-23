// Join with the clinic's one-time invite: the EMR spends the code, then the PHR makes its own account.
const express = require('express');
const crypto = require('node:crypto');
const { hashPassword } = require('./password');
const { seal } = require('./crypt');

const bad = (message, status = 400) => Object.assign(new Error(message), { status });
const TAKEN = 'That user name is taken.';

function joinRoutes(pool, emr, env) {
  const router = express.Router();
  router.post('/', express.json({ limit: '2kb' }), async (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!code || code.length > 200) throw bad('Enter the invite code from the clinic.');
    if (!/^[a-z0-9._-]{3,40}$/.test(username)) throw bad('A user name is 3 to 40 letters, digits, dot, dash or underscore.');
    if (password.length < 10 || password.length > 200) throw bad('A password has 10 to 200 characters.');
    // everything that can fail here is checked first, so the invite is not spent for nothing
    seal('check', env);
    if ((await pool.query('select 1 from account where username = $1', [username])).rowCount) throw bad(TAKEN, 409);
    const hash = await hashPassword(password);
    const { token, expiresInSeconds } = await emr.join({ code, username, password });

    const id = crypto.randomUUID();
    const client = await pool.connect();
    try {
      await client.query('begin');
      await client.query('insert into account (patient_id, username, password_hash) values ($1, $2, $3)', [id, username, hash]);
      await client.query('insert into emr_link (patient_id, token, expires_at) values ($1, $2, now() + make_interval(secs => $3))',
        [id, seal(token, env), expiresInSeconds]);
      await client.query("insert into audit_log (patient_id, action) values ($1, 'join')", [id]);
      await client.query('commit');
    } catch (err) {
      await client.query('rollback');
      if (err.code === '23505') throw bad(TAKEN, 409);
      throw err;
    } finally {
      client.release();
    }
    res.status(201).json({ joined: true });
  });
  return router;
}

module.exports = { joinRoutes };
