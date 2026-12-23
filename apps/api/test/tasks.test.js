const test = require('node:test');
const assert = require('node:assert/strict');
const { skip } = require('./test-db');
const { setup } = require('./setup');
const { fixture } = require('../../../tools/fake-emr');

test('assigned tasks are pulled with their form version, and stopped ones disappear', { skip }, async (t) => {
  const { pool, emr, patient } = await setup(t);
  const one = await patient('patient.one');
  await one('/notice', {});
  const [first] = fixture('tasks').response.tasks;
  emr.locals.tasks = [first, { ...first, assignmentId: 2 }];
  const got = (await one('/tasks')).body;
  assert.equal(got.fresh, true);
  assert.deepEqual(got.tasks, [first, { ...first, assignmentId: 2 }]);
  assert.equal((await pool.query('select count(*)::int as n from form_version')).rows[0].n, 1);

  emr.locals.tasks = [{ ...first, assignmentId: 2 }];
  assert.deepEqual((await one('/tasks')).body.tasks.map((x) => x.assignmentId), [2]);

  await pool.query("update emr_link set expires_at = now() - interval '1 minute'");
  const stale = (await one('/tasks')).body;
  assert.deepEqual([stale.fresh, stale.tasks.length], [false, 1]);
  assert.match(stale.why, /Sign in again/);
});

test('rules and clinician wording never reach the patient, even if the clinic sends them', { skip }, async (t) => {
  const { emr, patient } = await setup(t);
  const one = await patient('patient.one');
  await one('/notice', {});
  const [first] = fixture('tasks').response.tasks;
  const rules = [{ op: '<', value: 54, level: 'critical', message: 'CLINICIAN ONLY' }];
  emr.locals.tasks = [{ ...first, field: { ...first.field, rules, importance: 'critical', note: 'CLINICIAN ONLY' } }];
  const { body } = await one('/tasks');
  assert.doesNotMatch(JSON.stringify(body), /CLINICIAN ONLY|critical|rules/);
  assert.equal(body.tasks[0].field.unit, 'mg/dL');
});
