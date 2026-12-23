// The PHR and a fake EMR on throwaway ports, with a patient who has joined and signed in.
const { testDb } = require('./test-db');
const { createApp } = require('../src/app');
const { fakeEmr } = require('../../../tools/fake-emr');

const listen = async (t, app) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}`;
};

async function setup(t, emrOptions) {
  const pool = await testDb(t);
  const emr = fakeEmr(emrOptions);
  const env = { EMR_URL: await listen(t, emr), PHR_DATA_KEY: Buffer.alloc(32, 3).toString('base64') };
  const root = `${await listen(t, createApp({ pool, env }))}/api`;
  const call = async (path, body, cookie = '') => {
    const res = await fetch(root + path, {
      headers: { cookie, ...(body && { 'Content-Type': 'application/json' }) },
      ...(body && { method: 'POST', body: JSON.stringify(body) })
    });
    return { status: res.status, body: await res.json().catch(() => null), cookie: res.headers.get('set-cookie')?.split(';')[0] };
  };
  async function patient(username) {
    const account = { username, password: 'made-up-pass' };
    await call('/join', { code: `demo-${username}`, ...account });
    const { cookie } = await call('/auth/login', account);
    const as = (path, body) => call(path, body, cookie);
    as.text = async (path) => (await fetch(root + path, { headers: { cookie } })).text();
    as.id = (await pool.query('select patient_id from account where username = $1', [username])).rows[0].patient_id;
    return as;
  }
  return { pool, emr, call, patient };
}

module.exports = { setup };
