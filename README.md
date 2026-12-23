# Vibe Rounds PHR

**Prototype. Synthetic data only. Not for clinical use.** Planned for later; not built.

Patient app for entering the health data a doctor has asked for.

- [Plan](PLAN.md)

## Run

Needs Node 22 and PostgreSQL 16.

```sh
npm ci
DATABASE_URL=postgres://USER:PASSWORD@localhost:5432/phr npm run dev
```
