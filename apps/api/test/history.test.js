const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { skip } = require('./test-db');
const { setup } = require('./setup');

test('history from every channel is pulled without duplicates and kept when the clinic is away', { skip }, async (t) => {
  const { pool, emr, patient } = await setup(t);
  const one = await patient('patient.one');
  await one('/notice', {});
  await one('/tasks');
  // saved by the clinic, but the reply to sending it was lost
  const id = crypto.randomUUID();
  emr.locals.loseReply = true;
  await one('/entries', { id, assignmentId: 1, value: 120, effective: '2026-03-02T07:30:00Z' });
  const [chat] = emr.locals.history;
  emr.locals.history = [
    { id, assignmentId: 1, channel: 'phr', value: 120, unit: 'mg/dL', effective: '2026-03-02T07:30:00Z', label: 'Fasting glucose', enteredInError: false },
    { ...chat, id: 'chat-entry-1', channel: 'cip' }
  ];
  await one('/history');
  const got = (await one('/history')).body;
  assert.equal(got.fresh, true);
  assert.deepEqual(got.entries.map((e) => [e.id, e.channel, e.value]), [['chat-entry-1', 'cip', 110], [id, 'phr', 120]]);
  assert.equal((await pool.query('select status from outbox')).rows[0].status, 'sent');
  const rows = (await pool.query("select code, value::float as value, unit, to_char(effective_date, 'HH24:MI') as at from observation order by value")).rows;
  assert.deepEqual(rows, [{ code: '1558-6', value: 110, unit: 'mg/dL', at: '01:45' }, { code: '1558-6', value: 120, unit: 'mg/dL', at: '07:30' }]);
  assert.equal((await one('/records/observation')).body.records.length, 2);

  emr.locals.history[0] = { ...emr.locals.history[0], enteredInError: true };
  assert.equal((await one('/history')).body.entries.find((e) => e.id === id).enteredInError, true);
  assert.equal((await pool.query("select count(*)::int as n from observation where json_content->>'status' = 'entered-in-error'")).rows[0].n, 1);

  const two = await patient('patient.two');
  emr.locals.history = [];
  assert.deepEqual((await two('/history')).body.entries, []);
  await pool.query("update emr_link set expires_at = now() - interval '1 minute'");
  const away = (await one('/history')).body;
  assert.deepEqual([away.fresh, away.entries.length], [false, 2]);
});

test('trends keep each unit apart, run oldest first and leave out struck values', { skip }, async (t) => {
  const { emr, patient } = await setup(t);
  const one = await patient('patient.one');
  const e = (id, value, unit, day, more) => ({ id, assignmentId: 1, channel: 'phr', label: 'Fasting glucose', value, unit, effective: `2026-03-0${day}T07:00:00Z`, ...more });
  emr.locals.history = [e('entry-3', 130, 'mg/dL', 3), e('entry-2', 7.1, 'mmol/L', 2), e('entry-1', 110.5, 'mg/dL', 1),
    e('entry-4', 999, 'mg/dL', 4, { enteredInError: true }), e('entry-5', false, undefined, 5, { label: 'Low sugar episode' })];
  await one('/history');
  const { series } = (await one('/history/trends')).body;
  assert.deepEqual(series.map((s) => [s.label, s.unit, s.points.map((p) => p.value)]),
    [['Fasting glucose', 'mg/dL', [110.5, 130]], ['Fasting glucose', 'mmol/L', [7.1]]]);
});
