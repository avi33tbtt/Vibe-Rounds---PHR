const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { skip } = require('./test-db');
const { setup } = require('./setup');

const ready = async (t, name = 'patient.one') => {
  const world = await setup(t);
  const one = await world.patient(name);
  await one('/notice', {});
  await one('/tasks');
  return { ...world, one };
};
const entry = (more) => ({ id: crypto.randomUUID(), assignmentId: 1, value: '110', effective: '2026-03-02T07:30:00+05:45', ...more });

test('a value sent twice gives one record, even when the first reply is lost', { skip }, async (t) => {
  const { pool, emr, one } = await ready(t);
  const first = entry();
  emr.locals.loseReply = true;
  const lost = (await one('/entries', first)).body;
  assert.equal(lost.status, 'waiting');
  assert.match(lost.reason, /cannot be reached/);
  assert.equal((await one('/entries', first)).body.status, 'sent');
  assert.equal((await one('/entries', first)).body.status, 'sent');
  assert.deepEqual([...emr.locals.records], [[first.id, { assignmentId: 1, value: 110, unit: 'mg/dL', effective: first.effective }]]);
  assert.equal((await pool.query('select count(*)::int as n from outbox')).rows[0].n, 1);
  assert.equal((await one('/entries', { ...first, value: '111' })).status, 409);
});

test('a value is kept when the clinic is out of reach and sent later, or rejected with the reason', { skip }, async (t) => {
  const { pool, emr, one } = await ready(t);
  await pool.query("update emr_link set expires_at = now() - interval '1 minute'");
  const kept = (await one('/entries', entry())).body;
  assert.deepEqual([kept.status, kept.reason], ['waiting', 'Sign in again to reach the clinic.']);
  emr.locals.tasks = [];
  await pool.query("update emr_link set expires_at = now() + interval '1 hour'");
  assert.deepEqual((await one('/entries/send', {})).body, {});
  const row = (await pool.query('select status, reason from outbox')).rows[0];
  assert.deepEqual(row, { status: 'rejected', reason: 'No such task.' });
});

test('bad entries are not saved, and one patient cannot use another\'s task or entry', { skip }, async (t) => {
  const { pool, one, patient } = await ready(t);
  for (const bad of [entry({ value: 'high' }), entry({ id: 'x' }), entry({ assignmentId: 9 })]) assert.equal((await one('/entries', bad)).status, 400);
  const mine = entry();
  await one('/entries', mine);
  const two = await patient('patient.two');
  await two('/notice', {});
  assert.equal((await two('/entries', entry())).status, 400, 'no task pulled');
  await two('/tasks');
  assert.equal((await two('/entries', mine)).status, 409);
  assert.equal((await pool.query('select count(*)::int as n from outbox')).rows[0].n, 1);
});
