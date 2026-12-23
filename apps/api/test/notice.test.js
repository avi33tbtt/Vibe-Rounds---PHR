const test = require('node:test');
const assert = require('node:assert/strict');
const { skip } = require('./test-db');
const { setup } = require('./setup');

test('nothing can be entered before the safety notice is accepted', { skip }, async (t) => {
  const { patient } = await setup(t);
  const one = await patient('patient.one');
  assert.equal((await one('/entries', {})).status, 403);
  assert.equal((await one('/tasks')).status, 403);
  assert.equal((await one('/notice')).body.accepted, false);
  await one('/notice', {});
  assert.equal((await one('/notice')).body.accepted, true);
  assert.notEqual((await one('/entries', {})).status, 403);
});
