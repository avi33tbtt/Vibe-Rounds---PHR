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

  router.post('/send', async (req, res) => res.json(await send(pool, emr, env, req.patientId)));

  return router;
}

module.exports = { entryRoutes };
