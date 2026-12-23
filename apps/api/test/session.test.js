const test = require('node:test');
const assert = require('node:assert/strict');
const { skip } = require('./test-db');
const { setup } = require('./setup');

test('a patient reads only their own records, and sessions end', { skip }, async (t) => {
  const { pool, call, patient } = await setup(t);
  const one = await patient('patient.one');
  const two = await patient('patient.two');
  await pool.query("insert into observation (fhir_resource_id, patient_id, json_content) values ('o1', $1, '{}')", [one.id]);
  assert.deepEqual((await one('/records/observation')).body.records.map((r) => r.id), ['o1']);
  assert.deepEqual((await two('/records/observation')).body.records, []);
  assert.deepEqual((await two(`/records/observation?patient_id=${one.id}`)).body.records, []);
  assert.equal((await two('/auth/me')).body.username, 'patient.two');
  assert.equal((await call('/records/observation')).status, 401);
  assert.equal((await call('/records/observation', undefined, 'phr_session=made-up')).status, 401);

  await pool.query("update session set last_seen = now() - interval '31 minutes' where patient_id = $1", [one.id]);
  assert.equal((await one('/auth/me')).status, 401);
  await two('/auth/logout', {});
  assert.equal((await two('/auth/me')).status, 401);
  const actions = (await pool.query('select distinct action from audit_log')).rows.map((r) => r.action).sort();
  assert.deepEqual(actions, ['join', 'login', 'logout']);
});

test('five wrong passwords lock the account', { skip }, async (t) => {
  const { call, patient } = await setup(t);
  await patient('patient.one');
  const login = (password) => call('/auth/login', { username: 'patient.one', password });
  for (let i = 0; i < 5; i += 1) assert.equal((await login('wrong-password')).status, 401);
  assert.equal((await login('made-up-pass')).status, 401);
});
