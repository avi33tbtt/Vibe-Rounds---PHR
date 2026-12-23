// A value is saved here first and only then sent. The browser picks the entry id, so a repeated save is one entry.
const express = require('express');
const { isDeepStrictEqual } = require('node:util');
const { checkEntry } = require('./entry-check');
const { send } = require('./outbox');
const { audit } = require('./auth/session');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const problem = (message, status) => Object.assign(new Error(message), { status });

const find = async (pool, patientId, id) => (await pool.query(
  'select patient_id, entry, status, reason from outbox where entry_id = $1 and patient_id = $2', [id, patientId]
)).rows[0];

async function save(pool, patientId, { id, assignmentId, value, effective }) {
  if (typeof id !== 'string' || !UUID.test(id)) throw problem('The entry needs an id.', 400);
  const task = Number.isInteger(assignmentId) && (await pool.query(
    `select field, start_date::text as start, end_date::text as "end", stopped_at from assigned_task
     where patient_id = $1 and assignment_id = $2`, [patientId, assignmentId]
  )).rows[0];
  if (!task) throw problem('No such task.', 400);
  const repeat = (old) => {
    const same = old.entry.assignmentId === assignmentId && old.entry.effective === effective
      && isDeepStrictEqual(old.entry.value, checkEntry(task, { value, effective }).value);
    if (!same) throw problem('That entry was already saved with something else.', 409);
  };
  const old = await find(pool, patientId, id);
  if (old) return repeat(old);
  if (task.stopped_at) throw problem('The clinic has stopped this task.', 400);
  const entry = { assignmentId, ...checkEntry(task, { value, effective }) };
  const added = (await pool.query(
    'insert into outbox (entry_id, patient_id, assignment_id, entry) values ($1, $2, $3, $4) on conflict do nothing',
    [id, patientId, assignmentId, entry]
  )).rowCount;
  if (added) return audit(pool, patientId, 'entry.save');
  const other = await find(pool, patientId, id);
  if (!other) throw problem('That entry was already saved with something else.', 409);
  repeat(other);
}

// what the patient has not got through: waiting or rejected, with why, in the words of the task
async function unsent(pool, patientId, why) {
  const { rows } = await pool.query(
    `select o.entry_id as id, o.entry, o.status, o.reason, a.field from outbox o
     left join assigned_task a on a.patient_id = o.patient_id and a.assignment_id = o.assignment_id
     where o.patient_id = $1 and o.status <> 'sent' order by o.created_at desc`, [patientId]
  );
  return rows.map(({ id, entry: { value, unit, effective }, status, reason, field }) => ({
    id, status, label: field?.label || 'Value', unit, effective,
    value: field?.options?.find((o) => o.value === value)?.label ?? (value === true ? 'Yes' : value === false ? 'No' : value),
    reason: status === 'rejected' ? reason : why || 'Not sent yet.'
  }));
}

function entryRoutes(pool, emr, env) {
  const router = express.Router();
  router.use(express.json({ limit: '5kb' }));

  router.post('/', async (req, res) => {
    const body = req.body || {};
    await save(pool, req.patientId, body);
    const { why } = await send(pool, emr, env, req.patientId);
    const { status, reason } = await find(pool, req.patientId, body.id);
    res.json({ id: body.id, status, reason: status === 'waiting' ? why : reason || undefined });
  });

  // opening the list is also a try at sending
  router.get('/unsent', async (req, res) => {
    const { why } = await send(pool, emr, env, req.patientId);
    res.json({ entries: await unsent(pool, req.patientId, why) });
  });

  return router;
}

module.exports = { entryRoutes };
