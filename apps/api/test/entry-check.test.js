const test = require('node:test');
const assert = require('node:assert/strict');
const { checkEntry } = require('../src/entry-check');

const task = (field) => ({ field: { id: 'f', label: 'Field', ...field }, start: '2026-01-01', end: '2026-06-30' });
const at = '2026-03-02T07:30:00+05:45';

test('an entry is read as its field type and keeps the field unit', () => {
  const glucose = task({ type: 'decimal', unit: 'mg/dL' });
  assert.deepEqual(checkEntry(glucose, { value: '110.5', unit: 'mmol/L', effective: at }), { value: 110.5, unit: 'mg/dL', effective: at });
  assert.equal(checkEntry(task({ type: 'boolean' }), { value: 'false', effective: at }).value, false);
  assert.equal(checkEntry(task({ type: 'choice', options: [{ value: 'a', label: 'A' }] }), { value: 'a', effective: at }).value, 'a');
});

test('entries outside the limits are refused in plain words', () => {
  const bad = (field, value, effective, message) => assert.throws(() => checkEntry(task(field), { value, effective }), { status: 400, message });
  bad({ type: 'decimal' }, 'high', at, 'Field: enter a number.');
  bad({ type: 'integer' }, '1.5', at, 'Field: enter a whole number.');
  bad({ type: 'choice', options: [{ value: 'a', label: 'A' }] }, 'b', at, 'Field: enter one of the choices.');
  bad({ type: 'text' }, 'x'.repeat(501), at, 'Field: enter at most 500 characters.');
  bad({ type: 'decimal' }, ' ', at, 'Field: enter a value.');
  bad({ type: 'decimal' }, 1, 'yesterday', /when the value was taken/);
  bad({ type: 'decimal' }, 1, '2025-12-31', /outside the time/);
  bad({ type: 'decimal' }, 1, '2026-07-01', /outside the time/);
  assert.throws(() => checkEntry({ ...task({ type: 'decimal' }), end: null }, { value: 1, effective: '2999-01-01' }), /not happened yet/);
});
