// A stand-in for the EMR patient API, answering with the contract's examples. No EMR and no network needed.
// Usage: node tools/fake-emr.js  (port 3200, any code starting "demo-" works once)
const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { isDeepStrictEqual } = require('node:util');

const DIR = path.join(__dirname, '../packages/core/fixtures/patient-api');
const fixture = (name) => JSON.parse(fs.readFileSync(path.join(DIR, `${name}.json`), 'utf8'));

// tasks may be changed through app.locals.tasks, as a clinic would by assigning or stopping
function fakeEmr({ invite = (code) => code.startsWith('demo-') } = {}) {
  const app = express();
  app.use(express.json());
  app.locals.tasks = fixture('tasks').response.tasks;
  app.locals.history = fixture('history').response.entries;
  const used = new Set();
  const accounts = new Map();
  const tokens = new Set();
  const issue = (res, name) => {
    const token = crypto.randomBytes(16).toString('hex');
    tokens.add(token);
    const { status, response } = fixture(name);
    res.status(status).json({ ...response, token });
  };

  app.post('/api/patient/join', (req, res) => {
    const { code, username, password } = req.body || {};
    if (typeof code !== 'string' || !invite(code) || used.has(code)) {
      return res.status(401).json({ error: 'That invite is not valid. Ask the clinic for a new one.' });
    }
    if (accounts.has(username)) return res.status(409).json({ error: 'That user name is taken.' });
    used.add(code);
    accounts.set(username, password);
    issue(res, 'join');
  });

  app.post('/api/patient/login', (req, res) => {
    if (accounts.get(req.body?.username) !== req.body?.password) return res.status(401).json({ error: 'Sign-in failed.' });
    issue(res, 'login');
  });

  app.use('/api/patient', (req, res, next) => {
    if (tokens.has(/^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1])) return next();
    const { status, response } = fixture('error');
    res.status(status).json(response);
  });
  app.get('/api/patient/tasks', (_req, res) => res.json({ tasks: app.locals.tasks }));
  app.get('/api/patient/history', (_req, res) => res.json({ entries: app.locals.history }));
  // like the EMR: each id is saved once; a repeat is a duplicate, the same id with other content is rejected
  const records = app.locals.records = new Map();
  app.post('/api/patient/submit', (req, res) => {
    const results = req.body.entries.map(({ id, ...sent }) => {
      const no = (reason) => ({ id, status: 'rejected', reason });
      if (records.has(id)) {
        return isDeepStrictEqual(records.get(id), sent) ? { id, status: 'duplicate' } : no('That entry id was already used for something else.');
      }
      if (!app.locals.tasks.some((t) => t.assignmentId === sent.assignmentId)) return no('No such task.');
      records.set(id, sent);
      return { id, status: 'saved' };
    });
    // set to lose one reply after saving, as a dropped network would
    if (app.locals.loseReply) { app.locals.loseReply = false; return res.destroy(); }
    res.json({ results });
  });

  return app;
}

module.exports = { fakeEmr, fixture };

if (require.main === module) fakeEmr().listen(3200, '127.0.0.1', () => console.log('fake EMR on 127.0.0.1:3200'));
