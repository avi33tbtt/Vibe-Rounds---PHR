const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../src/app');

test('the built web app is served, and a missing build stops the start', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phr-web-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  assert.throws(() => createApp({ env: { PHR_WEB_DIR: dir } }), /Build the web app/);
  fs.writeFileSync(path.join(dir, 'index.html'), '<title>built</title>');
  const server = createApp({ env: { PHR_WEB_DIR: dir } }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.match(await (await fetch(base)).text(), /built/);
  assert.equal((await fetch(`${base}/api/health`)).status, 200);
});
