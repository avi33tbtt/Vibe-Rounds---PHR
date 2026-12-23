# Vibe Rounds PHR

**Prototype. Synthetic data only. Not for clinical use.** Planned for later; not built.

Patient app for entering the health data a doctor has asked for.

- [Plan](PLAN.md)

## Run

Needs Node 22 and PostgreSQL 16.

```sh
npm ci
export PHR_DATA_KEY=$(openssl rand -base64 32)   # keep it: saved clinic links need the same key
export EMR_URL=http://127.0.0.1:3200             # node tools/fake-emr.js
DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/phr npm run dev
```
