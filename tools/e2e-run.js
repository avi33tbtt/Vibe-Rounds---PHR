// Invite to chart over HTTP, with a real EMR and a PHR both running on demo data. Stops at the first wrong step.
// usage: EMR_PASSWORD=... node tools/e2e-run.js http://127.0.0.1:3000 http://127.0.0.1:3100
// The EMR needs `npm run seed:demo` with the same EMR_PASSWORD. Makes one new synthetic patient on each run.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const [emr = 'http://127.0.0.1:3000', phr = 'http://127.0.0.1:3100'] = process.argv.slice(2);
const password = process.env.EMR_PASSWORD;
const done = [];
const step = (text) => done.push(`${done.length + 1}. ${text}`);

// a caller that keeps the session cookie
function session(base) {
  let cookie = '';
  return async (path, body) => {
    const res = await fetch(`${base}/api${path}`, {
      method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', cookie }, body: body && JSON.stringify(body)
    });
    cookie = res.headers.get('set-cookie')?.split(';')[0] || cookie;
    const text = await res.text();
    assert.ok(res.ok, `${path}: ${res.status} ${text}`);
    return text && res.headers.get('content-type').includes('application/json') ? JSON.parse(text) : text;
  };
}

async function main() {
  const doctor = session(emr);
  const patient = session(phr);
  await doctor('/auth/login', { username: 'demo-doctor', password });
  const { patient: who } = await doctor('/patients', { name: `Demo Run ${Date.now()}`, gender: 'female', birthDate: '1970-05-05' });
  const at = `/patients/${who.id}`;
  const form = { formId: 'dm2-monitoring', version: '0.1.0' };
  await doctor(`${at}/assignments`, { ...form, fieldIds: ['fpg'], frequency: 'daily' });
  const { code } = await doctor(`${at}/invite`, {});
  step(`Doctor registers a synthetic patient (${who.mrn}), asks for daily fasting glucose and makes an invite.`);

  const account = { username: `run${Date.now()}`, password: crypto.randomBytes(12).toString('hex') };
  await patient('/join', { code, ...account });
  await patient('/auth/login', account);
  await patient('/notice', {});
  const { tasks, fresh } = await patient('/tasks');
  assert.ok(fresh && tasks.length === 1, 'one fresh task');
  step('Patient joins the PHR with the invite, accepts the safety notice and sees the task.');

  const entry = { id: crypto.randomUUID(), assignmentId: tasks[0].assignmentId, value: '142', effective: new Date().toISOString() };
  assert.equal((await patient('/entries', entry)).status, 'sent');
  assert.equal((await patient('/entries', entry)).status, 'sent');
  step('Patient saves 142 mg/dL twice; it is sent.');

  const { entries } = await doctor(`${at}/reported`);
  assert.deepEqual(entries.map((e) => [e.value, e.unit, e.channel]), [[142, 'mg/dL', 'phr']]);
  const fpg = (await doctor(`${at}/trends/${form.formId}/${form.version}`)).series.find((s) => s.fieldId === 'fpg');
  assert.deepEqual(fpg.points.map((p) => [p.value, Boolean(p.reported)]), [[142, true]]);
  step('Doctor sees it once, charted and marked patient-reported.');

  const history = await patient('/history');
  assert.deepEqual(history.entries.map((e) => e.value), [142]);
  assert.equal((await patient('/export')).trim().split('\n').length, 2);
  step('Patient sees it in history and in the downloaded file.');
  console.log(done.join('\n'));
}

main().catch((err) => { console.log(done.join('\n')); console.error(err.message); process.exit(1); });
