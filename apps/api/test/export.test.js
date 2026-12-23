const test = require('node:test');
const assert = require('node:assert/strict');
const { skip } = require('./test-db');
const { setup } = require('./setup');

test('a patient downloads their own data as FHIR, without struck values or another patient\'s', { skip }, async (t) => {
  const { emr, patient, pool } = await setup(t);
  const one = await patient('patient.one');
  await one('/notice', {});
  await one('/tasks');
  const e = (id, value, more) => ({ id, assignmentId: 1, channel: 'phr', label: 'Fasting glucose', value, unit: 'mg/dL', effective: '2026-03-01T07:00:00Z', ...more });
  emr.locals.history = [e('entry-1', 110), e('entry-2', 999, { enteredInError: true }), e('entry-3', false, { label: 'Low sugar episode', unit: undefined })];

  const lines = (await one.text('/export')).trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(lines.map((r) => r.resourceType), ['Patient', 'Observation', 'Observation']);
  for (const r of lines) assert.match(r.id, /^[A-Za-z0-9.-]{1,64}$/);
  const [who, glucose, other] = [lines[0], lines.find((r) => r.valueQuantity), lines.find((r) => 'valueBoolean' in r)];
  assert.equal(glucose.subject.reference, `Patient/${who.id}`);
  assert.deepEqual([glucose.valueQuantity, glucose.code.coding[0].code], [{ value: 110, unit: 'mg/dL' }, '1558-6']);
  assert.equal(other.valueBoolean, false);
  assert.equal((await one.text('/export')).trim().split('\n').length, 3);

  const two = await patient('patient.two');
  emr.locals.history = [];
  assert.equal((await two.text('/export')).trim().split('\n').length, 1);
  assert.equal((await pool.query("select count(*)::int as n from audit_log where action = 'export'")).rows[0].n, 3);
});
