# App

Phone-first web app. It uses the [EMR patient API](https://github.com/avi33tbtt/Vibe-Rounds-Contextual-EMR/blob/main/plan/06-patient-api.md), which is the
contract; change it there first.

- Join with a one-time invite from the doctor.
- See today's tasks and enter values with their units.
- See own history and simple trends.
- Fields, limits and skip logic come from the assigned `vcei-form/1` version.

No clinical database of its own. Proposed stack: React with Vite and a thin Node server for sessions.
