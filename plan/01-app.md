# App and architecture

Phone-first web app with the same architecture and clinical schema as the
[EMR](https://github.com/avi33tbtt/Vibe-Rounds-Contextual-EMR/blob/main/plan/01-overview.md): Node 22, Express, PostgreSQL, React with Vite.

| Part | Job |
|---|---|
| `apps/api` | Patient sign-in, records, sync with the EMR, export, audit |
| `apps/web` | Tasks, entry, history, trends |
| `packages/core` | Copied from the EMR with its source commit and checksums recorded |
| `db/migrations` | PHR database |

The patient can:

- Join with a one-time invite from the doctor.
- See today's tasks and enter values with their units.
- See own history and simple trends.
- Download own data as FHIR files.

Fields, limits and skip logic come from the assigned `vcei-form/1` version.
