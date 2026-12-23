// The patient's own clinical rows.
const express = require('express');

const TABLES = ['observation', 'medication', 'allergy', 'immunization'];

function recordRoutes(pool) {
  const router = express.Router();
  router.get('/:kind', async (req, res) => {
    if (!TABLES.includes(req.params.kind)) return res.status(404).json({ error: 'No such record kind.' });
    const { rows } = await pool.query(
      `select fhir_resource_id as id, json_content as resource from ${req.params.kind} where patient_id = $1 order by id desc`,
      [req.patientId]
    );
    res.json({ records: rows });
  });
  return router;
}

module.exports = { recordRoutes };
