// Sign-in with a session cookie. The patient comes from the session only, never from the request.
const express = require('express');
const crypto = require('node:crypto');
const { hashPassword, checkPassword } = require('./password');
const { seal } = require('./crypt');

const COOKIE = 'phr_session';
const HOURS = 12;
const IDLE_MINUTES = 30;
const digest = (token) => crypto.createHash('sha256').update(token).digest('hex');
const readToken = (req) => new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]+)`).exec(req.headers.cookie || '')?.[1];
const audit = (db, patientId, action) => db.query('insert into audit_log (patient_id, action) values ($1, $2)', [patientId, action]);

function requirePatient(pool) {
  return async (req, res, next) => {
    const token = readToken(req);
    const found = token && (await pool.query(
      `update session set last_seen = now() where token_hash = $1 and expires_at > now()
         and last_seen > now() - make_interval(mins => $2) returning patient_id`,
      [digest(token), IDLE_MINUTES]
    )).rows[0];
    if (!found) return res.status(401).json({ error: 'Sign in first.' });
    req.patientId = found.patient_id;
    next();
  };
}

// the clinic token lasts hours, so each sign-in asks for a new one; signing in still works without the clinic
async function refreshLink(pool, emr, env, patientId, body) {
  try {
    const { token, expiresInSeconds } = await emr.login(body);
    await pool.query(
      `insert into emr_link (patient_id, token, expires_at) values ($1, $2, now() + make_interval(secs => $3))
       on conflict (patient_id) do update set token = excluded.token, expires_at = excluded.expires_at`,
      [patientId, seal(token, env), expiresInSeconds]
    );
  } catch (err) {
    console.error('clinic sign-in:', err.message);
  }
}

function sessionRoutes(pool, emr, env) {
  const router = express.Router();
  // used for unknown names, so they take as long as a wrong password
  const dummy = hashPassword(crypto.randomBytes(16).toString('hex'));
  const cookie = { httpOnly: true, sameSite: 'strict', secure: env.PHR_SECURE_COOKIE === 'on', path: '/api' };
  const signedIn = requirePatient(pool);

  router.post('/login', express.json({ limit: '2kb' }), async (req, res) => {
    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase().slice(0, 40) : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!username || !password || password.length > 200) return res.status(400).json({ error: 'Send a user name and password.' });
    const account = (await pool.query(
      'select patient_id, password_hash, locked_until > now() as locked from account where username = $1', [username]
    )).rows[0];
    const right = await checkPassword(password, account ? account.password_hash : await dummy);
    if (!account || account.locked || !right) {
      if (account && !account.locked) {
        await pool.query(
          `update account set locked_until = case when failed_count + 1 >= 5 then now() + interval '15 minutes' end,
             failed_count = case when failed_count + 1 >= 5 then 0 else failed_count + 1 end where patient_id = $1`,
          [account.patient_id]
        );
        await audit(pool, account.patient_id, 'login.failed');
      }
      return res.status(401).json({ error: 'Sign-in failed.' });
    }
    const id = account.patient_id;
    const token = crypto.randomBytes(32).toString('base64url');
    await pool.query('update account set failed_count = 0, locked_until = null where patient_id = $1', [id]);
    await pool.query('delete from session where expires_at <= now()');
    await pool.query('insert into session (token_hash, patient_id, expires_at) values ($1, $2, now() + make_interval(hours => $3))',
      [digest(token), id, HOURS]);
    await refreshLink(pool, emr, env, id, { username, password });
    await audit(pool, id, 'login');
    res.cookie(COOKIE, token, { ...cookie, maxAge: HOURS * 3600000 }).json({ username });
  });

  router.get('/me', signedIn, async (req, res) => {
    res.json((await pool.query('select username from account where patient_id = $1', [req.patientId])).rows[0]);
  });

  router.post('/logout', signedIn, async (req, res) => {
    await pool.query('delete from session where token_hash = $1', [digest(readToken(req))]);
    await audit(pool, req.patientId, 'logout');
    res.clearCookie(COOKIE, cookie).status(204).end();
  });

  return router;
}

module.exports = { sessionRoutes, requirePatient, audit };
