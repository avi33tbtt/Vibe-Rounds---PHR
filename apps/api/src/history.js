// The patient's own entries from every channel, as the clinic holds them. Each pull updates the saved copy by
// entry id, so nothing is listed twice. Numbers are also kept as Observation rows, in the shared clinical columns.
const express = require('express');
const { clinicToken } = require('./emr/link');

const REPORTED = { system: 'urn:emr:source', code: 'patient-reported' }; // the EMR's mark
const SIGN_IN = 'Sign in again to reach the clinic.';

function observation(patientId, id, entry, code) {
  return {
    resourceType: 'Observation', id, status: entry.enteredInError ? 'entered-in-error' : 'final',
    meta: { tag: [REPORTED] },
    code: { ...(code && { coding: [code] }), text: entry.label },
    subject: { reference: `Patient/${patientId}` },
    effectiveDateTime: entry.effective,
    valueQuantity: { value: entry.value, ...(entry.unit && { unit: entry.unit }) }
  };
}

async function keep(db, patientId, entry, code) {
  await db.query(
    `insert into history_entry values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     on conflict (patient_id, entry_id) do update set value = excluded.value, unit = excluded.unit,
       effective = excluded.effective, struck = excluded.struck`,
    [patientId, entry.id, entry.assignmentId, entry.channel, entry.label, JSON.stringify(entry.value), entry.unit || null,
      entry.effective, Boolean(entry.enteredInError)]
  );
  // the clinic has it, even if its answer to sending never arrived
  await db.query("update outbox set status = 'sent', reason = null, sent_at = now() where patient_id = $1 and entry_id::text = $2 and status <> 'sent'",
    [patientId, entry.id]);
  if (typeof entry.value !== 'number') return;
  const id = `${patientId}-${entry.id}`;
  await db.query(
    `insert into observation (fhir_resource_id, patient_id, code, code_system, value, unit, effective_date, json_content)
     values ($1, $2, $3, $4, $5, $6, ($7::timestamptz at time zone 'UTC'), $8)
     on conflict (fhir_resource_id) do update set value = excluded.value, unit = excluded.unit,
       effective_date = excluded.effective_date, json_content = excluded.json_content`,
    [id, patientId, code?.code || null, code?.system || null, entry.value, entry.unit || null, entry.effective,
      observation(patientId, id, entry, code)]
  );
}

async function save(pool, patientId, entries) {
  const codes = new Map((await pool.query(
    'select assignment_id, field from assigned_task where patient_id = $1', [patientId]
  )).rows.map((r) => [r.assignment_id, r.field.code]));
  const client = await pool.connect();
  try {
    await client.query('begin');
    for (const entry of entries) await keep(client, patientId, entry, codes.get(entry.assignmentId));
    await client.query('commit');
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }
}

// fresh: false means the clinic could not be asked and this is the last copy
async function pull(pool, emr, env, patientId) {
  const token = await clinicToken(pool, env, patientId);
  if (!token) return { fresh: false, why: SIGN_IN };
  try {
    await save(pool, patientId, (await emr.history(token)).entries);
    return { fresh: true };
  } catch (err) {
    if (err.status === 401) return { fresh: false, why: SIGN_IN };
    if (err.status === 503) return { fresh: false, why: err.message };
    throw err;
  }
}

// choices and yes/no are shown by their words
async function saved(pool, patientId) {
  const { rows } = await pool.query(
    `select h.entry_id as id, h.channel, h.label, h.value, h.unit, h.effective, h.struck as "enteredInError", a.field
     from history_entry h left join assigned_task a on a.patient_id = h.patient_id and a.assignment_id = h.assignment_id
     where h.patient_id = $1 order by h.effective desc, h.entry_id`, [patientId]
  );
  return rows.map(({ field, ...e }) => ({
    ...e,
    value: field?.options?.find((o) => o.value === e.value)?.label ?? (e.value === true ? 'Yes' : e.value === false ? 'No' : e.value)
  }));
}

// one series per label and unit, oldest first; units are never converted or mixed, struck values are left out
function series(entries) {
  const found = new Map();
  for (const { label, unit, value, effective, enteredInError } of [...entries].reverse()) {
    if (typeof value !== 'number' || enteredInError) continue;
    const key = JSON.stringify([label, unit]);
    if (!found.has(key)) found.set(key, { label, unit, points: [] });
    found.get(key).points.push({ effective, value });
  }
  return [...found.values()];
}

function historyRoutes(pool, emr, env) {
  const router = express.Router();
  router.get('/', async (req, res) => {
    const state = await pull(pool, emr, env, req.patientId);
    res.json({ ...state, entries: await saved(pool, req.patientId) });
  });
  // from the saved copy: the history call has just refreshed it
  router.get('/trends', async (req, res) => res.json({ series: series(await saved(pool, req.patientId)) }));
  return router;
}

module.exports = { historyRoutes, pull };
