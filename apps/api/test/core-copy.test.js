// packages/core is the EMR's. Change it there, then copy it again with its new commit and checksums.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '../../../packages/core');

test('the copy of packages/core is as recorded', () => {
  const { commit, files } = require(path.join(root, 'SOURCE.json'));
  assert.match(commit, /^[0-9a-f]{40}$/);
  const found = fs.readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile() && !f.parentPath.includes('node_modules'))
    .map((f) => path.relative(root, path.join(f.parentPath, f.name)).split(path.sep).join('/'))
    .filter((f) => f !== 'SOURCE.json');
  assert.deepEqual(found.sort(), Object.keys(files).sort(), 'no file added or removed');
  for (const [file, sum] of Object.entries(files)) {
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex'), sum, file);
  }
});
