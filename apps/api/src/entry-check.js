// What the PHR itself can tell about an entry before it is sent. The contract sends no number ranges (the form's
// rules stay in the EMR), so the limits are: the field's type and options, its one unit, and the task's dates.
const { coerce, blank } = require('@emr/core/src/form-logic.mjs');

const MAX_TEXT = 500;
const AHEAD = 5 * 60000; // a phone clock may run a little fast
const WHEN = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/;

const problem = (message) => Object.assign(new Error(message), { status: 400 });

// task is { field, start, end }; returns the entry as the EMR will get it
function checkEntry(task, { value, effective } = {}) {
  const { field, start, end } = task;
  if (typeof effective !== 'string' || !WHEN.test(effective) || Number.isNaN(Date.parse(effective))) {
    throw problem('Say when the value was taken.');
  }
  if (Date.parse(effective) > Date.now() + AHEAD) throw problem('That time has not happened yet.');
  const day = effective.slice(0, 10);
  if (day < start || (end && day > end)) throw problem('That date is outside the time of this task.');
  if (blank(value)) throw problem(`${field.label}: enter a value.`);
  const read = coerce(field, value);
  if (read === null) {
    const want = { decimal: 'a number', integer: 'a whole number', date: 'a date', boolean: 'yes or no', choice: 'one of the choices' }[field.type];
    throw problem(`${field.label}: enter ${want || `at most ${MAX_TEXT} characters`}.`);
  }
  return { value: read, ...(field.unit && { unit: field.unit }), effective };
}

module.exports = { checkEntry, MAX_TEXT };
