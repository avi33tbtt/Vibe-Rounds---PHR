// Sends the waiting entries of one patient. An entry is sent unchanged, with the same id, until the EMR answers
// for it, so however often that takes the EMR keeps one record.
const { clinicToken } = require('./emr/link');

const SIGN_IN = 'Sign in again to reach the clinic.';
const BATCH = 100;

// why is set when something is still waiting
async function send(pool, emr, env, patientId) {
  for (;;) {
    const { rows } = await pool.query(
      "select entry_id as id, entry from outbox where patient_id = $1 and status = 'waiting' order by created_at limit $2",
      [patientId, BATCH]
    );
    if (!rows.length) return {};
    const token = await clinicToken(pool, env, patientId);
    if (!token) return { why: SIGN_IN };
    let results;
    try {
      ({ results } = await emr.submit(token, { channel: 'phr', entries: rows.map(({ id, entry }) => ({ id, ...entry })) }));
    } catch (err) {
      if (!err.status) throw err;
      return { why: err.status === 401 ? SIGN_IN : err.message };
    }
    let answered = 0;
    for (const { id, status, reason } of results) {
      const sent = status === 'saved' || status === 'duplicate';
      if (!sent && status !== 'rejected') continue;
      answered += (await pool.query(
        `update outbox set status = $3, reason = $4, sent_at = case when $3 = 'sent' then now() end
         where patient_id = $1 and entry_id = $2 and status = 'waiting'`,
        [patientId, id, sent ? 'sent' : 'rejected', sent ? null : reason]
      )).rowCount;
    }
    if (!answered) return { why: 'The clinic did not answer for these values. Try again later.' };
  }
}

module.exports = { send };
