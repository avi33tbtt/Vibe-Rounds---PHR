// The tasks the clinic has assigned. Only the keys needed to ask for a value are kept or shown.
const express = require('express');
const { clinicToken } = require('./emr/link');

function clean({ type, id, label, unit, code, options }) {
  return {
    id, label, type, ...(unit && { unit }), ...(code && { code: { system: code.system, code: code.code } }),
    ...(options && { options: options.map((o) => ({ value: o.value, label: o.label })) })
  };
}

// makes the saved tasks match the clinic's list: a task no longer listed is stopped
async function save(pool, patientId, tasks) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query('update assigned_task set stopped_at = now() where patient_id = $1 and stopped_at is null and not (assignment_id = any($2::int[]))',
      [patientId, tasks.map((t) => t.assignmentId)]);
    for (const t of tasks) {
      // the contract sends the form's name and version, not its whole definition
      await client.query('insert into form_version values ($1, $2, $3, $4) on conflict do nothing',
        [t.formId, t.version, t.formTitle, { formId: t.formId, version: t.version, title: t.formTitle }]);
      await client.query(
        `insert into assigned_task (patient_id, assignment_id, form_id, version, frequency, start_date, end_date, field)
         values ($1, $2, $3, $4, $5, $6, $7, $8)
         on conflict (patient_id, assignment_id) do update set form_id = excluded.form_id, version = excluded.version,
           frequency = excluded.frequency, start_date = excluded.start_date, end_date = excluded.end_date,
           field = excluded.field, stopped_at = null`,
        [patientId, t.assignmentId, t.formId, t.version, t.frequency, t.start, t.end, clean(t.field)]
      );
    }
    await client.query('commit');
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }
}

const saved = async (pool, patientId) => (await pool.query(
  `select a.assignment_id as "assignmentId", a.form_id as "formId", a.version, f.title as "formTitle", a.frequency,
     a.start_date::text as start, a.end_date::text as "end", a.field
   from assigned_task a join form_version f on f.form_id = a.form_id and f.version = a.version
   where a.patient_id = $1 and a.stopped_at is null order by a.assignment_id`, [patientId]
)).rows;

// fresh: false means the list could not be fetched and is the last one seen
async function pull(pool, emr, env, patientId) {
  const token = await clinicToken(pool, env, patientId);
  if (!token) return { fresh: false, why: 'Sign in again to reach the clinic.' };
  try {
    await save(pool, patientId, (await emr.tasks(token)).tasks);
    return { fresh: true };
  } catch (err) {
    if (err.status === 401) return { fresh: false, why: 'Sign in again to reach the clinic.' };
    if (err.status === 503) return { fresh: false, why: err.message };
    throw err;
  }
}

function taskRoutes(pool, emr, env) {
  const router = express.Router();
  router.get('/', async (req, res) => {
    const state = await pull(pool, emr, env, req.patientId);
    res.json({ ...state, tasks: await saved(pool, req.patientId) });
  });
  return router;
}

module.exports = { taskRoutes };
