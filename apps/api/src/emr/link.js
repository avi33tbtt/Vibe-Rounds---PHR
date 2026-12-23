// The saved clinic token of one patient; null when there is none or it has run out.
const { open } = require('../auth/crypt');

async function clinicToken(pool, env, patientId) {
  const row = (await pool.query('select token from emr_link where patient_id = $1 and expires_at > now()', [patientId])).rows[0];
  return row ? open(row.token, env) : null;
}

module.exports = { clinicToken };
