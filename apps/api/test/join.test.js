const test = require('node:test');
const assert = require('node:assert/strict');
const { testDb, skip } = require('./test-db');
const { createApp } = require('../src/app');
const { fakeEmr } = require('../../../tools/fake-emr');

const listen = async (t, app) => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}`;
};

test('an invite makes one account; a used invite fails', { skip }, async (t) => {
  const pool = await testDb(t);
  const env = { EMR_URL: await listen(t, fakeEmr()), PHR_DATA_KEY: Buffer.alloc(32, 3).toString('base64') };
  const root = await listen(t, createApp({ pool, env }));
  const join = async (code, username) => {
    const res = await fetch(`${root}/api/join`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, username, password: 'made-up-pass' })
    });
    return { status: res.status, body: await res.json() };
  };
  const count = async () => Number((await pool.query('select count(*) from account')).rows[0].count);

  assert.equal((await join('demo-1', 'patient.one')).status, 201);
  const used = await join('demo-1', 'patient.two');
  assert.equal(used.status, 401);
  assert.match(used.body.error, /invite is not valid/);
  assert.equal((await join('demo-2', 'patient.one')).status, 409, 'the name is checked before the invite is spent');
  assert.equal((await join('demo-2', 'patient.two')).status, 201);
  assert.equal(await count(), 2);

  const stored = JSON.stringify((await pool.query('select * from account, emr_link')).rows);
  assert.doesNotMatch(stored, /made-up-pass|demo-1/);
});
