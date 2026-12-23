// The safety notice. Nothing can be entered until the patient has accepted it.
const express = require('express');
const { audit } = require('./auth/session');

const NOTICE = [
  'What you enter here is not watched as it arrives. Nobody is alerted.',
  'If you feel very unwell or it is urgent, contact a doctor or emergency services now.',
  'This app records your values. It does not give advice or a diagnosis.'
];

const accepted = async (pool, id) => (await pool.query(
  'select notice_accepted_at is not null as yes from account where patient_id = $1', [id]
)).rows[0]?.yes === true;

function noticeRoutes(pool) {
  const router = express.Router();
  router.get('/', async (req, res) => res.json({ notice: NOTICE, accepted: await accepted(pool, req.patientId) }));
  router.post('/', async (req, res) => {
    await pool.query('update account set notice_accepted_at = coalesce(notice_accepted_at, now()) where patient_id = $1', [req.patientId]);
    await audit(pool, req.patientId, 'notice.accept');
    res.json({ accepted: true });
  });
  return router;
}

const requireNotice = (pool) => async (req, res, next) => (await accepted(pool, req.patientId)
  ? next() : res.status(403).json({ error: 'Read and accept the safety notice first.' }));

module.exports = { noticeRoutes, requireNotice };
