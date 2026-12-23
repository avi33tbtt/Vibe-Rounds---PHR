const { createApp } = require('./app');
const { createPool } = require('./db');
const { migrate } = require('./migrate');

const port = Number(process.env.PORT) || 3100;
// beyond this machine only behind an HTTPS proxy
const host = '127.0.0.1';

async function start() {
  const pool = createPool();
  if (pool) await migrate(pool);
  createApp({ pool }).listen(port, host, (err) => {
    if (err) throw err;
    console.log(`api on ${host}:${port}`);
  });
}

start().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
