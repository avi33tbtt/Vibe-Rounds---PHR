const test = require('node:test');
const assert = require('node:assert/strict');
const { fakeEmr, fixture } = require('../../../tools/fake-emr');
const { emrClient } = require('../src/emr/client');

const serve = async (t) => {
  const server = fakeEmr({ invite: () => true }).listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  return `http://127.0.0.1:${server.address().port}`;
};
// tokens differ each time
const same = (got, name) => assert.deepEqual(got.token ? { ...got, token: '<token>' } : got, fixture(name).response, name);

test('every contract example is answered, with no EMR', async (t) => {
  const emr = emrClient(await serve(t));
  const joined = await emr.join(fixture('join').request);
  same(joined, 'join');
  same(await emr.login(fixture('login').request), 'login');
  same(await emr.tasks(joined.token), 'tasks');
  same(await emr.history(joined.token), 'history');
  same(await emr.submit(joined.token, fixture('submit').request), 'submit');
  await assert.rejects(emr.tasks('wrong'), { status: 401, message: fixture('error').response.error });
});

test('an unreachable clinic is a plain error', async () => {
  await assert.rejects(emrClient('http://127.0.0.1:1').tasks('x'), { status: 503 });
});
