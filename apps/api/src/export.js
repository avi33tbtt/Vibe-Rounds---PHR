// The patient's own data as FHIR R4, one resource per line, for them to keep or import elsewhere.
const express = require('express');
const crypto = require('node:crypto');
const { pull } = require('./history');
const { audit } = require('./auth/session');

const REPORTED = { system: 'urn:emr:source', code: 'patient-reported' };
// a FHIR id holds 64 characters; the same entry always gets the same one, so a second import updates it
const fhirId = (...parts) => crypto.createHash('sha256').update(parts.join('|')).digest('hex').slice(0, 40);

function toValue(value, unit) {
  if (typeof value === 'number') return { valueQuantity: { value, ...(unit && { unit }) } };
  if (typeof value === 'boolean') return { valueBoolean: value };
  return { valueString: String(value) };
}

// The contract sends no record type, so every entry is an Observation of what the patient answered.
// Entries the clinic struck out are left out, as in the EMR's own export.
async function resources(pool, patientId) {
  const { rows } = await pool.query(
    `select h.entry_id, h.label, h.value, h.unit, h.effective, a.field
     from history_entry h left join assigned_task a on a.patient_id = h.patient_id and a.assignment_id = h.assignment_id
     where h.patient_id = $1 and not h.struck order by h.effective, h.entry_id`, [patientId]
  );
  const id = fhirId(patientId);
  return [{ resourceType: 'Patient', id, meta: { tag: [REPORTED] } }, ...rows.map((r) => ({
    resourceType: 'Observation', id: fhirId(patientId, r.entry_id), status: 'final', meta: { tag: [REPORTED] },
    code: { ...(r.field?.code && { coding: [r.field.code] }), text: r.label },
    subject: { reference: `Patient/${id}` },
    effectiveDateTime: r.effective.toISOString(),
    ...toValue(r.field?.options?.find((o) => o.value === r.value)?.label ?? r.value, r.unit)
  }))];
}

function exportRoutes(pool, emr, env) {
  const router = express.Router();
  router.get('/', async (req, res) => {
    // the newest the clinic has; without it, the last copy
    await pull(pool, emr, env, req.patientId);
    const list = await resources(pool, req.patientId);
    await audit(pool, req.patientId, 'export');
    res.set('Cache-Control', 'no-store').attachment('my-health-data.ndjson').type('application/fhir+ndjson');
    res.send(list.map((r) => `${JSON.stringify(r)}\n`).join(''));
  });
  return router;
}

module.exports = { exportRoutes };
