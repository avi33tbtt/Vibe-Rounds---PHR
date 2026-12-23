# Deploy the demo

**Synthetic data only.** Read [limits](limits.md) first.

Needs Node 22, PostgreSQL 16, a running [EMR](https://github.com/avi33tbtt/Vibe-Rounds-Contextual-EMR) with the
patient API, and, for anything beyond one machine, an HTTPS reverse proxy.

## Install

The PHR has its own database. Never point it at the EMR's.

```sh
git clone <this repo> phr && cd phr
npm ci
npm run build -w @phr/web
export DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/phr   # an empty database
export PHR_DATA_KEY=$(openssl rand -base64 32)                    # keep it: saved clinic links need the same key
export EMR_URL=http://127.0.0.1:3000                              # the EMR; HTTPS if on another machine
export PHR_WEB_DIR="$PWD/apps/web/dist"
export PHR_SECURE_COOKIE=on                                       # only behind HTTPS; leave out for a local demo
npm run start -w @phr/api                                         # applies migrations, listens on 127.0.0.1:3100
```

Keep the API on 127.0.0.1 and put the proxy in front of it. Keep the variables in a file only the service account
can read, never in the repo, and run the server under a service manager that restarts it.

## Run the demo

1. On a fresh EMR database: `EMR_PASSWORD='choose-10-or-more' npm run seed:demo`, then start the EMR.
2. Check the whole path: `EMR_PASSWORD=... node tools/e2e-run.js http://127.0.0.1:3000 http://127.0.0.1:3100`.
3. To show it on screen: sign in to the EMR as `demo-doctor`, register a synthetic patient, assign a field, make an
   invite. Open the PHR, join with the code, sign in, accept the notice and save a value.

With `PHR_SECURE_COOKIE=on`, step 2 must use the PHR's HTTPS address.

## Monitor and upgrade

`/api/health` answers 503 when the database is down. To upgrade: back up, `git pull`, `npm ci`,
`npm run build -w @phr/web`, restart. Migrations run in one transaction. There are no down migrations.

## Back up and restore

```sh
pg_dump --format=custom --file=phr.dump "$DATABASE_URL"
pg_restore --no-owner --dbname=postgres://USER:PASSWORD@localhost:5432/phr_restored phr.dump   # an empty database
```

The dump holds health data and password hashes: encrypt it and limit who reads it. Keep `PHR_DATA_KEY` apart from
it. Without that key saved clinic links cannot be read; a patient gets a new one by signing in again.
